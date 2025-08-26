import { describe, it, expect, beforeEach, jest } from '@jest/globals';
import { AuthService } from '../src/services/authService.js';

describe('AuthService', () => {
  let authService;

  beforeEach(() => {
    // Setup test environment variables
    process.env.MCP_API_KEYS = 'test-key-1234567890abcdef1234567890abcdef,another-test-key-1234567890abcdef';
    process.env.MCP_ADMIN_API_KEYS = 'admin-key-1234567890abcdef1234567890abcdef';
    process.env.MCP_RATE_LIMIT_PER_HOUR = '100';
    
    authService = new AuthService();
    
    // Clear rate limiting state
    authService.rateLimitMap.clear();
  });

  describe('extractBearerToken', () => {
    it('should extract token from authorization header', () => {
      const request = {
        meta: {
          authorization: 'Bearer test-token-1234567890abcdef1234567890abcdef'
        }
      };

      const token = authService.extractBearerToken(request);
      expect(token).toBe('test-token-1234567890abcdef1234567890abcdef');
    });

    it('should return null if no authorization header', () => {
      const request = { meta: {} };
      const token = authService.extractBearerToken(request);
      expect(token).toBeNull();
    });

    it('should return null for non-Bearer token', () => {
      const request = {
        meta: {
          authorization: 'Basic dGVzdA=='
        }
      };

      const token = authService.extractBearerToken(request);
      expect(token).toBeNull();
    });

    it('should extract token from params as fallback', () => {
      const request = {
        params: {
          token: 'fallback-token-1234567890abcdef1234567890abcdef'
        }
      };

      const token = authService.extractBearerToken(request);
      expect(token).toBe('fallback-token-1234567890abcdef1234567890abcdef');
    });
  });

  describe('validateApiKeyFormat', () => {
    it('should validate valid API key format', () => {
      expect(() => {
        authService.validateApiKeyFormat('test-key-1234567890abcdef1234567890abcdef');
      }).not.toThrow();
    });

    it('should reject null or undefined keys', () => {
      expect(() => {
        authService.validateApiKeyFormat(null);
      }).toThrow('Invalid API key format');

      expect(() => {
        authService.validateApiKeyFormat(undefined);
      }).toThrow('Invalid API key format');
    });

    it('should reject keys that are too short', () => {
      expect(() => {
        authService.validateApiKeyFormat('short');
      }).toThrow('API key too short');
    });

    it('should reject keys with invalid characters', () => {
      expect(() => {
        authService.validateApiKeyFormat('invalid-key-with-special-chars!@#$%^&*()');
      }).toThrow('API key contains invalid characters');
    });

    it('should accept keys with hyphens and underscores', () => {
      expect(() => {
        authService.validateApiKeyFormat('valid-key_with-hyphens_1234567890abcdef');
      }).not.toThrow();
    });
  });

  describe('validateApiKey', () => {
    it('should validate valid API key', async () => {
      const result = await authService.validateApiKey('test-key-1234567890abcdef1234567890abcdef');
      
      expect(result.isValid).toBe(true);
      expect(result.isAdmin).toBe(false);
      expect(result.keyId).toBeDefined();
      expect(Array.isArray(result.permissions)).toBe(true);
    });

    it('should validate admin API key', async () => {
      const result = await authService.validateApiKey('admin-key-1234567890abcdef1234567890abcdef');
      
      expect(result.isValid).toBe(true);
      expect(result.isAdmin).toBe(true);
      expect(result.permissions).toContain('admin_analytics');
    });

    it('should reject invalid API key', async () => {
      await expect(
        authService.validateApiKey('invalid-key-1234567890abcdef1234567890abcdef')
      ).rejects.toThrow('Invalid API key');
    });
  });

  describe('checkRateLimit', () => {
    it('should allow requests within rate limit', async () => {
      const apiKey = 'test-key-1234567890abcdef1234567890abcdef';
      
      // Should not throw for first request
      await expect(authService.checkRateLimit(apiKey)).resolves.toBeUndefined();
    });

    it('should track multiple requests', async () => {
      const apiKey = 'test-key-1234567890abcdef1234567890abcdef';
      
      // Make several requests
      for (let i = 0; i < 5; i++) {
        await authService.checkRateLimit(apiKey);
      }
      
      const keyHash = authService.hashApiKey(apiKey);
      const requests = authService.rateLimitMap.get(keyHash);
      expect(requests).toHaveLength(5);
    });

    it('should reject requests exceeding rate limit', async () => {
      const apiKey = 'test-key-1234567890abcdef1234567890abcdef';
      
      // Set a very low rate limit for testing
      authService.maxRequestsPerHour = 2;
      
      // First two requests should succeed
      await authService.checkRateLimit(apiKey);
      await authService.checkRateLimit(apiKey);
      
      // Third request should fail
      await expect(authService.checkRateLimit(apiKey))
        .rejects.toThrow('Rate limit exceeded');
    });
  });

  describe('constantTimeEquals', () => {
    it('should return true for equal strings', () => {
      const result = authService.constantTimeEquals('hello', 'hello');
      expect(result).toBe(true);
    });

    it('should return false for different strings', () => {
      const result = authService.constantTimeEquals('hello', 'world');
      expect(result).toBe(false);
    });

    it('should return false for strings of different lengths', () => {
      const result = authService.constantTimeEquals('hello', 'helloworld');
      expect(result).toBe(false);
    });

    it('should handle empty strings', () => {
      expect(authService.constantTimeEquals('', '')).toBe(true);
      expect(authService.constantTimeEquals('hello', '')).toBe(false);
    });
  });

  describe('hashApiKey', () => {
    it('should generate consistent hash for same key', () => {
      const key = 'test-key-1234567890abcdef1234567890abcdef';
      const hash1 = authService.hashApiKey(key);
      const hash2 = authService.hashApiKey(key);
      
      expect(hash1).toBe(hash2);
      expect(hash1).toMatch(/^key_[0-9a-f]+$/);
    });

    it('should generate different hashes for different keys', () => {
      const key1 = 'test-key-1-1234567890abcdef1234567890abcdef';
      const key2 = 'test-key-2-1234567890abcdef1234567890abcdef';
      
      const hash1 = authService.hashApiKey(key1);
      const hash2 = authService.hashApiKey(key2);
      
      expect(hash1).not.toBe(hash2);
    });
  });

  describe('getKeyPermissions', () => {
    it('should return base permissions for regular keys', () => {
      const permissions = authService.getKeyPermissions(false);
      
      expect(permissions).toContain('query_app_analytics');
      expect(permissions).toContain('query_user_behavior');
      expect(permissions).toContain('generate_session_flow');
      expect(permissions).toContain('analyze_error_patterns');
      expect(permissions).not.toContain('admin_analytics');
    });

    it('should return extended permissions for admin keys', () => {
      const permissions = authService.getKeyPermissions(true);
      
      expect(permissions).toContain('query_app_analytics');
      expect(permissions).toContain('admin_analytics');
      expect(permissions).toContain('system_health');
      expect(permissions).toContain('database_stats');
    });
  });

  describe('authenticate', () => {
    it('should successfully authenticate valid request', async () => {
      const request = {
        meta: {
          authorization: 'Bearer test-key-1234567890abcdef1234567890abcdef'
        }
      };

      const result = await authService.authenticate(request);
      
      expect(result.isValid).toBe(true);
      expect(result.isAdmin).toBe(false);
    });

    it('should reject request without token', async () => {
      const request = { meta: {} };
      
      await expect(authService.authenticate(request))
        .rejects.toThrow('Authentication required');
    });

    it('should reject request with invalid token', async () => {
      const request = {
        meta: {
          authorization: 'Bearer invalid-key-1234567890abcdef1234567890abcdef'
        }
      };
      
      await expect(authService.authenticate(request))
        .rejects.toThrow('Invalid API key');
    });

    it('should reject request with malformed token', async () => {
      const request = {
        meta: {
          authorization: 'Bearer short'
        }
      };
      
      await expect(authService.authenticate(request))
        .rejects.toThrow('API key too short');
    });
  });

  describe('getRateLimitStats', () => {
    it('should return empty stats initially', () => {
      const stats = authService.getRateLimitStats();
      
      expect(stats.totalActiveKeys).toBe(0);
      expect(stats.maxRequestsPerHour).toBe(100);
      expect(Object.keys(stats.keyStats)).toHaveLength(0);
    });

    it('should return stats after requests', async () => {
      const apiKey = 'test-key-1234567890abcdef1234567890abcdef';
      
      // Make some requests
      await authService.checkRateLimit(apiKey);
      await authService.checkRateLimit(apiKey);
      
      const stats = authService.getRateLimitStats();
      
      expect(stats.totalActiveKeys).toBe(1);
      expect(Object.keys(stats.keyStats)).toHaveLength(1);
      
      const keyHash = authService.hashApiKey(apiKey);
      expect(stats.keyStats[keyHash].requestsInLastHour).toBe(2);
      expect(stats.keyStats[keyHash].remainingRequests).toBe(98);
    });
  });
});