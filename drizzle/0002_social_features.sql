ALTER TABLE profiles ADD COLUMN IF NOT EXISTS account_type varchar(20) NOT NULL DEFAULT 'personal';
ALTER TABLE profiles ADD COLUMN IF NOT EXISTS website varchar(200);
ALTER TABLE profiles ADD COLUMN IF NOT EXISTS location varchar(100);
ALTER TABLE profiles ADD COLUMN IF NOT EXISTS updated_at timestamptz NOT NULL DEFAULT now();

CREATE TABLE IF NOT EXISTS conversations (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  is_group boolean NOT NULL DEFAULT false,
  title varchar(80),
  created_by text NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE IF NOT EXISTS conversation_members (
  conversation_id uuid NOT NULL REFERENCES conversations(id) ON DELETE CASCADE,
  user_id text NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  joined_at timestamptz NOT NULL DEFAULT now(),
  last_read_at timestamptz,
  PRIMARY KEY(conversation_id,user_id)
);
CREATE INDEX IF NOT EXISTS conversation_members_user_idx ON conversation_members(user_id);
CREATE TABLE IF NOT EXISTS messages (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  conversation_id uuid NOT NULL REFERENCES conversations(id) ON DELETE CASCADE,
  sender_id text NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  body varchar(5000),
  media_url text,
  media_type varchar(20),
  created_at timestamptz NOT NULL DEFAULT now(),
  edited_at timestamptz,
  deleted_at timestamptz,
  CHECK (body IS NOT NULL OR media_url IS NOT NULL)
);
CREATE INDEX IF NOT EXISTS messages_conversation_created_idx ON messages(conversation_id,created_at DESC);
CREATE TABLE IF NOT EXISTS message_reactions (
  message_id uuid NOT NULL REFERENCES messages(id) ON DELETE CASCADE,
  user_id text NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  reaction varchar(32) NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY(message_id,user_id,reaction)
);
CREATE TABLE IF NOT EXISTS stories (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  author_id text NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  media_url text NOT NULL,
  media_type varchar(20) NOT NULL DEFAULT 'image',
  caption varchar(300),
  created_at timestamptz NOT NULL DEFAULT now(),
  expires_at timestamptz NOT NULL DEFAULT (now() + interval '24 hours')
);
CREATE INDEX IF NOT EXISTS stories_expiry_idx ON stories(expires_at DESC);
CREATE TABLE IF NOT EXISTS story_views (
  story_id uuid NOT NULL REFERENCES stories(id) ON DELETE CASCADE,
  viewer_id text NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  viewed_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY(story_id,viewer_id)
);
CREATE TABLE IF NOT EXISTS notifications (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  recipient_id text NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  actor_id text REFERENCES profiles(id) ON DELETE SET NULL,
  kind varchar(32) NOT NULL,
  entity_id text,
  message varchar(240) NOT NULL,
  is_read boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS notifications_recipient_created_idx ON notifications(recipient_id,created_at DESC);
CREATE TABLE IF NOT EXISTS saved_posts (
  user_id text NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  post_id uuid NOT NULL REFERENCES posts(id) ON DELETE CASCADE,
  created_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY(user_id,post_id)
);
CREATE TABLE IF NOT EXISTS user_blocks (
  blocker_id text NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  blocked_id text NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  created_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY(blocker_id,blocked_id),
  CHECK(blocker_id <> blocked_id)
);
CREATE TABLE IF NOT EXISTS follow_requests (
  requester_id text NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  target_id text NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  created_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY(requester_id,target_id),
  CHECK(requester_id <> target_id)
);
CREATE TABLE IF NOT EXISTS user_settings (
  user_id text PRIMARY KEY REFERENCES profiles(id) ON DELETE CASCADE,
  activity_status boolean NOT NULL DEFAULT true,
  last_seen boolean NOT NULL DEFAULT true,
  read_receipts boolean NOT NULL DEFAULT true,
  allow_tags boolean NOT NULL DEFAULT true,
  allow_mentions boolean NOT NULL DEFAULT true,
  allow_messages varchar(20) NOT NULL DEFAULT 'everyone',
  allow_calls varchar(20) NOT NULL DEFAULT 'everyone',
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE IF NOT EXISTS content_reports (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  reporter_id text NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  target_type varchar(20) NOT NULL,
  target_id text NOT NULL,
  reason varchar(80) NOT NULL,
  details varchar(1000),
  status varchar(20) NOT NULL DEFAULT 'open',
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS content_reports_status_idx ON content_reports(status,created_at DESC);

ALTER TABLE users ADD COLUMN IF NOT EXISTS deletion_requested_at timestamptz;
ALTER TABLE users ADD COLUMN IF NOT EXISTS deletion_scheduled_at timestamptz;

ALTER TABLE posts ADD COLUMN IF NOT EXISTS duration_seconds integer;

ALTER TABLE posts ADD COLUMN IF NOT EXISTS post_type varchar(20) NOT NULL DEFAULT 'text';
ALTER TABLE posts ADD COLUMN IF NOT EXISTS metadata jsonb;
ALTER TABLE posts ADD COLUMN IF NOT EXISTS media_items jsonb;
CREATE TABLE IF NOT EXISTS poll_votes (
  post_id uuid NOT NULL REFERENCES posts(id) ON DELETE CASCADE,
  user_id text NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  option_index integer NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY(post_id,user_id)
);
CREATE INDEX IF NOT EXISTS poll_votes_post_option_idx ON poll_votes(post_id,option_index);

ALTER TABLE messages ADD COLUMN IF NOT EXISTS expires_at timestamptz;
ALTER TABLE posts ADD COLUMN IF NOT EXISTS updated_at timestamptz NOT NULL DEFAULT now();

CREATE TABLE IF NOT EXISTS login_rate_limits (
  email_hash char(64) PRIMARY KEY,
  attempts integer NOT NULL DEFAULT 0,
  window_started_at timestamptz NOT NULL DEFAULT now(),
  locked_until timestamptz
);

CREATE TABLE IF NOT EXISTS media_uploads (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id text NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  blob_url text NOT NULL UNIQUE,
  content_type varchar(120) NOT NULL,
  size_bytes bigint,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS media_uploads_user_created_idx ON media_uploads(user_id,created_at DESC);

ALTER TABLE profiles ADD COLUMN IF NOT EXISTS last_active_at timestamptz;
