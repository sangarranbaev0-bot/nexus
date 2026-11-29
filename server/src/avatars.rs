//! Аватары пользователей и публичный профиль.
//! Картинка до 1 МБ хранится в БД (как эмодзи сервера) и отдаётся по ссылке
//! `/api/users/{id}/avatar` без авторизации: аватар виден всем, как в любом мессенджере.
use axum::{
    Json, Router,
    body::{Body, Bytes},
    extract::{Path, State},
    http::{HeaderMap, StatusCode, header},
    response::Response,
    routing::{get, put},
};
use diesel::sql_types::{BigInt, Binary, Int4, Nullable, Text, Timestamptz};
use diesel::OptionalExtension;
use diesel_async::RunQueryDsl;
use serde::Serialize;

use crate::{
    AppState,
    auth::AuthUser,
    error::{AppError, AppResult},
};

pub const MAX_AVATAR_BYTES: usize = 1024 * 1024;
const ALLOWED: [&str; 4] = ["image/png", "image/jpeg", "image/webp", "image/gif"];

pub fn routes() -> Router<AppState> {
    Router::new()
        .route("/api/me/avatar", put(upload).delete(remove))
        .route("/api/users/{id}/avatar", get(image))
        .route("/api/users/{id}/profile", get(profile))
}

/// Публичная карточка пользователя для всплывающего профиля.
#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
pub struct PublicProfile {
    id: i64,
    username: String,
    about: String,
    pronouns: String,
    banner_url: String,
    accent_color: Option<i32>,
    status_text: String,
    status_emoji: String,
    /// Номер версии аватара; 0 — аватара нет. Меняется при каждой загрузке (для обхода кэша).
    avatar_version: i32,
    /// Unix-время регистрации в мс.
    created_at: i64,
    /// Unix-время в мс; `null` — бессрочно.
    status_expires_at: Option<i64>,
    /// Тип активности (playing, listening, etc.).
    activity_type: String,
}

#[derive(diesel::QueryableByName)]
struct ProfileRow {
    #[diesel(sql_type = BigInt)]
    id: i64,
    #[diesel(sql_type = Text)]
    username: String,
    #[diesel(sql_type = Text)]
    about: String,
    #[diesel(sql_type = Text)]
    pronouns: String,
    #[diesel(sql_type = Text)]
    banner_url: String,
    #[diesel(sql_type = Nullable<Int4>)]
    accent_color: Option<i32>,
    #[diesel(sql_type = Text)]
    status_text: String,
    #[diesel(sql_type = Text)]
    status_emoji: String,
    #[diesel(sql_type = Int4)]
    avatar_version: i32,
    #[diesel(sql_type = Timestamptz)]
    created_at: chrono::DateTime<chrono::Utc>,
    #[diesel(sql_type = Nullable<Timestamptz>)]
    status_expires_at: Option<chrono::DateTime<chrono::Utc>>,
    #[diesel(sql_type = Text)]
    activity_type: String,
}

async fn profile(
    State(state): State<AppState>,
    AuthUser(_me): AuthUser,
    Path(id): Path<i64>,
) -> AppResult<Json<PublicProfile>> {
    let mut conn = state.pool.get().await?;
    let row: Option<ProfileRow> = diesel::sql_query(
        "SELECT id, username, about, pronouns, banner_url, accent_color, status_text, status_emoji, \
         CASE WHEN avatar IS NULL THEN 0 ELSE avatar_version END AS avatar_version, created_at, \
         status_expires_at, activity_type \
         FROM users WHERE id = $1",
    )
    .bind::<BigInt, _>(id)
    .get_result(&mut conn)
    .await
    .optional()?;
    let r = row.ok_or_else(|| AppError::not_found("user"))?;
    Ok(Json(PublicProfile {
        id: r.id,
        username: r.username,
        about: r.about,
        pronouns: r.pronouns,
        banner_url: r.banner_url,
        accent_color: r.accent_color,
        status_text: r.status_text,
        status_emoji: r.status_emoji,
        avatar_version: r.avatar_version,
        created_at: r.created_at.timestamp_millis(),
        status_expires_at: r.status_expires_at.map(|t| t.timestamp_millis()),
        activity_type: r.activity_type,
    }))
}

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
pub struct AvatarVersion {
    avatar_version: i32,
}

#[derive(diesel::QueryableByName)]
struct VersionRow {
    #[diesel(sql_type = Int4)]
    avatar_version: i32,
}

/// Загрузка своего аватара: тело запроса — сама картинка, тип в Content-Type.
async fn upload(
    State(state): State<AppState>,
    AuthUser(me): AuthUser,
    headers: HeaderMap,
    body: Bytes,
) -> AppResult<Json<AvatarVersion>> {
    let content_type = headers
        .get(header::CONTENT_TYPE)
        .and_then(|v| v.to_str().ok())
        .unwrap_or_default()
        .split(';')
        .next()
        .unwrap_or_default()
        .trim()
        .to_ascii_lowercase();
    if !ALLOWED.contains(&content_type.as_str()) {
        return Err(AppError::bad_request("avatar must be PNG, JPEG, WebP or GIF"));
    }
    if body.is_empty() || body.len() > MAX_AVATAR_BYTES {
        return Err(AppError::bad_request("avatar must be up to 1 MB"));
    }
    let mut conn = state.pool.get().await?;
    let row: VersionRow = diesel::sql_query(
        "UPDATE users SET avatar = $1, avatar_type = $2, avatar_version = avatar_version + 1 \
         WHERE id = $3 RETURNING avatar_version",
    )
    .bind::<Binary, _>(body.to_vec())
    .bind::<Text, _>(content_type)
    .bind::<BigInt, _>(me)
    .get_result(&mut conn)
    .await?;
    Ok(Json(AvatarVersion { avatar_version: row.avatar_version }))
}

async fn remove(State(state): State<AppState>, AuthUser(me): AuthUser) -> AppResult<StatusCode> {
    let mut conn = state.pool.get().await?;
    diesel::sql_query("UPDATE users SET avatar = NULL, avatar_type = '' WHERE id = $1")
        .bind::<BigInt, _>(me)
        .execute(&mut conn)
        .await?;
    Ok(StatusCode::NO_CONTENT)
}

#[derive(diesel::QueryableByName)]
struct ImageRow {
    #[diesel(sql_type = Nullable<Binary>)]
    avatar: Option<Vec<u8>>,
    #[diesel(sql_type = Text)]
    avatar_type: String,
}

async fn image(State(state): State<AppState>, Path(id): Path<i64>) -> AppResult<Response> {
    let mut conn = state.pool.get().await?;
    let row: Option<ImageRow> =
        diesel::sql_query("SELECT avatar, avatar_type FROM users WHERE id = $1")
            .bind::<BigInt, _>(id)
            .get_result(&mut conn)
            .await
            .optional()?;
    let (data, content_type) = match row {
        Some(ImageRow { avatar: Some(data), avatar_type }) if ALLOWED.contains(&avatar_type.as_str()) => {
            (data, avatar_type)
        }
        _ => return Err(AppError::not_found("avatar")),
    };
    Response::builder()
        .header(header::CONTENT_TYPE, content_type)
        .header(header::CONTENT_LENGTH, data.len())
        // Новая загрузка меняет ссылку (?v=<версия>); без версии другие увидят новый аватар через 5 минут.
        .header(header::CACHE_CONTROL, "public, max-age=300")
        .header(header::X_CONTENT_TYPE_OPTIONS, "nosniff")
        .body(Body::from(data))
        .map_err(|_| AppError(StatusCode::INTERNAL_SERVER_ERROR, "failed to build image".into()))
}
