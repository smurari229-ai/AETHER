-- Shared atomic rate-limit buckets for serverless API instances.
-- Additive migration only; no existing application rows are modified or deleted.
CREATE TABLE IF NOT EXISTS public.aether_rate_limits (
  bucket_key text PRIMARY KEY CHECK (char_length(bucket_key) <= 160),
  window_started_at timestamptz NOT NULL,
  request_count integer NOT NULL CHECK (request_count >= 0),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS aether_rate_limits_updated_idx
  ON public.aether_rate_limits (updated_at);

INSERT INTO public.aether_schema_migrations (version, description)
VALUES ('003', 'Create shared atomic API rate-limit buckets')
ON CONFLICT (version) DO NOTHING;
