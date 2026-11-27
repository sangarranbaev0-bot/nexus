-- Таблица правил автомодерации: код (automod.rs) уже использовал её, а миграции не было.
CREATE TABLE IF NOT EXISTS automod_rules (
    id         BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    server_id  BIGINT NOT NULL REFERENCES servers(id) ON DELETE CASCADE,
    pattern    TEXT NOT NULL,
    action     TEXT NOT NULL DEFAULT 'delete',
    note       TEXT NOT NULL DEFAULT '',
    created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS automod_rules_server_idx ON automod_rules(server_id);
