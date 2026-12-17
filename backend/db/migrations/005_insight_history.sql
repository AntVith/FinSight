-- Insights become an append-only history: drop the per-user UNIQUE and add the
-- month each run covers. Safe to rerun and to apply over existing rows.
DO $$
DECLARE
    constraint_name text;
BEGIN
    FOR constraint_name IN
        SELECT c.conname
        FROM pg_constraint c
        JOIN pg_attribute a ON a.attrelid = c.conrelid AND a.attnum = ANY (c.conkey)
        WHERE c.conrelid = 'finsight.insights'::regclass
          AND c.contype = 'u'
          AND array_length(c.conkey, 1) = 1
          AND a.attname = 'user_id'
    LOOP
        EXECUTE format('ALTER TABLE finsight.insights DROP CONSTRAINT %I', constraint_name);
    END LOOP;
END
$$;

ALTER TABLE finsight.insights ADD COLUMN IF NOT EXISTS "period_start" date;
ALTER TABLE finsight.insights ADD COLUMN IF NOT EXISTS "period_end" date;

UPDATE finsight.insights
SET period_start = date_trunc('month', created_at)::date,
    period_end   = (date_trunc('month', created_at) + interval '1 month' - interval '1 day')::date
WHERE period_start IS NULL OR period_end IS NULL;

ALTER TABLE finsight.insights ALTER COLUMN "period_start" SET NOT NULL;
ALTER TABLE finsight.insights ALTER COLUMN "period_end" SET NOT NULL;

CREATE INDEX IF NOT EXISTS insights_user_created_idx
    ON finsight.insights (user_id, created_at DESC, id DESC);
