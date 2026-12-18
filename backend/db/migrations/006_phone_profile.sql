-- Phone verification and profile fields. Every column is nullable or defaulted so
-- legacy rows stay valid. Phone is deliberately not unique: users may share one.
-- Safe to rerun.
ALTER TABLE finsight.users ADD COLUMN IF NOT EXISTS phone_e164 text;
ALTER TABLE finsight.users ADD COLUMN IF NOT EXISTS phone_verified_at timestamptz;
ALTER TABLE finsight.users ADD COLUMN IF NOT EXISTS date_of_birth date;
ALTER TABLE finsight.users ADD COLUMN IF NOT EXISTS age_consent_personalization boolean NOT NULL DEFAULT false;
ALTER TABLE finsight.users ADD COLUMN IF NOT EXISTS marketing_consent boolean NOT NULL DEFAULT false;
ALTER TABLE finsight.users ADD COLUMN IF NOT EXISTS terms_accepted_version text;
ALTER TABLE finsight.users ADD COLUMN IF NOT EXISTS terms_accepted_at timestamptz;
ALTER TABLE finsight.users ADD COLUMN IF NOT EXISTS employment_status text;
ALTER TABLE finsight.users ADD COLUMN IF NOT EXISTS income_range text;
ALTER TABLE finsight.users ADD COLUMN IF NOT EXISTS referral_source text;
ALTER TABLE finsight.users ADD COLUMN IF NOT EXISTS financial_goals text[];
ALTER TABLE finsight.users ADD COLUMN IF NOT EXISTS profile_prompt_skip_count smallint NOT NULL DEFAULT 0;

-- One row per code sent. A resend invalidates earlier rows by setting consumed_at,
-- and the sends-per-hour limit counts rows by phone.
CREATE TABLE IF NOT EXISTS finsight.phone_verifications (
    "id" INT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    "user_id" INT NOT NULL REFERENCES finsight.users(id) ON DELETE CASCADE,
    "purpose" text NOT NULL,
    "phone_e164" text NOT NULL,
    "code_hash" text NOT NULL,
    "salt" text NOT NULL,
    "expires_at" timestamptz NOT NULL,
    "attempts" smallint NOT NULL DEFAULT 0,
    "created_at" timestamptz NOT NULL DEFAULT NOW(),
    "consumed_at" timestamptz
);

CREATE INDEX IF NOT EXISTS phone_verifications_active_idx
    ON finsight.phone_verifications (user_id, phone_e164, purpose, created_at DESC);
CREATE INDEX IF NOT EXISTS phone_verifications_phone_sent_idx
    ON finsight.phone_verifications (phone_e164, created_at);
