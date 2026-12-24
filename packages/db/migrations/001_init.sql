-- 001: core schema for admin, content workflow, media library, inquiries and security.
-- MySQL 8 / MariaDB 10.6+. All DATETIME values are UTC. JSON is kept in LONGTEXT and validated by CHECK.
-- Can also be imported by hand in phpMyAdmin (see docs/INSTALACE-CZ.md); it is safe to run twice.

CREATE TABLE IF NOT EXISTS users (
  id CHAR(36) PRIMARY KEY,
  email VARCHAR(255) NOT NULL,
  name VARCHAR(255) NOT NULL,
  role VARCHAR(20) NOT NULL CHECK (role IN ('owner', 'editor', 'viewer')),
  password_hash VARCHAR(500) NOT NULL,
  totp_secret VARCHAR(500),
  totp_enabled TINYINT(1) NOT NULL DEFAULT 0,
  failed_attempts INT NOT NULL DEFAULT 0,
  locked_until DATETIME(3),
  disabled TINYINT(1) NOT NULL DEFAULT 0,
  created_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  last_login_at DATETIME(3),
  UNIQUE KEY users_email (email)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_bin;

CREATE TABLE IF NOT EXISTS sessions (
  token_hash VARCHAR(128) PRIMARY KEY,
  user_id CHAR(36) NOT NULL,
  mfa_passed TINYINT(1) NOT NULL DEFAULT 0,
  created_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  expires_at DATETIME(3) NOT NULL,
  last_seen_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  user_agent VARCHAR(255),
  KEY sessions_expires (expires_at),
  CONSTRAINT sessions_user FOREIGN KEY (user_id) REFERENCES users (id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_bin;

CREATE TABLE IF NOT EXISTS content_overrides (
  brand VARCHAR(20) NOT NULL CHECK (brand IN ('aloha', 'rent-boats')),
  `key` VARCHAR(191) NOT NULL,
  draft LONGTEXT CHECK (draft IS NULL OR JSON_VALID(draft)),
  draft_updated_by CHAR(36),
  draft_updated_at DATETIME(3),
  published LONGTEXT CHECK (published IS NULL OR JSON_VALID(published)),
  published_by CHAR(36),
  published_at DATETIME(3),
  PRIMARY KEY (brand, `key`),
  CONSTRAINT overrides_draft_user FOREIGN KEY (draft_updated_by) REFERENCES users (id) ON DELETE SET NULL,
  CONSTRAINT overrides_published_user FOREIGN KEY (published_by) REFERENCES users (id) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_bin;

CREATE TABLE IF NOT EXISTS content_history (
  id BIGINT AUTO_INCREMENT PRIMARY KEY,
  brand VARCHAR(20) NOT NULL,
  `key` VARCHAR(191) NOT NULL,
  action VARCHAR(20) NOT NULL CHECK (action IN ('draft', 'publish', 'discard', 'unpublish', 'restore')),
  value LONGTEXT CHECK (value IS NULL OR JSON_VALID(value)),
  actor CHAR(36),
  at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  KEY history_key (brand, `key`),
  CONSTRAINT history_actor FOREIGN KEY (actor) REFERENCES users (id) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_bin;

CREATE TABLE IF NOT EXISTS media_assets (
  id CHAR(36) PRIMARY KEY,
  brand VARCHAR(20) NOT NULL CHECK (brand IN ('aloha', 'rent-boats')),
  original_filename VARCHAR(255) NOT NULL,
  storage_key VARCHAR(191) NOT NULL,
  mime VARCHAR(100) NOT NULL,
  width INT NOT NULL,
  height INT NOT NULL,
  bytes INT NOT NULL,
  sha256 CHAR(64) NOT NULL,
  owner_credit TEXT NOT NULL,
  subject_owner VARCHAR(255) NOT NULL,
  source_description TEXT NOT NULL,
  captured_on DATE,
  location TEXT,
  rights_status VARCHAR(20) NOT NULL DEFAULT 'pending' CHECK (rights_status IN ('pending', 'approved', 'rejected')),
  rights_evidence TEXT,
  social_approved TINYINT(1) NOT NULL DEFAULT 0,
  alt TEXT NOT NULL,
  focal_x DOUBLE NOT NULL DEFAULT 0.5 CHECK (focal_x BETWEEN 0 AND 1),
  focal_y DOUBLE NOT NULL DEFAULT 0.5 CHECK (focal_y BETWEEN 0 AND 1),
  variants LONGTEXT NOT NULL CHECK (JSON_VALID(variants)),
  created_by CHAR(36),
  created_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  approved_by CHAR(36),
  approved_at DATETIME(3),
  UNIQUE KEY media_storage_key (storage_key),
  UNIQUE KEY media_brand_sha (brand, sha256),
  CONSTRAINT media_creator FOREIGN KEY (created_by) REFERENCES users (id) ON DELETE SET NULL,
  CONSTRAINT media_approver FOREIGN KEY (approved_by) REFERENCES users (id) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_bin;

CREATE TABLE IF NOT EXISTS media_slot_assignments (
  slot VARCHAR(191) PRIMARY KEY,
  asset_id CHAR(36) NOT NULL,
  assigned_by CHAR(36),
  assigned_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  CONSTRAINT slot_asset FOREIGN KEY (asset_id) REFERENCES media_assets (id) ON DELETE CASCADE,
  CONSTRAINT slot_user FOREIGN KEY (assigned_by) REFERENCES users (id) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_bin;

CREATE TABLE IF NOT EXISTS inquiries (
  id CHAR(36) PRIMARY KEY,
  brand VARCHAR(20) NOT NULL CHECK (brand IN ('aloha', 'rent-boats')),
  created_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  name TEXT NOT NULL,
  email TEXT NOT NULL,
  phone TEXT,
  topic VARCHAR(100) NOT NULL,
  service_id VARCHAR(100),
  preferred_date DATE,
  guests INT,
  message MEDIUMTEXT NOT NULL,
  status VARCHAR(20) NOT NULL DEFAULT 'new' CHECK (status IN ('new', 'in-progress', 'closed', 'spam')),
  delivery_status VARCHAR(20) NOT NULL DEFAULT 'stored' CHECK (delivery_status IN ('stored', 'sent', 'failed', 'sink')),
  internal_note TEXT,
  updated_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  updated_by CHAR(36),
  KEY inquiries_brand_created (brand, created_at),
  CONSTRAINT inquiries_user FOREIGN KEY (updated_by) REFERENCES users (id) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_bin;

CREATE TABLE IF NOT EXISTS mail_outbox (
  id CHAR(36) PRIMARY KEY,
  created_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  mode VARCHAR(10) NOT NULL CHECK (mode IN ('sink', 'smtp')),
  recipient TEXT NOT NULL,
  subject TEXT NOT NULL,
  body MEDIUMTEXT NOT NULL,
  status VARCHAR(20) NOT NULL CHECK (status IN ('captured', 'sent', 'failed')),
  error TEXT
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_bin;

CREATE TABLE IF NOT EXISTS audit_log (
  id BIGINT AUTO_INCREMENT PRIMARY KEY,
  at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  actor_id CHAR(36),
  actor_email VARCHAR(255),
  action VARCHAR(100) NOT NULL,
  target TEXT,
  details LONGTEXT NOT NULL CHECK (JSON_VALID(details)),
  KEY audit_at (at),
  CONSTRAINT audit_actor FOREIGN KEY (actor_id) REFERENCES users (id) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_bin;

CREATE TABLE IF NOT EXISTS rate_limits (
  bucket VARCHAR(64) NOT NULL,
  key_hash VARCHAR(128) NOT NULL,
  window_start BIGINT NOT NULL COMMENT 'unix seconds',
  hits INT NOT NULL DEFAULT 0,
  PRIMARY KEY (bucket, key_hash, window_start),
  KEY rate_window (window_start)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_bin;

CREATE TABLE IF NOT EXISTS signoffs (
  `key` VARCHAR(191) PRIMARY KEY,
  signed_by CHAR(36),
  signed_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  note TEXT,
  CONSTRAINT signoffs_user FOREIGN KEY (signed_by) REFERENCES users (id) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_bin;
