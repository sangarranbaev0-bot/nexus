ALTER TABLE messages ADD COLUMN poll TEXT;

CREATE TABLE poll_votes (
    message_id INT8 NOT NULL REFERENCES messages(id) ON DELETE CASCADE,
    user_id INT8 NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    option_index INT8 NOT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    PRIMARY KEY (message_id, user_id)
);
