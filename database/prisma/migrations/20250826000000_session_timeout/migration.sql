-- Migration: Add session timeout and activity tracking fields
-- This implements the heartbeat session management system

-- Add new columns to sessions table
ALTER TABLE sessions 
  ADD COLUMN last_activity TIMESTAMPTZ DEFAULT NOW(),
  ADD COLUMN end_reason VARCHAR(50);

-- Update existing sessions to have proper sessionEnd values
-- Sessions without sessionEnd get sessionStart + 1 hour as default
UPDATE sessions 
SET sessionEnd = sessionStart + INTERVAL '1 hour'
WHERE sessionEnd IS NULL;

-- Make sessionEnd NOT NULL since we now always set it
ALTER TABLE sessions 
  ALTER COLUMN sessionEnd SET NOT NULL;

-- Create index for session validation queries (performance optimization)
CREATE INDEX idx_sessions_end_time ON sessions(sessionEnd);
CREATE INDEX idx_sessions_last_activity ON sessions(last_activity);

-- Add comments for documentation
COMMENT ON COLUMN sessions.sessionEnd IS 'Always populated - either explicit close time or auto-timeout (sessionStart + 1 hour)';
COMMENT ON COLUMN sessions.last_activity IS 'Updated on every telemetry activity - used for session extension';
COMMENT ON COLUMN sessions.end_reason IS 'How session ended: EXPLICIT_CLOSE, ACTIVITY_TIMEOUT, SESSION_REPLACED, etc.';