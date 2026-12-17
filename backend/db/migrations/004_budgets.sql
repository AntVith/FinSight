CREATE TABLE IF NOT EXISTS finsight.budgets (
    "id"               INT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    "user_id"          INT NOT NULL REFERENCES finsight.users(id) ON DELETE CASCADE,
    "category_primary" text NOT NULL,
    "monthly_limit"    numeric(12,2) NOT NULL CHECK (monthly_limit > 0),
    "created_at"       timestamp NOT NULL DEFAULT NOW(),
    "updated_at"       timestamp NOT NULL DEFAULT NOW(),
    CONSTRAINT budgets_user_category_key UNIQUE ("user_id", "category_primary")
);
