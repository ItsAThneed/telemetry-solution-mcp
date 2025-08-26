/**
 * Session Token Security Service
 * 
 * Implements cryptographic session tokens to prevent replay attacks.
 * Binds sessions to device identities using HMAC with rotating salts.
 */

const crypto = require('crypto');

class SessionTokenService {
  constructor() {
    // Use environment variable or generate a secure key
    this.SECRET_KEY = process.env.SESSION_TOKEN_SECRET || this.generateSecureKey();
    
    if (!process.env.SESSION_TOKEN_SECRET) {
      console.warn('⚠️  SESSION_TOKEN_SECRET not set! Using generated key. Set this in production.');
    }
  }

  /**
   * Generate a cryptographically secure secret key
   * @returns {string} - 64-byte hex key
   */
  generateSecureKey() {
    return crypto.randomBytes(64).toString('hex');
  }

  /**
   * Generate a random salt for token generation
   * @returns {string} - 16-byte hex salt
   */
  generateSalt() {
    return crypto.randomBytes(16).toString('hex');
  }

  /**
   * Hash device identity for storage (one-way hash)
   * @param {string} identity - Device hardware signature
   * @returns {string} - SHA-256 hash
   */
  hashIdentity(identity) {
    return crypto.createHash('sha256')
      .update(identity)
      .digest('hex');
  }

  /**
   * Generate session token bound to device identity
   * @param {string} sessionId - Session UUID
   * @param {string} identity - Device hardware signature
   * @param {string} salt - Random salt for this session
   * @returns {string} - HMAC-SHA256 token (hex)
   */
  generateSessionToken(sessionId, identity, salt) {
    const message = `${sessionId}:${identity}:${salt}`;
    
    return crypto.createHmac('sha256', this.SECRET_KEY)
      .update(message)
      .digest('hex');
  }

  /**
   * Validate session token against expected values
   * @param {string} providedToken - Token from client request
   * @param {string} sessionId - Session UUID
   * @param {string} identity - Device hardware signature from request
   * @param {string} storedSalt - Salt stored with session
   * @returns {boolean} - True if token is valid
   */
  validateSessionToken(providedToken, sessionId, identity, storedSalt) {
    if (!providedToken || !sessionId || !identity || !storedSalt) {
      return false;
    }

    const expectedToken = this.generateSessionToken(sessionId, identity, storedSalt);
    
    // Use timing-safe comparison to prevent timing attacks
    try {
      const providedBuffer = Buffer.from(providedToken, 'hex');
      const expectedBuffer = Buffer.from(expectedToken, 'hex');
      
      if (providedBuffer.length !== expectedBuffer.length) {
        return false;
      }
      
      return crypto.timingSafeEqual(providedBuffer, expectedBuffer);
    } catch (error) {
      console.error('Session token validation error:', error);
      return false;
    }
  }

  /**
   * Generate complete session security data for new session
   * @param {string} sessionId - Session UUID
   * @param {string} identity - Device hardware signature
   * @returns {Object} - { sessionToken, salt, identityHash }
   */
  generateSessionSecurity(sessionId, identity) {
    const salt = this.generateSalt();
    const sessionToken = this.generateSessionToken(sessionId, identity, salt);
    const identityHash = this.hashIdentity(identity);

    return {
      sessionToken,
      salt,
      identityHash
    };
  }

  /**
   * Validate complete session security context
   * @param {Object} params - Validation parameters
   * @param {string} params.providedToken - Token from request
   * @param {string} params.sessionId - Session UUID
   * @param {string} params.identity - Device identity from request
   * @param {Object} params.storedSession - Session from database
   * @returns {Object} - { valid: boolean, reason?: string }
   */
  validateSessionSecurity({
    providedToken,
    sessionId,
    identity,
    storedSession
  }) {
    // Check if session has security data (backward compatibility)
    if (!storedSession.sessionToken || !storedSession.tokenSalt) {
      return {
        valid: false,
        reason: 'SESSION_MISSING_SECURITY_DATA',
        message: 'Session created before security tokens were implemented'
      };
    }

    // Validate identity hash matches
    const currentIdentityHash = this.hashIdentity(identity);
    if (currentIdentityHash !== storedSession.identityHash) {
      return {
        valid: false,
        reason: 'IDENTITY_MISMATCH',
        message: 'Request identity does not match session identity'
      };
    }

    // Validate session token
    const tokenValid = this.validateSessionToken(
      providedToken,
      sessionId,
      identity,
      storedSession.tokenSalt
    );

    if (!tokenValid) {
      return {
        valid: false,
        reason: 'INVALID_SESSION_TOKEN',
        message: 'Session token validation failed'
      };
    }

    return {
      valid: true
    };
  }

  /**
   * Generate token rotation data (for extending session security)
   * @param {string} sessionId - Session UUID
   * @param {string} identity - Device hardware signature
   * @returns {Object} - New security data
   */
  rotateSessionToken(sessionId, identity) {
    return this.generateSessionSecurity(sessionId, identity);
  }
}

module.exports = new SessionTokenService();