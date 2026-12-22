-- AETHER persistence schema (prepared for authenticated accounts).
-- API writes remain disabled until a verified identity/session layer is shipped.
CREATE TABLE IF NOT EXISTS public.aether_users (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  auth_provider text NOT NULL,
  auth_subject text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (auth_provider, auth_subject)
);

CREATE TABLE IF NOT EXISTS public.aether_conversations (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES public.aether_users(id) ON DELETE CASCADE,
  title text NOT NULL DEFAULT 'New conversation',
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS aether_conversations_user_updated_idx
  ON public.aether_conversations (user_id, updated_at DESC);

CREATE TABLE IF NOT EXISTS public.aether_messages (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  conversation_id uuid NOT NULL REFERENCES public.aether_conversations(id) ON DELETE CASCADE,
  user_id uuid NOT NULL REFERENCES public.aether_users(id) ON DELETE CASCADE,
  role text NOT NULL CHECK (role IN ('user', 'assistant', 'system')),
  content text NOT NULL CHECK (char_length(content) <= 50000),
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS aether_messages_conversation_created_idx
  ON public.aether_messages (conversation_id, created_at);
CREATE INDEX IF NOT EXISTS aether_messages_user_created_idx
  ON public.aether_messages (user_id, created_at DESC);

CREATE TABLE IF NOT EXISTS public.aether_learned_lessons (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES public.aether_users(id) ON DELETE CASCADE,
  category text NOT NULL CHECK (char_length(category) <= 80),
  rule text NOT NULL CHECK (char_length(rule) BETWEEN 1 AND 4000),
  correction_from text CHECK (char_length(correction_from) <= 4000),
  active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS aether_lessons_user_active_idx
  ON public.aether_learned_lessons (user_id, active, created_at DESC);

CREATE TABLE IF NOT EXISTS public.aether_user_settings (
  user_id uuid PRIMARY KEY REFERENCES public.aether_users(id) ON DELETE CASCADE,
  settings jsonb NOT NULL DEFAULT '{}'::jsonb CHECK (pg_column_size(settings) <= 65536),
  updated_at timestamptz NOT NULL DEFAULT now()
);

INSERT INTO public.aether_schema_migrations (version, description)
VALUES ('002', 'Create account-scoped conversations, messages, lessons, and settings tables')
ON CONFLICT (version) DO NOTHING;
