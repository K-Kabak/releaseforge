CREATE SCHEMA forge;
REVOKE ALL ON SCHEMA forge FROM PUBLIC;
CREATE TABLE forge.users (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
 email text UNIQUE NOT NULL,
 password_hash text NOT NULL,
 expires_at timestamptz
);
CREATE TABLE forge.sessions (
 digest text PRIMARY KEY,
 user_id uuid NOT NULL REFERENCES forge.users ON DELETE CASCADE,
 expires_at timestamptz NOT NULL
);
CREATE TABLE forge.orgs (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
 name text NOT NULL
);
CREATE TABLE forge.members (
 org_id uuid REFERENCES forge.orgs ON DELETE CASCADE,
 user_id uuid REFERENCES forge.users ON DELETE CASCADE,
 role text NOT NULL CHECK(role IN ('OWNER','ADMIN','DEVELOPER','VIEWER')),
 PRIMARY KEY (org_id,user_id)
);
CREATE INDEX member_lookup ON forge.members(user_id);
CREATE TABLE forge.limits (
 id text PRIMARY KEY,
 hits integer NOT NULL,
 expires_at timestamptz NOT NULL
);
