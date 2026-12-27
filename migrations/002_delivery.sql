CREATE TABLE forge.projects (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
 org_id uuid NOT NULL REFERENCES forge.orgs ON DELETE CASCADE,
 name text NOT NULL,
 UNIQUE(org_id,name)
);
CREATE TABLE forge.envs (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
 project_id uuid NOT NULL REFERENCES forge.projects ON DELETE CASCADE,
 name text NOT NULL,
 killed boolean NOT NULL DEFAULT false,
 UNIQUE(project_id,name),
 UNIQUE(project_id,id)
);
CREATE TABLE forge.flags (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
 project_id uuid NOT NULL REFERENCES forge.projects ON DELETE CASCADE,
 key text NOT NULL,
 description text NOT NULL DEFAULT '',
 tags text[] NOT NULL DEFAULT '{}',
 archived boolean NOT NULL DEFAULT false,
 UNIQUE(project_id,key),
 UNIQUE(project_id,id)
);
CREATE TABLE forge.configs (
 project_id uuid NOT NULL,
 flag_id uuid NOT NULL,
 env_id uuid NOT NULL,
 version integer NOT NULL DEFAULT 1,
 config jsonb NOT NULL,
 PRIMARY KEY(env_id,flag_id),
 FOREIGN KEY(project_id,env_id) REFERENCES forge.envs(project_id,id) ON DELETE CASCADE,
 FOREIGN KEY(project_id,flag_id) REFERENCES forge.flags(project_id,id) ON DELETE CASCADE
);
CREATE TABLE forge.segments (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
 env_id uuid NOT NULL REFERENCES forge.envs ON DELETE CASCADE,
 data jsonb NOT NULL,
 version integer NOT NULL DEFAULT 1,
 CONSTRAINT named CHECK(data ? 'name')
);
CREATE UNIQUE INDEX segment_name ON forge.segments(env_id,(data->>'name'));
CREATE TABLE forge.keys (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
 env_id uuid NOT NULL REFERENCES forge.envs ON DELETE CASCADE,
 label text NOT NULL,
 digest text UNIQUE NOT NULL,
 prefix text NOT NULL,
 last_used timestamptz,
 revoked_at timestamptz
);
CREATE INDEX key_lookup ON forge.keys(env_id);
CREATE TABLE forge.audit (
 id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
 env_id uuid NOT NULL REFERENCES forge.envs ON DELETE CASCADE,
 actor uuid NOT NULL,
 action text NOT NULL,
 flag_id uuid,
 before_state jsonb,
 after_state jsonb,
 created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX audit_lookup ON forge.audit(env_id,id DESC);
CREATE TABLE forge.metrics (
 env_id uuid NOT NULL REFERENCES forge.envs ON DELETE CASCADE,
 flag_id uuid NOT NULL REFERENCES forge.flags ON DELETE CASCADE,
 hour timestamptz NOT NULL DEFAULT date_trunc('hour',now()),
 result text NOT NULL,
 hits bigint NOT NULL DEFAULT 1,
 PRIMARY KEY(env_id,flag_id,hour,result)
);
CREATE INDEX expired_metrics ON forge.metrics(hour);
CREATE TABLE forge.handoffs (
 digest text PRIMARY KEY,
 user_id uuid REFERENCES forge.users ON DELETE CASCADE,
 env_id uuid REFERENCES forge.envs ON DELETE CASCADE,
 expires_at timestamptz NOT NULL
);
