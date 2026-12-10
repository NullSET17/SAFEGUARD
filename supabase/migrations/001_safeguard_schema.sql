-- SAFEGUARD (NullSET17/SAFEGUARD) Production Schema, RLS, Storage & Realtime

CREATE EXTENSION IF NOT EXISTS "pgcrypto";

-- 1. Incidents Table
CREATE TABLE IF NOT EXISTS public.incidents (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  case_code text UNIQUE NOT NULL,
  category text NOT NULL CHECK (category IN ('CHILD', 'WOMAN', 'SENIOR', 'ADULT', 'SOS_DIRECT')),
  scenario text NOT NULL,
  urgency_level text NOT NULL CHECK (urgency_level IN ('CRITICAL_SOS', 'URGENT_DISPATCH', 'COUNSELOR_OUTREACH')),
  assigned_helpline text NOT NULL,
  latitude double precision,
  longitude double precision,
  resolved_address text,
  cover_story text,
  evidence_path text,
  email_dispatched boolean NOT NULL DEFAULT false,
  sms_dispatched boolean NOT NULL DEFAULT false,
  status text NOT NULL DEFAULT 'OPEN' CHECK (status IN ('OPEN', 'DISPATCHED', 'COUNSELOR_CONNECTED', 'RESOLVED')),
  created_at timestamptz NOT NULL DEFAULT now()
);

-- 2. Ephemeral Messages Table
CREATE TABLE IF NOT EXISTS public.ephemeral_messages (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  incident_id uuid NOT NULL REFERENCES public.incidents(id) ON DELETE CASCADE,
  sender_role text NOT NULL CHECK (sender_role IN ('VICTIM', 'RESPONDER')),
  content text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);

-- 3. Responder Accounts Table
CREATE TABLE IF NOT EXISTS public.responder_accounts (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  email text UNIQUE NOT NULL,
  password_hash text NOT NULL,
  organization_name text NOT NULL,
  role text NOT NULL CHECK (role IN ('POLICE', 'NGO', 'COUNSELOR')),
  created_at timestamptz NOT NULL DEFAULT now()
);

-- Performance Indexes
CREATE INDEX IF NOT EXISTS idx_incidents_urgency_created
  ON public.incidents (urgency_level, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_incidents_status
  ON public.incidents (status);

CREATE INDEX IF NOT EXISTS idx_ephemeral_messages_incident_created
  ON public.ephemeral_messages (incident_id, created_at ASC);

-- 4. Strict Row-Level Security (RLS)
ALTER TABLE public.incidents ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.ephemeral_messages ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.responder_accounts ENABLE ROW LEVEL SECURITY;

-- Explicitly deny anon direct access; all victim writes run server-side via SUPABASE_SERVICE_ROLE_KEY
CREATE POLICY "Authenticated responders can read incidents"
  ON public.incidents
  FOR SELECT
  TO authenticated
  USING (true);

CREATE POLICY "Authenticated responders can update incidents"
  ON public.incidents
  FOR UPDATE
  TO authenticated
  USING (true)
  WITH CHECK (true);

CREATE POLICY "Authenticated responders can read ephemeral messages"
  ON public.ephemeral_messages
  FOR SELECT
  TO authenticated
  USING (true);

CREATE POLICY "Authenticated responders can insert ephemeral messages"
  ON public.ephemeral_messages
  FOR INSERT
  TO authenticated
  WITH CHECK (true);

CREATE POLICY "Service role only for responder_accounts"
  ON public.responder_accounts
  FOR ALL
  TO service_role
  USING (true)
  WITH CHECK (true);

-- 5. Private Storage Bucket (evidence-vault)
INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES (
  'evidence-vault',
  'evidence-vault',
  false,
  4194304,
  ARRAY['application/pdf', 'image/png', 'image/jpeg', 'text/plain']
)
ON CONFLICT (id) DO NOTHING;

CREATE POLICY "Service role only for evidence-vault"
  ON storage.objects
  FOR ALL
  TO service_role
  USING (bucket_id = 'evidence-vault')
  WITH CHECK (bucket_id = 'evidence-vault');

-- 6. Supabase Realtime Publication
ALTER PUBLICATION supabase_realtime ADD TABLE public.incidents, public.ephemeral_messages;
