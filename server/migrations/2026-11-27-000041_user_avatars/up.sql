-- Аватар пользователя: картинка до 1 МБ прямо в БД (как эмодзи сервера).
ALTER TABLE users
    ADD COLUMN IF NOT EXISTS avatar BYTEA,
    ADD COLUMN IF NOT EXISTS avatar_type TEXT NOT NULL DEFAULT '',
    ADD COLUMN IF NOT EXISTS avatar_version INT NOT NULL DEFAULT 0;
