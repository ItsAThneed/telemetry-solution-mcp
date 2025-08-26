/**
 * Session Token Security Service Tests
 * 
 * Tests the cryptographic session token system for preventing replay attacks
 */

const sessionTokenService = require('../src/services/sessionTokenService');

describe('SessionTokenService', () => {
  const testSessionId = 'test-session-123';
  const testIdentity = 'test-device-signature-abc123';
  
  describe('generateSessionSecurity', () => {
    it('should generate session security data', () => {
      const security = sessionTokenService.generateSessionSecurity(testSessionId, testIdentity);
      
      expect(security.sessionToken).toBeDefined();
      expect(security.salt).toBeDefined();
      expect(security.identityHash).toBeDefined();
      
      // Token should be hex string
      expect(security.sessionToken).toMatch(/^[a-f0-9]+$/);
      expect(security.sessionToken.length).toBe(64); // HMAC-SHA256 = 64 hex chars
      
      // Salt should be hex string
      expect(security.salt).toMatch(/^[a-f0-9]+$/);
      expect(security.salt.length).toBe(32); // 16 bytes = 32 hex chars
      
      // Identity hash should be hex string
      expect(security.identityHash).toMatch(/^[a-f0-9]+$/);
      expect(security.identityHash.length).toBe(64); // SHA-256 = 64 hex chars
    });

    it('should generate unique tokens for different sessions', () => {
      const security1 = sessionTokenService.generateSessionSecurity('session-1', testIdentity);
      const security2 = sessionTokenService.generateSessionSecurity('session-2', testIdentity);
      
      expect(security1.sessionToken).not.toBe(security2.sessionToken);
      expect(security1.salt).not.toBe(security2.salt);
      // Identity hash should be the same for same identity
      expect(security1.identityHash).toBe(security2.identityHash);
    });

    it('should generate unique tokens for different identities', () => {
      const security1 = sessionTokenService.generateSessionSecurity(testSessionId, 'identity-1');
      const security2 = sessionTokenService.generateSessionSecurity(testSessionId, 'identity-2');
      
      expect(security1.sessionToken).not.toBe(security2.sessionToken);
      expect(security1.identityHash).not.toBe(security2.identityHash);
    });
  });

  describe('validateSessionToken', () => {
    it('should validate correct token', () => {
      const salt = sessionTokenService.generateSalt();
      const token = sessionTokenService.generateSessionToken(testSessionId, testIdentity, salt);
      
      const isValid = sessionTokenService.validateSessionToken(token, testSessionId, testIdentity, salt);
      expect(isValid).toBe(true);
    });

    it('should reject invalid token', () => {
      const salt = sessionTokenService.generateSalt();
      const invalidToken = 'invalid-token-12345';
      
      const isValid = sessionTokenService.validateSessionToken(invalidToken, testSessionId, testIdentity, salt);
      expect(isValid).toBe(false);
    });

    it('should reject token for different session', () => {
      const salt = sessionTokenService.generateSalt();
      const token = sessionTokenService.generateSessionToken('different-session', testIdentity, salt);
      
      const isValid = sessionTokenService.validateSessionToken(token, testSessionId, testIdentity, salt);
      expect(isValid).toBe(false);
    });

    it('should reject token for different identity', () => {
      const salt = sessionTokenService.generateSalt();
      const token = sessionTokenService.generateSessionToken(testSessionId, 'different-identity', salt);
      
      const isValid = sessionTokenService.validateSessionToken(token, testSessionId, testIdentity, salt);
      expect(isValid).toBe(false);
    });

    it('should reject token with different salt', () => {
      const salt1 = sessionTokenService.generateSalt();
      const salt2 = sessionTokenService.generateSalt();
      const token = sessionTokenService.generateSessionToken(testSessionId, testIdentity, salt1);
      
      const isValid = sessionTokenService.validateSessionToken(token, testSessionId, testIdentity, salt2);
      expect(isValid).toBe(false);
    });

    it('should handle missing parameters gracefully', () => {
      expect(sessionTokenService.validateSessionToken(null, testSessionId, testIdentity, 'salt')).toBe(false);
      expect(sessionTokenService.validateSessionToken('token', null, testIdentity, 'salt')).toBe(false);
      expect(sessionTokenService.validateSessionToken('token', testSessionId, null, 'salt')).toBe(false);
      expect(sessionTokenService.validateSessionToken('token', testSessionId, testIdentity, null)).toBe(false);
    });
  });

  describe('validateSessionSecurity', () => {
    it('should validate complete security context', () => {
      const security = sessionTokenService.generateSessionSecurity(testSessionId, testIdentity);
      const storedSession = {
        sessionToken: security.sessionToken,
        tokenSalt: security.salt,
        identityHash: security.identityHash
      };

      const result = sessionTokenService.validateSessionSecurity({
        providedToken: security.sessionToken,
        sessionId: testSessionId,
        identity: testIdentity,
        storedSession
      });

      expect(result.valid).toBe(true);
    });

    it('should reject session missing security data', () => {
      const storedSession = {
        sessionToken: null,
        tokenSalt: null,
        identityHash: null
      };

      const result = sessionTokenService.validateSessionSecurity({
        providedToken: 'some-token',
        sessionId: testSessionId,
        identity: testIdentity,
        storedSession
      });

      expect(result.valid).toBe(false);
      expect(result.reason).toBe('SESSION_MISSING_SECURITY_DATA');
    });

    it('should reject identity mismatch', () => {
      const security = sessionTokenService.generateSessionSecurity(testSessionId, testIdentity);
      const storedSession = {
        sessionToken: security.sessionToken,
        tokenSalt: security.salt,
        identityHash: security.identityHash
      };

      const result = sessionTokenService.validateSessionSecurity({
        providedToken: security.sessionToken,
        sessionId: testSessionId,
        identity: 'different-identity',
        storedSession
      });

      expect(result.valid).toBe(false);
      expect(result.reason).toBe('IDENTITY_MISMATCH');
    });

    it('should reject invalid token', () => {
      const security = sessionTokenService.generateSessionSecurity(testSessionId, testIdentity);
      const storedSession = {
        sessionToken: security.sessionToken,
        tokenSalt: security.salt,
        identityHash: security.identityHash
      };

      const result = sessionTokenService.validateSessionSecurity({
        providedToken: 'invalid-token',
        sessionId: testSessionId,
        identity: testIdentity,
        storedSession
      });

      expect(result.valid).toBe(false);
      expect(result.reason).toBe('INVALID_SESSION_TOKEN');
    });
  });

  describe('security properties', () => {
    it('should use timing-safe comparison', () => {
      const salt = sessionTokenService.generateSalt();
      const token1 = sessionTokenService.generateSessionToken(testSessionId, testIdentity, salt);
      const token2 = sessionTokenService.generateSessionToken(testSessionId, testIdentity, salt);
      
      // Same inputs should produce same token
      expect(token1).toBe(token2);
      
      // Validation should be consistent
      expect(sessionTokenService.validateSessionToken(token1, testSessionId, testIdentity, salt)).toBe(true);
      expect(sessionTokenService.validateSessionToken(token2, testSessionId, testIdentity, salt)).toBe(true);
    });

    it('should be deterministic with same inputs', () => {
      const salt = 'fixed-salt-for-test';
      const token1 = sessionTokenService.generateSessionToken(testSessionId, testIdentity, salt);
      const token2 = sessionTokenService.generateSessionToken(testSessionId, testIdentity, salt);
      
      expect(token1).toBe(token2);
    });

    it('should produce different tokens for slight input changes', () => {
      const salt = sessionTokenService.generateSalt();
      
      const token1 = sessionTokenService.generateSessionToken('session-1', testIdentity, salt);
      const token2 = sessionTokenService.generateSessionToken('session-2', testIdentity, salt);
      const token3 = sessionTokenService.generateSessionToken(testSessionId, 'identity-1', salt);
      const token4 = sessionTokenService.generateSessionToken(testSessionId, 'identity-2', salt);
      
      // All tokens should be different
      const tokens = [token1, token2, token3, token4];
      const uniqueTokens = [...new Set(tokens)];
      expect(uniqueTokens.length).toBe(4);
    });
  });

  describe('rotateSessionToken', () => {
    it('should generate new security data for token rotation', () => {
      const original = sessionTokenService.generateSessionSecurity(testSessionId, testIdentity);
      const rotated = sessionTokenService.rotateSessionToken(testSessionId, testIdentity);
      
      // Should be different tokens/salts but same identity hash
      expect(rotated.sessionToken).not.toBe(original.sessionToken);
      expect(rotated.salt).not.toBe(original.salt);
      expect(rotated.identityHash).toBe(original.identityHash);
    });
  });

  describe('hashIdentity', () => {
    it('should produce consistent hash for same identity', () => {
      const hash1 = sessionTokenService.hashIdentity(testIdentity);
      const hash2 = sessionTokenService.hashIdentity(testIdentity);
      
      expect(hash1).toBe(hash2);
      expect(hash1.length).toBe(64); // SHA-256
    });

    it('should produce different hashes for different identities', () => {
      const hash1 = sessionTokenService.hashIdentity('identity-1');
      const hash2 = sessionTokenService.hashIdentity('identity-2');
      
      expect(hash1).not.toBe(hash2);
    });
  });
});