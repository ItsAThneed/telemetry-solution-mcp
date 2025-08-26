-- Add session token security fields
ALTER TABLE "sessions" ADD COLUMN "session_token" VARCHAR(128) NOT NULL DEFAULT '';
ALTER TABLE "sessions" ADD COLUMN "token_salt" VARCHAR(32) NOT NULL DEFAULT '';  
ALTER TABLE "sessions" ADD COLUMN "identity_hash" VARCHAR(128) NOT NULL DEFAULT '';

-- Create index on session_token for fast lookups
CREATE INDEX "sessions_session_token_idx" ON "sessions"("session_token");

-- Comment describing the security enhancement
COMMENT ON COLUMN "sessions"."session_token" IS 'HMAC token binding session to device identity for replay attack prevention';
COMMENT ON COLUMN "sessions"."token_salt" IS 'Random salt used in session token generation';
COMMENT ON COLUMN "sessions"."identity_hash" IS 'Hash of device identity for validation';