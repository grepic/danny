-- 001: core schema for admin, content workflow, media library, inquiries and security.
CREATE EXTENSION IF NOT EXISTS pgcrypto;

CREATE TABLE users (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  email text NOT NULL,
  name text NOT NULL,
  role text NOT NULL CHECK (role IN ('owner', 'editor', 'viewer')),
  password_hash text NOT NULL,
  totp_secret text,
  totp_enabled boolean NOT NULL DEFAULT false,
  failed_attempts integer NOT NULL DEFAULT 0,
  locked_until timestamptz,
  disabled boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now(),
  last_login_at timestamptz
);
CREATE UNIQUE INDEX users_email_lower ON users (lower(email));

CREATE TABLE sessions (
  token_hash text PRIMARY KEY,
  user_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  mfa_passed boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now(),
  expires_at timestamptz NOT NULL,
  last_seen_at timestamptz NOT NULL DEFAULT now(),
  user_agent text
);
CREATE INDEX sessions_user ON sessions (user_id);

CREATE TABLE content_overrides (
  brand text NOT NULL CHECK (brand IN ('aloha', 'rent-boats')),
  key text NOT NULL,
  draft jsonb,
  draft_updated_by uuid REFERENCES users(id) ON DELETE SET NULL,
  draft_updated_at timestamptz,
  published jsonb,
  published_by uuid REFERENCES users(id) ON DELETE SET NULL,
  published_at timestamptz,
  PRIMARY KEY (brand, key)
);

CREATE TABLE content_history (
  id bigserial PRIMARY KEY,
  brand text NOT NULL,
  key text NOT NULL,
  action text NOT NULL CHECK (action IN ('draft', 'publish', 'discard', 'unpublish', 'restore')),
  value jsonb,
  actor uuid REFERENCES users(id) ON DELETE SET NULL,
  at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE media_assets (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  brand text NOT NULL CHECK (brand IN ('aloha', 'rent-boats')),
  original_filename text NOT NULL,
  storage_key text NOT NULL UNIQUE,
  mime text NOT NULL,
  width integer NOT NULL,
  height integer NOT NULL,
  bytes integer NOT NULL,
  sha256 text NOT NULL,
  owner_credit text NOT NULL,
  subject_owner text NOT NULL,
  source_description text NOT NULL,
  captured_on date,
  location text,
  rights_status text NOT NULL DEFAULT 'pending' CHECK (rights_status IN ('pending', 'approved', 'rejected')),
  rights_evidence text,
  social_approved boolean NOT NULL DEFAULT false,
  alt text NOT NULL DEFAULT '',
  focal_x real NOT NULL DEFAULT 0.5 CHECK (focal_x BETWEEN 0 AND 1),
  focal_y real NOT NULL DEFAULT 0.5 CHECK (focal_y BETWEEN 0 AND 1),
  variants jsonb NOT NULL DEFAULT '[]',
  created_by uuid REFERENCES users(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  approved_by uuid REFERENCES users(id) ON DELETE SET NULL,
  approved_at timestamptz
);
CREATE UNIQUE INDEX media_brand_sha ON media_assets (brand, sha256);

CREATE TABLE media_slot_assignments (
  slot text PRIMARY KEY,
  asset_id uuid NOT NULL REFERENCES media_assets(id) ON DELETE CASCADE,
  assigned_by uuid REFERENCES users(id) ON DELETE SET NULL,
  assigned_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE inquiries (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  brand text NOT NULL CHECK (brand IN ('aloha', 'rent-boats')),
  created_at timestamptz NOT NULL DEFAULT now(),
  name text NOT NULL,
  email text NOT NULL,
  phone text,
  topic text NOT NULL,
  service_id text,
  preferred_date date,
  guests integer,
  message text NOT NULL,
  status text NOT NULL DEFAULT 'new' CHECK (status IN ('new', 'in-progress', 'closed', 'spam')),
  delivery_status text NOT NULL DEFAULT 'stored' CHECK (delivery_status IN ('stored', 'sent', 'failed', 'sink')),
  internal_note text,
  updated_at timestamptz NOT NULL DEFAULT now(),
  updated_by uuid REFERENCES users(id) ON DELETE SET NULL
);
CREATE INDEX inquiries_brand_created ON inquiries (brand, created_at DESC);

CREATE TABLE mail_outbox (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  created_at timestamptz NOT NULL DEFAULT now(),
  mode text NOT NULL CHECK (mode IN ('sink', 'smtp')),
  recipient text NOT NULL,
  subject text NOT NULL,
  body text NOT NULL,
  status text NOT NULL CHECK (status IN ('captured', 'sent', 'failed')),
  error text
);

CREATE TABLE audit_log (
  id bigserial PRIMARY KEY,
  at timestamptz NOT NULL DEFAULT now(),
  actor_id uuid REFERENCES users(id) ON DELETE SET NULL,
  actor_email text,
  action text NOT NULL,
  target text,
  details jsonb NOT NULL DEFAULT '{}'
);
CREATE INDEX audit_at ON audit_log (at DESC);

CREATE TABLE rate_limits (
  bucket text NOT NULL,
  key_hash text NOT NULL,
  window_start timestamptz NOT NULL,
  hits integer NOT NULL DEFAULT 0,
  PRIMARY KEY (bucket, key_hash, window_start)
);

CREATE TABLE signoffs (
  key text PRIMARY KEY,
  signed_by uuid REFERENCES users(id) ON DELETE SET NULL,
  signed_at timestamptz NOT NULL DEFAULT now(),
  note text
);
