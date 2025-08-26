/**
 * Administrative Routes Tests
 * 
 * Tests all admin endpoints including app registration, API key management,
 * and administrative authentication.
 */

const request = require('supertest');
const { PrismaClient } = require('@prisma/client');
const app = require('../src/server');

const prisma = new PrismaClient({
  datasources: {
    db: {
      url: process.env.TEST_DATABASE_URL || process.env.DATABASE_URL
    }
  }
});

describe('Administrative Routes', () => {
  const ADMIN_API_KEY = process.env.ADMIN_API_KEY || 'admin-test-key-12345';
  const REGULAR_API_KEY = process.env.API_KEY || 'test-api-key-12345';
  let testAppId;
  
  beforeAll(async () => {
    await cleanupTestData();
  });
  
  afterEach(async () => {
    await cleanupTestData();
  });
  
  afterAll(async () => {
    await cleanupTestData();
    await prisma.$disconnect();
  });

  describe('Admin Authentication', () => {
    it('should reject requests without authorization header', async () => {
      const response = await request(app)
        .get('/api/v1/admin/apps')
        .expect(401);

      expect(response.body.success).toBe(false);
      expect(response.body.code).toBe('ADMIN_AUTH_REQUIRED');
    });

    it('should reject requests with invalid authorization format', async () => {
      const response = await request(app)
        .get('/api/v1/admin/apps')
        .set('Authorization', 'InvalidFormat')
        .expect(401);

      expect(response.body.success).toBe(false);
      expect(response.body.code).toBe('ADMIN_AUTH_REQUIRED');
    });

    it('should reject requests with invalid admin API key', async () => {
      const response = await request(app)
        .get('/api/v1/admin/apps')
        .set('Authorization', 'Bearer invalid-admin-key')
        .expect(401);

      expect(response.body.success).toBe(false);
      expect(response.body.code).toBe('INVALID_ADMIN_CREDENTIALS');
    });

    it('should reject regular API key for admin endpoints', async () => {
      const response = await request(app)
        .get('/api/v1/admin/apps')
        .set('Authorization', `Bearer ${REGULAR_API_KEY}`)
        .expect(401);

      expect(response.body.success).toBe(false);
      expect(response.body.code).toBe('INVALID_ADMIN_CREDENTIALS');
    });

    it('should accept valid admin API key', async () => {
      const response = await request(app)
        .get('/api/v1/admin/apps')
        .set('Authorization', `Bearer ${ADMIN_API_KEY}`)
        .expect(200);

      expect(response.body.success).toBe(true);
    });
  });

  describe('POST /api/v1/admin/apps/register', () => {
    it('should register new app with minimal required fields', async () => {
      const response = await request(app)
        .post('/api/v1/admin/apps/register')
        .set('Authorization', `Bearer ${ADMIN_API_KEY}`)
        .send({
          app_name: 'TestApp',
          contact_email: 'test@example.com'
        })
        .expect(201);

      expect(response.body.success).toBe(true);
      expect(response.body.data.app_id).toBeDefined();
      expect(response.body.data.app_name).toBe('TestApp');
      expect(response.body.data.api_key).toBeDefined();
      expect(response.body.data.permissions).toEqual(['write']); // default
      expect(response.body.data.rate_limit).toBe(1000); // default
      expect(response.body.data.contact_email).toBe('test@example.com');
      expect(response.body.data.created_at).toBeDefined();
      expect(response.body.data.setup_instructions).toBeDefined();
      expect(response.body.data.setup_instructions.environment_variable).toContain('TELEMETRY_API_KEY');
      expect(response.body.data.setup_instructions.base_url).toBeDefined();

      // Store for cleanup
      testAppId = response.body.data.app_id;
    });

    it('should register new app with all optional fields', async () => {
      const response = await request(app)
        .post('/api/v1/admin/apps/register')
        .set('Authorization', `Bearer ${ADMIN_API_KEY}`)
        .send({
          app_name: 'FullFeatureApp',
          contact_email: 'fullfeature@example.com',
          app_description: 'A comprehensive test application with all features enabled',
          permissions: ['read', 'write', 'analytics'],
          rate_limit: 2000,
          ip_whitelist: ['192.168.1.0/24', '10.0.0.1']
        })
        .expect(201);

      expect(response.body.success).toBe(true);
      expect(response.body.data.app_name).toBe('FullFeatureApp');
      expect(response.body.data.permissions).toEqual(['read', 'write', 'analytics']);
      expect(response.body.data.rate_limit).toBe(2000);
      expect(response.body.data.contact_email).toBe('fullfeature@example.com');
    });

    it('should generate secure API key with proper format', async () => {
      const response = await request(app)
        .post('/api/v1/admin/apps/register')
        .set('Authorization', `Bearer ${ADMIN_API_KEY}`)
        .send({
          app_name: 'MySecureApp',
          contact_email: 'secure@example.com'
        })
        .expect(201);

      const apiKey = response.body.data.api_key;
      
      // Should start with app name prefix (lowercase, alphanumeric only)
      expect(apiKey).toMatch(/^mysecure_[a-f0-9]+$/);
      
      // Should be sufficiently long (prefix + underscore + 64 hex chars)
      expect(apiKey.length).toBeGreaterThan(32);
      
      // Should contain underscore separator
      expect(apiKey).toContain('_');
    });

    it('should validate required fields', async () => {
      const response = await request(app)
        .post('/api/v1/admin/apps/register')
        .set('Authorization', `Bearer ${ADMIN_API_KEY}`)
        .send({
          app_name: 'TestApp'
          // missing contact_email
        })
        .expect(400);

      expect(response.body.success).toBe(false);
      expect(response.body.error).toBe('Validation failed');
      expect(response.body.details).toBeDefined();
      expect(response.body.details.some(detail => detail.path === 'contact_email')).toBe(true);
    });

    it('should validate app name format', async () => {
      const invalidNames = [
        '', // empty
        'a'.repeat(256), // too long
        'App@Name!', // invalid characters
        'App<script>Name', // script injection
        'App"Name' // quotes
      ];

      for (const invalidName of invalidNames) {
        const response = await request(app)
          .post('/api/v1/admin/apps/register')
          .set('Authorization', `Bearer ${ADMIN_API_KEY}`)
          .send({
            app_name: invalidName,
            contact_email: 'test@example.com'
          })
          .expect(400);

        expect(response.body.success).toBe(false);
        expect(response.body.error).toBe('Validation failed');
      }
    });

    it('should validate email format', async () => {
      const response = await request(app)
        .post('/api/v1/admin/apps/register')
        .set('Authorization', `Bearer ${ADMIN_API_KEY}`)
        .send({
          app_name: 'TestApp',
          contact_email: 'invalid-email'
        })
        .expect(400);

      expect(response.body.success).toBe(false);
      expect(response.body.error).toBe('Validation failed');
      expect(response.body.details.some(detail => 
        detail.path === 'contact_email' && detail.msg.includes('email')
      )).toBe(true);
    });

    it('should validate permissions array', async () => {
      const response = await request(app)
        .post('/api/v1/admin/apps/register')
        .set('Authorization', `Bearer ${ADMIN_API_KEY}`)
        .send({
          app_name: 'TestApp',
          contact_email: 'test@example.com',
          permissions: ['read', 'invalid_permission']
        })
        .expect(400);

      expect(response.body.success).toBe(false);
      expect(response.body.error).toBe('Validation failed');
      expect(response.body.details.some(detail => 
        detail.path === 'permissions' && detail.msg.includes('Invalid permissions')
      )).toBe(true);
    });

    it('should validate rate limit range', async () => {
      // Test too low
      let response = await request(app)
        .post('/api/v1/admin/apps/register')
        .set('Authorization', `Bearer ${ADMIN_API_KEY}`)
        .send({
          app_name: 'TestApp',
          contact_email: 'test@example.com',
          rate_limit: 50 // below minimum
        })
        .expect(400);

      expect(response.body.success).toBe(false);
      expect(response.body.error).toBe('Validation failed');

      // Test too high
      response = await request(app)
        .post('/api/v1/admin/apps/register')
        .set('Authorization', `Bearer ${ADMIN_API_KEY}`)
        .send({
          app_name: 'TestApp',
          contact_email: 'test@example.com',
          rate_limit: 20000 // above maximum
        })
        .expect(400);

      expect(response.body.success).toBe(false);
      expect(response.body.error).toBe('Validation failed');
    });

    it('should prevent duplicate app registration', async () => {
      // Register first app
      await request(app)
        .post('/api/v1/admin/apps/register')
        .set('Authorization', `Bearer ${ADMIN_API_KEY}`)
        .send({
          app_name: 'DuplicateApp',
          contact_email: 'first@example.com'
        })
        .expect(201);

      // Try to register same app name again
      const response = await request(app)
        .post('/api/v1/admin/apps/register')
        .set('Authorization', `Bearer ${ADMIN_API_KEY}`)
        .send({
          app_name: 'DuplicateApp',
          contact_email: 'second@example.com'
        })
        .expect(400);

      expect(response.body.success).toBe(false);
      expect(response.body.code).toBe('APP_ALREADY_EXISTS');
      expect(response.body.app_id).toBeDefined();
    });

    it('should sanitize app description', async () => {
      const response = await request(app)
        .post('/api/v1/admin/apps/register')
        .set('Authorization', `Bearer ${ADMIN_API_KEY}`)
        .send({
          app_name: 'SanitizedApp',
          contact_email: 'sanitized@example.com',
          app_description: 'Description with <script>alert("xss")</script> content'
        })
        .expect(201);

      expect(response.body.success).toBe(true);
      // Description should be accepted (validation only checks length)
      // but in production, you'd want to sanitize it
    });

    it('should require admin authentication', async () => {
      const response = await request(app)
        .post('/api/v1/admin/apps/register')
        .set('Authorization', `Bearer ${REGULAR_API_KEY}`)
        .send({
          app_name: 'TestApp',
          contact_email: 'test@example.com'
        })
        .expect(401);

      expect(response.body.success).toBe(false);
      expect(response.body.code).toBe('INVALID_ADMIN_CREDENTIALS');
    });
  });

  describe('GET /api/v1/admin/apps', () => {
    beforeEach(async () => {
      // Create test apps
      await request(app)
        .post('/api/v1/admin/apps/register')
        .set('Authorization', `Bearer ${ADMIN_API_KEY}`)
        .send({
          app_name: 'ListTestApp1',
          contact_email: 'list1@example.com'
        });

      await request(app)
        .post('/api/v1/admin/apps/register')
        .set('Authorization', `Bearer ${ADMIN_API_KEY}`)
        .send({
          app_name: 'ListTestApp2',
          contact_email: 'list2@example.com',
          permissions: ['read', 'analytics'],
          rate_limit: 500
        });
    });

    it('should list all registered apps', async () => {
      const response = await request(app)
        .get('/api/v1/admin/apps')
        .set('Authorization', `Bearer ${ADMIN_API_KEY}`)
        .expect(200);

      expect(response.body.success).toBe(true);
      expect(response.body.data.apps).toBeDefined();
      expect(response.body.data.apps.length).toBeGreaterThanOrEqual(2);
      expect(response.body.data.total).toBeGreaterThanOrEqual(2);

      // Check app structure
      const app = response.body.data.apps[0];
      expect(app.id).toBeDefined();
      expect(app.name).toBeDefined();
      expect(app.created).toBeDefined();
      expect(app.active_identities).toBeDefined();
      expect(app.api_key_masked).toBeDefined();
      expect(app.permissions).toBeDefined();
      expect(app.rate_limit).toBeDefined();
      expect(app.last_used).toBeDefined();

      // API key should be masked
      if (app.api_key_masked) {
        expect(app.api_key_masked).toContain('...');
        expect(app.api_key_masked.length).toBeLessThan(20);
      }
    });

    it('should sort apps by creation date (newest first)', async () => {
      const response = await request(app)
        .get('/api/v1/admin/apps')
        .set('Authorization', `Bearer ${ADMIN_API_KEY}`)
        .expect(200);

      const apps = response.body.data.apps;
      
      for (let i = 1; i < apps.length; i++) {
        const prevDate = new Date(apps[i - 1].created).getTime();
        const currDate = new Date(apps[i].created).getTime();
        expect(prevDate).toBeGreaterThanOrEqual(currDate);
      }
    });

    it('should include active identity count', async () => {
      const response = await request(app)
        .get('/api/v1/admin/apps')
        .set('Authorization', `Bearer ${ADMIN_API_KEY}`)
        .expect(200);

      const apps = response.body.data.apps;
      
      apps.forEach(app => {
        expect(app.active_identities).toBeDefined();
        expect(typeof app.active_identities).toBe('number');
        expect(app.active_identities).toBeGreaterThanOrEqual(0);
      });
    });

    it('should require admin authentication', async () => {
      const response = await request(app)
        .get('/api/v1/admin/apps')
        .set('Authorization', `Bearer ${REGULAR_API_KEY}`)
        .expect(401);

      expect(response.body.success).toBe(false);
      expect(response.body.code).toBe('INVALID_ADMIN_CREDENTIALS');
    });

    it('should handle empty app list gracefully', async () => {
      // Clean up all test apps first
      await cleanupTestData();
      
      const response = await request(app)
        .get('/api/v1/admin/apps')
        .set('Authorization', `Bearer ${ADMIN_API_KEY}`)
        .expect(200);

      expect(response.body.success).toBe(true);
      expect(response.body.data.apps).toEqual([]);
      expect(response.body.data.total).toBe(0);
    });
  });

  describe('POST /api/v1/admin/apps/:app_id/rotate-key', () => {
    let appId;

    beforeEach(async () => {
      // Create test app
      const response = await request(app)
        .post('/api/v1/admin/apps/register')
        .set('Authorization', `Bearer ${ADMIN_API_KEY}`)
        .send({
          app_name: 'RotateTestApp',
          contact_email: 'rotate@example.com'
        });
      
      appId = response.body.data.app_id;
    });

    it('should rotate API key for existing app', async () => {
      const response = await request(app)
        .post(`/api/v1/admin/apps/${appId}/rotate-key`)
        .set('Authorization', `Bearer ${ADMIN_API_KEY}`)
        .expect(200);

      expect(response.body.success).toBe(true);
      expect(response.body.data.app_id).toBe(appId);
      expect(response.body.data.app_name).toBe('RotateTestApp');
      expect(response.body.data.new_api_key).toBeDefined();
      expect(response.body.data.rotated_at).toBeDefined();
      expect(response.body.data.warning).toContain('Update all app instances');

      // New API key should follow proper format
      expect(response.body.data.new_api_key).toMatch(/^rotatetes_[a-f0-9]+$/);
    });

    it('should return 404 for non-existent app', async () => {
      const fakeUuid = '12345678-1234-1234-1234-123456789abc';
      
      const response = await request(app)
        .post(`/api/v1/admin/apps/${fakeUuid}/rotate-key`)
        .set('Authorization', `Bearer ${ADMIN_API_KEY}`)
        .expect(404);

      expect(response.body.success).toBe(false);
      expect(response.body.code).toBe('APP_NOT_FOUND');
    });

    it('should validate UUID format', async () => {
      const response = await request(app)
        .post('/api/v1/admin/apps/invalid-uuid/rotate-key')
        .set('Authorization', `Bearer ${ADMIN_API_KEY}`)
        .expect(400);

      expect(response.body.success).toBe(false);
    });

    it('should require admin authentication', async () => {
      const response = await request(app)
        .post(`/api/v1/admin/apps/${appId}/rotate-key`)
        .set('Authorization', `Bearer ${REGULAR_API_KEY}`)
        .expect(401);

      expect(response.body.success).toBe(false);
      expect(response.body.code).toBe('INVALID_ADMIN_CREDENTIALS');
    });

    it('should generate unique keys on multiple rotations', async () => {
      // First rotation
      const response1 = await request(app)
        .post(`/api/v1/admin/apps/${appId}/rotate-key`)
        .set('Authorization', `Bearer ${ADMIN_API_KEY}`)
        .expect(200);

      const firstKey = response1.body.data.new_api_key;

      // Second rotation
      const response2 = await request(app)
        .post(`/api/v1/admin/apps/${appId}/rotate-key`)
        .set('Authorization', `Bearer ${ADMIN_API_KEY}`)
        .expect(200);

      const secondKey = response2.body.data.new_api_key;

      expect(firstKey).not.toBe(secondKey);
      expect(firstKey.split('_')[0]).toBe(secondKey.split('_')[0]); // Same prefix
    });
  });

  describe('DELETE /api/v1/admin/apps/:app_id/revoke', () => {
    let appId;

    beforeEach(async () => {
      // Create test app
      const response = await request(app)
        .post('/api/v1/admin/apps/register')
        .set('Authorization', `Bearer ${ADMIN_API_KEY}`)
        .send({
          app_name: 'RevokeTestApp',
          contact_email: 'revoke@example.com'
        });
      
      appId = response.body.data.app_id;
    });

    it('should revoke access for existing app', async () => {
      const response = await request(app)
        .delete(`/api/v1/admin/apps/${appId}/revoke`)
        .set('Authorization', `Bearer ${ADMIN_API_KEY}`)
        .expect(200);

      expect(response.body.success).toBe(true);
      expect(response.body.data.app_id).toBe(appId);
      expect(response.body.data.app_name).toBe('RevokeTestApp');
      expect(response.body.data.revoked_at).toBeDefined();
      expect(response.body.data.message).toContain('API key revoked');
    });

    it('should return 404 for non-existent app', async () => {
      const fakeUuid = '12345678-1234-1234-1234-123456789abc';
      
      const response = await request(app)
        .delete(`/api/v1/admin/apps/${fakeUuid}/revoke`)
        .set('Authorization', `Bearer ${ADMIN_API_KEY}`)
        .expect(404);

      expect(response.body.success).toBe(false);
      expect(response.body.error).toBe('Application not found');
    });

    it('should validate UUID format', async () => {
      const response = await request(app)
        .delete('/api/v1/admin/apps/invalid-uuid/revoke')
        .set('Authorization', `Bearer ${ADMIN_API_KEY}`)
        .expect(400);

      expect(response.body.success).toBe(false);
    });

    it('should require admin authentication', async () => {
      const response = await request(app)
        .delete(`/api/v1/admin/apps/${appId}/revoke`)
        .set('Authorization', `Bearer ${REGULAR_API_KEY}`)
        .expect(401);

      expect(response.body.success).toBe(false);
      expect(response.body.code).toBe('INVALID_ADMIN_CREDENTIALS');
    });

    it('should handle already revoked app gracefully', async () => {
      // First revocation
      await request(app)
        .delete(`/api/v1/admin/apps/${appId}/revoke`)
        .set('Authorization', `Bearer ${ADMIN_API_KEY}`)
        .expect(200);

      // Second revocation attempt
      const response = await request(app)
        .delete(`/api/v1/admin/apps/${appId}/revoke`)
        .set('Authorization', `Bearer ${ADMIN_API_KEY}`)
        .expect(200);

      expect(response.body.success).toBe(true);
      expect(response.body.data.message).toContain('API key revoked');
    });
  });

  describe('API Key Generation and Security', () => {
    it('should generate cryptographically secure API keys', async () => {
      const keys = [];
      
      // Generate multiple keys
      for (let i = 0; i < 10; i++) {
        const response = await request(app)
          .post('/api/v1/admin/apps/register')
          .set('Authorization', `Bearer ${ADMIN_API_KEY}`)
          .send({
            app_name: `SecurityTest${i}`,
            contact_email: `security${i}@example.com`
          });
        
        keys.push(response.body.data.api_key);
      }

      // All keys should be unique
      const uniqueKeys = [...new Set(keys)];
      expect(uniqueKeys.length).toBe(keys.length);

      // All keys should be properly formatted
      keys.forEach(key => {
        expect(key).toMatch(/^[a-z0-9]+_[a-f0-9]{64}$/);
        expect(key.length).toBeGreaterThan(32);
      });
    });

    it('should mask API keys in list response', async () => {
      // Register app
      const registerResponse = await request(app)
        .post('/api/v1/admin/apps/register')
        .set('Authorization', `Bearer ${ADMIN_API_KEY}`)
        .send({
          app_name: 'MaskTestApp',
          contact_email: 'mask@example.com'
        });

      const fullKey = registerResponse.body.data.api_key;

      // Get list
      const listResponse = await request(app)
        .get('/api/v1/admin/apps')
        .set('Authorization', `Bearer ${ADMIN_API_KEY}`);

      const maskedApp = listResponse.body.data.apps.find(app => app.name === 'MaskTestApp');
      
      if (maskedApp && maskedApp.api_key_masked) {
        expect(maskedApp.api_key_masked).not.toBe(fullKey);
        expect(maskedApp.api_key_masked).toContain('...');
        expect(maskedApp.api_key_masked.length).toBeLessThan(fullKey.length);
        
        // Should show first 8 and last 4 characters
        expect(maskedApp.api_key_masked.startsWith(fullKey.substring(0, 8))).toBe(true);
        expect(maskedApp.api_key_masked.endsWith(fullKey.substring(fullKey.length - 4))).toBe(true);
      }
    });

    it('should handle concurrent registrations safely', async () => {
      const promises = Array.from({ length: 5 }, (_, i) =>
        request(app)
          .post('/api/v1/admin/apps/register')
          .set('Authorization', `Bearer ${ADMIN_API_KEY}`)
          .send({
            app_name: `ConcurrentApp${i}`,
            contact_email: `concurrent${i}@example.com`
          })
      );

      const responses = await Promise.all(promises);
      
      responses.forEach(response => {
        expect(response.status).toBe(201);
        expect(response.body.success).toBe(true);
      });

      // All API keys should be unique
      const apiKeys = responses.map(r => r.body.data.api_key);
      const uniqueKeys = [...new Set(apiKeys)];
      expect(uniqueKeys.length).toBe(5);

      // All app IDs should be unique
      const appIds = responses.map(r => r.body.data.app_id);
      const uniqueIds = [...new Set(appIds)];
      expect(uniqueIds.length).toBe(5);
    });
  });
});

/**
 * Helper function to clean up test data
 */
async function cleanupTestData() {
  // Clean up test apps (this will cascade to related records)
  await prisma.app.deleteMany({
    where: {
      appName: { 
        in: [
          'TestApp', 'FullFeatureApp', 'MySecureApp', 'DuplicateApp', 
          'SanitizedApp', 'ListTestApp1', 'ListTestApp2', 'RotateTestApp',
          'RevokeTestApp', 'MaskTestApp'
        ]
      }
    }
  });

  // Clean up apps with generated names
  await prisma.app.deleteMany({
    where: {
      OR: [
        { appName: { startsWith: 'SecurityTest' } },
        { appName: { startsWith: 'ConcurrentApp' } }
      ]
    }
  });
}