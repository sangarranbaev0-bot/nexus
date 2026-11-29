-- Per-user mute (unidirectional)
CREATE TABLE muted_users (
    user_id BIGINT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    target_id BIGINT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    PRIMARY KEY (user_id, target_id),
    CHECK (user_id != target_id)
);

CREATE INDEX idx_muted_users_target_id ON muted_users(target_id);