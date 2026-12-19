-- Signup and profile fields. Every column is nullable or defaulted so legacy rows
-- stay valid. The phone is optional, unverified and deliberately not unique: users
-- may share one. Age and age bracket are derived from date_of_birth at read time.
-- Safe to rerun.
ALTER TABLE finsight.users ADD COLUMN IF NOT EXISTS phone_e164 text;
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
