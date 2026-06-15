-- Sessions table for persistent login
CREATE TABLE sessions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID REFERENCES users(id) ON DELETE CASCADE,
  session_token TEXT UNIQUE NOT NULL,
  expires_at TIMESTAMPTZ NOT NULL,
  created_at TIMESTAMPTZ DEFAULT now()
);

-- Enable RLS
ALTER TABLE sessions ENABLE ROW LEVEL SECURITY;

-- RLS Policies for sessions
CREATE POLICY "select_sessions_authenticated" ON sessions FOR SELECT
  TO authenticated USING (true);
CREATE POLICY "insert_sessions_authenticated" ON sessions FOR INSERT
  TO authenticated WITH CHECK (true);
CREATE POLICY "delete_sessions_authenticated" ON sessions FOR DELETE
  TO authenticated USING (true);

-- Index for session lookups
CREATE INDEX idx_sessions_token ON sessions(session_token);
CREATE INDEX idx_sessions_user ON sessions(user_id);