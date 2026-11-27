// Пересобирать сервер, когда меняются миграции: они встраиваются в бинарник (embed_migrations!).
fn main() {
    println!("cargo:rerun-if-changed=migrations");
}
