-- Portal sign-in: users, sessions and a log of sign-in attempts, in the private schema "auth"
-- (GeoServer has no access to it, so these tables can never be published as a map layer).
-- Needs the API role from infra/server/db-api-role.sql. Apply with:  db/migrate.sh apply

CREATE TABLE auth.users (
  user_id         bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  username        text NOT NULL UNIQUE CHECK (username ~ '^[a-z0-9._-]{3,32}$'),
  full_name       text NOT NULL DEFAULT '',
  role            text NOT NULL DEFAULT 'viewer' CHECK (role IN ('admin', 'officer', 'viewer')),
  password_hash   text NOT NULL CHECK (password_hash LIKE 'scrypt$%'),   -- never a plain password
  is_active       boolean NOT NULL DEFAULT true,
  failed_attempts integer NOT NULL DEFAULT 0,
  locked_until    timestamptz,
  last_login_at   timestamptz,
  created_at      timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE auth.sessions (
  token_hash   bytea PRIMARY KEY,                      -- SHA-256 of the cookie value; the value itself is not stored
  user_id      bigint NOT NULL REFERENCES auth.users ON DELETE CASCADE,
  created_at   timestamptz NOT NULL DEFAULT now(),
  last_seen_at timestamptz NOT NULL DEFAULT now(),
  expires_at   timestamptz NOT NULL,
  ip           text,
  user_agent   text
);
CREATE INDEX sessions_user_id ON auth.sessions (user_id);

CREATE TABLE auth.login_events (
  event_id    bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  occurred_at timestamptz NOT NULL DEFAULT now(),
  username    text NOT NULL,
  success     boolean NOT NULL,
  ip          text
);
CREATE INDEX login_events_user_time ON auth.login_events (username, occurred_at DESC);

ALTER TABLE auth.users        OWNER TO upavp_geo_owner;
ALTER TABLE auth.sessions     OWNER TO upavp_geo_owner;
ALTER TABLE auth.login_events OWNER TO upavp_geo_owner;

-- The default privileges of schema auth would let developers and the general app role read these tables: take that away.
REVOKE ALL ON auth.users, auth.sessions, auth.login_events FROM PUBLIC, upavp_geo_app, upavp_geo_dev;

-- The API may check passwords and manage sessions, but can NOT create users, change passwords or change roles.
-- Users are managed only by an administrator (infra/server/portal-user.mjs).
GRANT USAGE ON SCHEMA auth TO upavp_geo_api;
GRANT SELECT ON auth.users TO upavp_geo_api;
GRANT UPDATE (failed_attempts, locked_until, last_login_at) ON auth.users TO upavp_geo_api;
GRANT SELECT, INSERT, UPDATE, DELETE ON auth.sessions TO upavp_geo_api;
GRANT INSERT ON auth.login_events TO upavp_geo_api;
