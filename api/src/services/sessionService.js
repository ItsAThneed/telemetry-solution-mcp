/**
 * Session Management Service
 * 
 * Handles session validation, heartbeat extension, and automatic session transitions.
 * Implements the 1-hour heartbeat session management system.
 */

const { PrismaClient } = require('@prisma/client');
const sessionTokenService = require('./sessionTokenService');

// Use existing Prisma instance or create new one
const prisma = global.prisma || new PrismaClient({
  log: process.env.NODE_ENV === 'development' ? ['query', 'info', 'warn', 'error'] : ['warn', 'error'],
});

if (process.env.NODE_ENV !== 'production') {
  global.prisma = prisma;
}

class SessionService {
  /**
   * Check if a session is still valid (not expired)
   * @param {Object} session - Session object from database
   * @returns {boolean} - True if session is valid
   */
  isSessionValid(session) {
    if (!session) return false;
    
    const now = new Date();
    const sessionEnd = new Date(session.sessionEnd);
    
    return now < sessionEnd;
  }

  /**
   * Extend session by 1 hour from current time
   * Updates sessionEnd and lastActivity
   * @param {string} sessionId - UUID of session to extend
   * @returns {Object} - Updated session
   */
  async extendSession(sessionId) {
    const now = new Date();
    const newEnd = new Date(now.getTime() + (60 * 60 * 1000)); // +1 hour

    const updatedSession = await prisma.session.update({
      where: { id: sessionId },
      data: {
        sessionEnd: newEnd,
        lastActivity: now,
        endReason: null // Clear end reason since session is active
      }
    });

    if (process.env.NODE_ENV === 'development') {
      console.log(`⏰ Session ${sessionId} extended to ${newEnd.toISOString()}`);
    }
    return updatedSession;
  }

  /**
   * Validate session and extend if valid, or handle expiry
   * @param {string} sessionId - UUID of session to validate
   * @param {string} iauId - Expected IAU combination ID
   * @param {string} sessionToken - Security token for identity binding
   * @param {string} identity - Device hardware signature
   * @returns {Object} - { valid: boolean, session?: Object, error?: Object }
   */
  async validateAndExtendSession(sessionId, iauId, sessionToken, identity) {
    // Find the session
    const session = await prisma.session.findUnique({
      where: { id: sessionId }
    });

    if (!session) {
      return {
        valid: false,
        error: {
          code: 'SESSION_NOT_FOUND',
          message: 'Session not found',
          session_id: sessionId
        }
      };
    }

    // Check IAU combination match
    if (session.iauId !== iauId) {
      return {
        valid: false,
        error: {
          code: 'SESSION_IAU_MISMATCH',
          message: 'Session does not belong to specified IAU combination',
          session_id: sessionId,
          session_iau_id: session.iauId,
          provided_iau_id: iauId
        }
      };
    }

    // Validate session security token (if provided)
    if (sessionToken && identity) {
      const securityValidation = sessionTokenService.validateSessionSecurity({
        providedToken: sessionToken,
        sessionId,
        identity,
        storedSession: session
      });

      if (!securityValidation.valid) {
        if (process.env.NODE_ENV === 'development') {
          console.warn(`🔒 Security validation failed for session ${sessionId}: ${securityValidation.reason}`);
        }
        return {
          valid: false,
          error: {
            code: securityValidation.reason,
            message: securityValidation.message,
            session_id: sessionId,
            security_failure: true
          }
        };
      }
    } else {
      // For backward compatibility, warn about missing security data
      if (process.env.NODE_ENV === 'development') {
        console.warn(`⚠️  Session ${sessionId} accessed without security token - consider upgrading client`);
      }
    }

    // Check if session is still valid
    if (!this.isSessionValid(session)) {
      // Session has expired - close it with timeout reason
      await this.closeSessionWithTimeout(sessionId, session);
      
      return {
        valid: false,
        error: {
          code: 'SESSION_EXPIRED',
          message: 'Session has expired due to timeout',
          session_id: sessionId,
          expired_at: session.sessionEnd,
          last_activity: session.lastActivity,
          suggested_action: 'Create a new session to continue logging telemetry'
        }
      };
    }

    // Session is valid - extend it (heartbeat)
    const extendedSession = await this.extendSession(sessionId);

    return {
      valid: true,
      session: extendedSession
    };
  }

  /**
   * Close an expired session with timeout reason
   * @param {string} sessionId - UUID of session to close
   * @param {Object} session - Session object
   */
  async closeSessionWithTimeout(sessionId, session) {
    await prisma.session.update({
      where: { id: sessionId },
      data: {
        endReason: 'ACTIVITY_TIMEOUT'
      }
    });

    if (process.env.NODE_ENV === 'development') {
      console.log(`⏱️ Session ${sessionId} closed due to timeout (last activity: ${session.lastActivity})`);
    }
  }

  /**
   * Create a new session for IAU combination with security tokens
   * @param {string} iauId - IAU combination UUID
   * @param {string} identity - Device hardware signature for token binding
   * @param {string} appVersion - Optional app version
   * @returns {Object} - Created session with security token
   */
  async createSession(iauId, identity, appVersion = null) {
    const now = new Date();
    const sessionEnd = new Date(now.getTime() + (60 * 60 * 1000)); // +1 hour

    // First create session to get the ID
    const session = await prisma.session.create({
      data: {
        iauId,
        sessionStart: now,
        sessionEnd,
        lastActivity: now,
        appVersion,
        endReason: null,
        // Temporary values - will be updated with real tokens
        sessionToken: 'temp',
        tokenSalt: 'temp',
        identityHash: 'temp'
      }
    });

    // Generate security tokens using the session ID
    const securityData = sessionTokenService.generateSessionSecurity(session.id, identity);

    // Update session with real security data
    const updatedSession = await prisma.session.update({
      where: { id: session.id },
      data: {
        sessionToken: securityData.sessionToken,
        tokenSalt: securityData.salt,
        identityHash: securityData.identityHash
      }
    });

    if (process.env.NODE_ENV === 'development') {
      console.log(`🚀 New session created: ${session.id} (expires: ${sessionEnd.toISOString()}, token: ${securityData.sessionToken.substring(0, 8)}...)`);
    }
    
    // Return session with token for client
    return {
      ...updatedSession,
      session_token: securityData.sessionToken // Include token in response for client
    };
  }

  /**
   * Handle session expiry with automatic new session creation
   * Used when a client tries to use an expired session
   * @param {string} expiredSessionId - UUID of expired session
   * @param {string} iauId - IAU combination UUID
   * @param {string} identity - Device hardware signature
   * @param {string} appVersion - Optional app version
   * @returns {Object} - { new_session: Object, old_session_id: string }
   */
  async handleExpiredSessionWithReplacement(expiredSessionId, iauId, identity, appVersion = null) {
    // Ensure old session is marked as replaced
    await prisma.session.update({
      where: { id: expiredSessionId },
      data: {
        endReason: 'SESSION_REPLACED'
      }
    });

    // Create new session with security tokens
    const newSession = await this.createSession(iauId, identity, appVersion);

    if (process.env.NODE_ENV === 'development') {
      console.log(`🔄 Session ${expiredSessionId} replaced with ${newSession.id}`);
    }

    return {
      new_session: newSession,
      old_session_id: expiredSessionId
    };
  }

  /**
   * Explicitly close a session (called by /sessions/end endpoint)
   * @param {string} sessionId - UUID of session to close
   * @returns {Object} - { session: Object, duration_ms: number }
   */
  async closeSessionExplicitly(sessionId) {
    const session = await prisma.session.findUnique({
      where: { id: sessionId }
    });

    if (!session) {
      throw new Error('Session not found');
    }

    const now = new Date();
    const updatedSession = await prisma.session.update({
      where: { id: sessionId },
      data: {
        sessionEnd: now,
        endReason: 'EXPLICIT_CLOSE'
      }
    });

    const durationMs = now.getTime() - session.sessionStart.getTime();

    if (process.env.NODE_ENV === 'development') {
      console.log(`🛑 Session ${sessionId} explicitly closed (duration: ${durationMs}ms)`);
    }

    return {
      session: updatedSession,
      duration_ms: durationMs
    };
  }

  /**
   * Get session statistics and health metrics
   * @returns {Object} - Session health metrics
   */
  async getSessionHealthMetrics() {
    const now = new Date();
    const oneHourAgo = new Date(now.getTime() - (60 * 60 * 1000));
    const oneDayAgo = new Date(now.getTime() - (24 * 60 * 60 * 1000));

    const [
      activeSessions,
      expiredLast24h,
      totalSessions,
      avgSessionDuration
    ] = await Promise.all([
      // Active sessions (sessionEnd in future)
      prisma.session.count({
        where: {
          sessionEnd: { gte: now }
        }
      }),

      // Sessions that expired in last 24 hours
      prisma.session.count({
        where: {
          sessionEnd: { gte: oneDayAgo, lt: now },
          endReason: { in: ['ACTIVITY_TIMEOUT', 'SESSION_REPLACED'] }
        }
      }),

      // Total sessions
      prisma.session.count(),

      // Average session duration for sessions ended in last 24 hours
      prisma.session.aggregate({
        where: {
          sessionEnd: { gte: oneDayAgo, lt: now },
          endReason: { not: null }
        },
        _avg: {
          sessionStart: true // We'll calculate duration separately
        }
      })
    ]);

    return {
      active_sessions: activeSessions,
      expired_last_24h: expiredLast24h,
      total_sessions: totalSessions,
      timeout_rate: totalSessions > 0 ? (expiredLast24h / totalSessions * 100) : 0
    };
  }
}

module.exports = new SessionService();