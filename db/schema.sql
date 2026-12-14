-- TutorDesk PostgreSQL schema.
-- Modelling notes: users carry the role; tutor_profiles is a 1:1 extension
-- for tutors; bookings reference both parties and keep a status so
-- cancellations are auditable instead of deleted.

CREATE TABLE IF NOT EXISTS users (
  id            TEXT PRIMARY KEY,
  email         TEXT NOT NULL UNIQUE,
  name          TEXT NOT NULL,
  role          TEXT NOT NULL CHECK (role IN ('learner', 'tutor', 'admin')),
  password_hash TEXT NOT NULL,
  active        BOOLEAN NOT NULL DEFAULT TRUE,
  created_at    TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS tutor_profiles (
  user_id         TEXT PRIMARY KEY REFERENCES users (id) ON DELETE CASCADE,
  subjects        TEXT[] NOT NULL DEFAULT '{}',
  bio             TEXT NOT NULL DEFAULT '',
  hourly_rate_inr INTEGER NOT NULL CHECK (hourly_rate_inr >= 0),
  rating          NUMERIC(2, 1) NOT NULL DEFAULT 0,
  languages       TEXT[] NOT NULL DEFAULT '{}'
);

CREATE TABLE IF NOT EXISTS bookings (
  id         TEXT PRIMARY KEY,
  learner_id TEXT NOT NULL REFERENCES users (id),
  tutor_id   TEXT NOT NULL REFERENCES users (id),
  subject    TEXT NOT NULL,
  starts_at  TIMESTAMPTZ NOT NULL,
  ends_at    TIMESTAMPTZ NOT NULL CHECK (ends_at > starts_at),
  status     TEXT NOT NULL DEFAULT 'booked' CHECK (status IN ('booked', 'cancelled')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_bookings_tutor_time ON bookings (tutor_id, starts_at);
CREATE INDEX IF NOT EXISTS idx_bookings_learner_time ON bookings (learner_id, starts_at);
CREATE INDEX IF NOT EXISTS idx_users_email_lower ON users (lower(email));
