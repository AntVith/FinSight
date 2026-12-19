-- Learn tab: per-user lesson completion and optional, user-declared profile.
-- Safe to rerun. XP and levels are derived client-side and not stored.
CREATE TABLE IF NOT EXISTS finsight.learn_progress (
    user_id      INTEGER     NOT NULL REFERENCES finsight.users(id) ON DELETE CASCADE,
    lesson_id    TEXT        NOT NULL,
    completed_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    PRIMARY KEY (user_id, lesson_id)
);

CREATE TABLE IF NOT EXISTS finsight.learn_profile (
    user_id              INTEGER     PRIMARY KEY REFERENCES finsight.users(id) ON DELETE CASCADE,
    monthly_income_band  TEXT        CHECK (monthly_income_band IN ('under_2k', '2k_4k', '4k_6k', '6k_9k', '9k_plus')),
    has_children         BOOLEAN,
    has_student_loans    BOOLEAN,
    updated_at           TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
