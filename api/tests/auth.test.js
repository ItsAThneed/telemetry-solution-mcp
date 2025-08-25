/**
 * Authentication Middleware Tests
 * 
 * Tests the API key authentication system and security features.
 */

const request = require('supertest');
const app = require('../src/server');

describe('Authentication Middleware', () => {
  
  describe('Health Check (No Auth Required)', () => {
    it('should return health status without authentication', async () => {
      const response = await request(app)
        .get('/health')
        .expect(200);
      
      expect(response.body.success).toBe(true);
      expect(response.body.data.status).toBe('healthy');
    });
  });
  
  describe('API Key Validation', () => {
    it('should reject requests without Authorization header', async () => {
      const response = await request(app)
        .post('/api/v1/sessions/start')
        .send({
          identity: 'test-hardware-signature',
          app_name: 'TestApp',
          app_version: '1.0.0'
        })
        .expect(401);
      
      expect(response.body.success).toBe(false);
      expect(response.body.error).toBe('Authorization header required');
      expect(response.body.code).toBe('AUTH_MISSING_HEADER');
    });
    
    it('should reject requests with invalid authorization format', async () => {
      const response = await request(app)
        .post('/api/v1/sessions/start')
        .set('Authorization', 'InvalidFormat api-key')
        .send({
          identity: 'test-hardware-signature',
          app_name: 'TestApp',
          app_version: '1.0.0'
        })
        .expect(401);
      
      expect(response.body.success).toBe(false);
      expect(response.body.error).toBe('Invalid authorization format. Use: Bearer <api-key>');
      expect(response.body.code).toBe('AUTH_INVALID_FORMAT');
    });
    
    it('should reject requests with invalid API key', async () => {
      const response = await request(app)
        .post('/api/v1/sessions/start')
        .set('Authorization', 'Bearer invalid-api-key')
        .send({
          identity: 'test-hardware-signature',
          app_name: 'TestApp',
          app_version: '1.0.0'
        })
        .expect(401);
      
      expect(response.body.success).toBe(false);
      expect(response.body.error).toBe('Invalid API key');
      expect(response.body.code).toBe('AUTH_INVALID_KEY');
    });
    
    it('should accept requests with valid API key', async () => {
      // This test requires a valid API key to be set in environment
      if (!process.env.API_KEY) {
        console.log('⚠️  Skipping valid API key test - API_KEY not set');
        return;
      }
      
      const response = await request(app)
        .post('/api/v1/sessions/start')
        .set('Authorization', `Bearer ${process.env.API_KEY}`)
        .send({
          identity: 'test-hardware-signature-12345',
          app_name: 'TestApp',
          app_version: '1.0.0'
        });
      
      // Should not be 401 (could be 400 for validation issues, but auth should pass)
      expect(response.status).not.toBe(401);
    });
  });
  
  describe('Rate Limiting', () => {
    it('should include rate limit headers', async () => {
      if (!process.env.API_KEY) {
        console.log('⚠️  Skipping rate limit test - API_KEY not set');
        return;
      }
      
      const response = await request(app)
        .get('/api/v1/analytics/overview')
        .set('Authorization', `Bearer ${process.env.API_KEY}`);
      
      // Check for rate limit headers
      expect(response.headers).toHaveProperty('x-ratelimit-limit');
      expect(response.headers).toHaveProperty('x-ratelimit-remaining');
    });
  });
  
  describe('CORS Headers', () => {
    it('should include CORS headers', async () => {
      const response = await request(app)
        .options('/api/v1/sessions/start')
        .expect(204);
      
      expect(response.headers).toHaveProperty('access-control-allow-origin');
      expect(response.headers).toHaveProperty('access-control-allow-methods');
    });
  });
  
  describe('Security Headers', () => {
    it('should include security headers', async () => {
      const response = await request(app)
        .get('/health');
      
      expect(response.headers).toHaveProperty('x-content-type-options');
      expect(response.headers).toHaveProperty('x-frame-options');
      expect(response.headers).toHaveProperty('x-xss-protection');
    });
  });
  
  describe('404 Handling', () => {
    it('should return 404 for undefined routes', async () => {
      const response = await request(app)
        .get('/api/v1/nonexistent-endpoint')
        .set('Authorization', `Bearer ${process.env.API_KEY || 'test-key'}`)
        .expect(404);
      
      expect(response.body.success).toBe(false);
      expect(response.body.error).toBe('Endpoint not found');
    });
  });
});

describe('Authentication Utility Functions', () => {
  const { isValidApiKey, hashApiKey } = require('../src/middleware/auth');
  
  describe('isValidApiKey', () => {
    it('should return false for null or undefined', () => {
      expect(isValidApiKey(null)).toBe(false);
      expect(isValidApiKey(undefined)).toBe(false);
    });
    
    it('should return false for non-string values', () => {
      expect(isValidApiKey(123)).toBe(false);
      expect(isValidApiKey({})).toBe(false);
    });
    
    it('should return false when no API keys are configured', () => {
      const originalApiKey = process.env.API_KEY;
      const originalApiKeys = process.env.API_KEYS;
      
      delete process.env.API_KEY;
      delete process.env.API_KEYS;
      
      expect(isValidApiKey('any-key')).toBe(false);
      
      // Restore
      if (originalApiKey) process.env.API_KEY = originalApiKey;
      if (originalApiKeys) process.env.API_KEYS = originalApiKeys;
    });
  });
  
  describe('hashApiKey', () => {
    it('should return consistent hash for same input', () => {
      const key = 'test-api-key';
      const hash1 = hashApiKey(key);
      const hash2 = hashApiKey(key);
      
      expect(hash1).toBe(hash2);
      expect(hash1).toHaveLength(64); // SHA256 hex length
    });
    
    it('should return different hashes for different inputs', () => {
      const hash1 = hashApiKey('key1');
      const hash2 = hashApiKey('key2');
      
      expect(hash1).not.toBe(hash2);
    });
  });
});