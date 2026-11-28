pub mod attachments;
pub mod auth;
mod community;
mod dms;
mod avatars;
mod emojis;
pub mod error;
pub mod events;
mod friends;
mod messages;
mod notifications;
pub mod permissions;
pub mod presence;
mod profile;
pub mod protocol;
pub mod rate_limit;
mod reaction_roles;
mod reactions;
mod reads;
mod roles;
pub mod schema;
pub mod servers;
pub mod voice;
mod ws;
mod automod;
mod stickers;
mod integrations;
mod drafts;
pub mod scheduled_messages;

use std::sync::Arc;

use axum::{Json, Router, extract::State, http::StatusCode, response::IntoResponse, routing::get};
use diesel_async::{
    AsyncMigrationHarness, AsyncPgConnection, RunQueryDsl,
    pooled_connection::{AsyncDieselConnectionManager, deadpool::Pool},
};
use diesel_migrations::{EmbeddedMigrations, MigrationHarness, embed_migrations};
use tower_http::{trace::TraceLayer, cors::{CorsLayer, Any}};

use protocol::{HealthResponse, now_ms};

pub type DbPool = Pool<AsyncPgConnection>;

const MIGRATIONS: EmbeddedMigrations = embed_migrations!();

#[derive(Clone)]
pub struct AppState {
    pub pool: DbPool,
    pub jwt: Arc<auth::JwtKeys>,
    pub events: tokio::sync::broadcast::Sender<events::Event>,
    pub storage: Arc<attachments::Storage>,
    /// Ключ подписи ссылок на файлы; выводится из JWT_SECRET, отдельной настройки не нужно.
    pub file_key: Arc<[u8]>,
}

impl AppState {
    pub fn new(pool: DbPool, jwt_secret: &str, storage: attachments::Storage) -> Self {
        use sha2::Digest;
        let file_key = sha2::Sha256::digest(format!("nexus-attachments:{jwt_secret}"));
        Self {
            pool,
            jwt: Arc::new(auth::JwtKeys::new(jwt_secret)),
            events: events::channel(),
            storage: Arc::new(storage),
            file_key: file_key.to_vec().into(),
        }
    }
}

/// Пул создаётся лениво: подключение к БД происходит при первом запросе.
pub fn make_pool(database_url: &str) -> anyhow::Result<DbPool> {
    let manager = AsyncDieselConnectionManager::<AsyncPgConnection>::new(database_url);
    Ok(Pool::builder(manager).build()?)
}

pub async fn run_migrations(pool: &DbPool) -> anyhow::Result<()> {
    // Advisory lock: несколько процессов (реплики, параллельные тесты) не накатят миграции дважды.
    const LOCK_ID: i64 = 0x004e_4558_5553; // "NEXUS"
    let mut conn = pool.get().await?;
    diesel::sql_query(format!("SELECT pg_advisory_lock({LOCK_ID})"))
        .execute(&mut conn)
        .await?;

    // Харнесс синхронный, поэтому уводим его с async-потока.
    let (result, mut conn) = tokio::task::spawn_blocking(move || {
        let mut harness = AsyncMigrationHarness::new(conn);
        let result = harness
            .run_pending_migrations(MIGRATIONS)
            .map(|applied| applied.len())
            .map_err(|e| anyhow::anyhow!(e));
        (result, harness.into_inner())
    })
    .await?;

    diesel::sql_query(format!("SELECT pg_advisory_unlock({LOCK_ID})"))
        .execute(&mut conn)
        .await?;
    tracing::info!("migrations applied: {}", result?);
    Ok(())
}

pub fn app(state: AppState) -> Router {
    // При кросс-доменном доступе (GitHub Pages → внешний сервер) заголовок Access-Control-Allow-Origin
    // не может быть "*", если клиент запрашивает cookies (credentials: 'include'). Поэтому разрешаем
    // только Origins из переменной CLIENT_ORIGINS (через запятую). Для локальной разработки оставим
    // localhost; при пустой переменной — тоже разрешим любой origin (только для однодоменных сборок).
    let cors = if let Ok(origins_csv) = std::env::var("CLIENT_ORIGINS") {
        // При наличии CLIENT_ORIGINS разрешаем только указанные origin-ы.
        // Разрешаем credentials, чтобы работало с cookies при кросс-доменном доступе.
        let allowed: Vec<String> = origins_csv
            .split(',')
            .filter_map(|s| {
                let s = s.trim();
                (!s.is_empty()).then(|| s.to_string())
            })
            .collect();
        assert!(!allowed.is_empty(), "CLIENT_ORIGINS is empty");
        let values: Vec<_> = allowed.into_iter()
            .map(|s| axum::http::HeaderValue::from_str(&s).expect("invalid origin in CLIENT_ORIGINS"))
            .collect();
        CorsLayer::new()
            .allow_origin(values)
            .allow_methods(Any)
            .allow_headers(Any)
            .allow_credentials(true)
    } else {
        CorsLayer::new()
            .allow_origin(Any)
            .allow_methods(Any)
            .allow_headers(Any)
    };
    Router::new()
        .route("/api/health", get(health))
        .route("/ws", get(ws::handler))
        .merge(auth::routes())
        .merge(profile::routes())
        .merge(community::routes())
        .merge(servers::routes())
        .merge(roles::routes())
        .merge(messages::routes())
        .merge(reactions::routes())
        .merge(reaction_roles::routes())
        .merge(reads::routes())
        .merge(notifications::routes())
        .merge(dms::routes())
        .merge(emojis::routes())
        .merge(avatars::routes())
        .merge(friends::routes())
        .merge(attachments::routes())
        .merge(voice::routes())
        .merge(automod::routes())
        .merge(stickers::routes())
        .merge(integrations::routes())
        .merge(drafts::routes())
        .merge(scheduled_messages::routes())
        .layer(cors)
        .layer(TraceLayer::new_for_http())
        .layer(axum::middleware::from_fn(add_security_headers))
        .with_state(state)
}

async fn add_security_headers(
    req: axum::http::Request<axum::body::Body>,
    next: axum::middleware::Next,
) -> impl IntoResponse {
    let mut resp = next.run(req).await;
    resp.headers_mut().insert(
        axum::http::header::X_CONTENT_TYPE_OPTIONS,
        axum::http::HeaderValue::from_static("nosniff"),
    );
    resp.headers_mut().insert(
        axum::http::header::X_FRAME_OPTIONS,
        axum::http::HeaderValue::from_static("DENY"),
    );
    resp.headers_mut().insert(
        axum::http::header::X_XSS_PROTECTION,
        axum::http::HeaderValue::from_static("1; mode=block"),
    );
    resp.headers_mut().insert(
        axum::http::header::REFERRER_POLICY,
        axum::http::HeaderValue::from_static("strict-origin-when-cross-origin"),
    );
    // Content-Security-Policy: блокируем inline-скрипты, разрешаем только свои скрипты и media с своего хоста.
    resp.headers_mut().insert(
        axum::http::header::CONTENT_SECURITY_POLICY,
        axum::http::HeaderValue::from_static(
            "default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data: https:; font-src 'self' https://cdnjs.cloudflare.com; connect-src 'self' wss: ws:; media-src 'self' https:; object-src 'none'; frame-ancestors 'none'",
        ),
    );
    if std::env::var("HTTPS_ONLY").is_ok() {
        resp.headers_mut().insert(
            axum::http::header::STRICT_TRANSPORT_SECURITY,
            axum::http::HeaderValue::from_static("max-age=31536000; includeSubDomains"),
        );
    }
    resp
}

async fn health(State(state): State<AppState>) -> (StatusCode, Json<HealthResponse>) {
    let db = match state.pool.get().await {
        Ok(mut conn) => diesel::sql_query("SELECT 1")
            .execute(&mut conn)
            .await
            .is_ok(),
        Err(_) => false,
    };
    let code = if db {
        StatusCode::OK
    } else {
        StatusCode::SERVICE_UNAVAILABLE
    };
    (
        code,
        Json(HealthResponse {
            db,
            server_time: now_ms(),
        }),
    )
}
