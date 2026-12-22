-- AETHER database bootstrap.
-- User chat, settings, and tokens are intentionally not persisted until
-- authenticated user ownership and retention controls are implemented.
CREATE TABLE IF NOT EXISTS public.aether_schema_migrations (
  version text PRIMARY KEY,
  description text NOT NULL,
  applied_at timestamptz NOT NULL DEFAULT now()
);

INSERT INTO public.aether_schema_migrations (version, description)
VALUES ('001', 'Initial AETHER database bootstrap')
ON CONFLICT (version) DO NOTHING;
