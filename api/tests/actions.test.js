/**
 * Action Logging Routes Tests
 * 
 * Tests all action endpoints including flexible data storage and batch operations.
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

describe('Action Logging Routes', () => {
  const API_KEY = process.env.API_KEY || 'test-api-key-12345';
  let testSessionId;
  let testIauId;
  
  beforeAll(async () => {
    await cleanupTestData();
    
    // Create a test session for actions
    const sessionResponse = await request(app)
      .post('/api/v1/sessions/start')
      .set('Authorization', `Bearer ${API_KEY}`)
      .send({
        identity: 'test-actions-device-signature',
        app_name: 'ActionsTestApp',
        app_version: '1.0.0',
        user_id: 'actionstestuser'
      });
    
    testSessionId = sessionResponse.body.data.session_id;
    testIauId = sessionResponse.body.data.iau_id;
  });
  
  afterEach(async () => {
    // Clean up actions but keep session
    await prisma.action.deleteMany({
      where: { sessionId: testSessionId }
    });
  });
  
  afterAll(async () => {
    await cleanupTestData();
    await prisma.$disconnect();
  });

  describe('POST /api/v1/actions', () => {
    it('should log action with all fields', async () => {
      const response = await request(app)
        .post('/api/v1/actions')
        .set('Authorization', `Bearer ${API_KEY}`)
        .send({
          iau_id: testIauId,
          session_id: testSessionId,
          category: 'Button Press',
          subcategory: 'Login Button',
          data_type: 'text',
          data_value: 'user_clicked_login',
          data_description: 'User initiated login process'
        })
        .expect(201);

      expect(response.body.success).toBe(true);
      expect(response.body.data.action_id).toBeDefined();
      expect(response.body.data.category).toBe('Button Press');
      expect(response.body.data.subcategory).toBe('Login Button');
      expect(response.body.data.data_type).toBe('text');
      expect(response.body.data.data_value).toBe('user_clicked_login');
      expect(response.body.data.data_description).toBe('User initiated login process');
      expect(response.body.data.timestamp).toBeDefined();
      expect(response.body.data.session_id).toBe(testSessionId);
      expect(response.body.data.iau_id).toBe(testIauId);
    });

    it('should log minimal action with only required fields', async () => {
      const response = await request(app)
        .post('/api/v1/actions')
        .set('Authorization', `Bearer ${API_KEY}`)
        .send({
          iau_id: testIauId,
          session_id: testSessionId,
          category: 'Page View'
        })
        .expect(201);

      expect(response.body.success).toBe(true);
      expect(response.body.data.category).toBe('Page View');
      expect(response.body.data.subcategory).toBeNull();
      expect(response.body.data.data_type).toBeNull();
      expect(response.body.data.data_value).toBeNull();
      expect(response.body.data.data_description).toBeNull();
    });

    it('should validate and process integer data type', async () => {
      const response = await request(app)
        .post('/api/v1/actions')
        .set('Authorization', `Bearer ${API_KEY}`)
        .send({
          iau_id: testIauId,
          session_id: testSessionId,
          category: 'Score Update',
          data_type: 'integer',
          data_value: '150',
          data_description: 'User score increased'
        })
        .expect(201);

      expect(response.body.success).toBe(true);
      expect(response.body.data.data_type).toBe('integer');
      expect(response.body.data.data_value).toBe('150');
    });

    it('should validate and process boolean data type', async () => {
      const response = await request(app)
        .post('/api/v1/actions')
        .set('Authorization', `Bearer ${API_KEY}`)
        .send({
          iau_id: testIauId,
          session_id: testSessionId,
          category: 'Feature Toggle',
          data_type: 'boolean',
          data_value: true,
          data_description: 'Dark mode enabled'
        })
        .expect(201);

      expect(response.body.success).toBe(true);
      expect(response.body.data.data_type).toBe('boolean');
      expect(response.body.data.data_value).toBe('true');
    });

    it('should validate required fields', async () => {
      const response = await request(app)
        .post('/api/v1/actions')
        .set('Authorization', `Bearer ${API_KEY}`)
        .send({
          iau_id: testIauId,
          // missing session_id and category
        })
        .expect(400);

      expect(response.body.success).toBe(false);
      expect(response.body.code).toBe('VALIDATION_ERROR');
    });

    it('should validate IAU exists', async () => {
      const fakeIauId = '12345678-1234-1234-1234-123456789abc';
      
      const response = await request(app)
        .post('/api/v1/actions')
        .set('Authorization', `Bearer ${API_KEY}`)
        .send({
          iau_id: fakeIauId,
          session_id: testSessionId,
          category: 'Test Action'
        })
        .expect(404);

      expect(response.body.success).toBe(false);
      expect(response.body.code).toBe('IAU_NOT_FOUND');
    });

    it('should validate session belongs to IAU', async () => {
      // Create another session with different IAU
      const otherSessionResponse = await request(app)
        .post('/api/v1/sessions/start')
        .set('Authorization', `Bearer ${API_KEY}`)
        .send({
          identity: 'other-test-device',
          app_name: 'OtherApp',
          app_version: '1.0.0'
        });

      const response = await request(app)
        .post('/api/v1/actions')
        .set('Authorization', `Bearer ${API_KEY}`)
        .send({
          iau_id: testIauId,
          session_id: otherSessionResponse.body.data.session_id, // Wrong session
          category: 'Test Action'
        })
        .expect(400);

      expect(response.body.success).toBe(false);
      expect(response.body.code).toBe('SESSION_IAU_MISMATCH');
      
      // Cleanup
      await prisma.session.deleteMany({
        where: { id: otherSessionResponse.body.data.session_id }
      });
    });

    it('should validate data_value length limit', async () => {
      const longValue = 'x'.repeat(10001); // Exceeds 10,000 char limit
      
      const response = await request(app)
        .post('/api/v1/actions')
        .set('Authorization', `Bearer ${API_KEY}`)
        .send({
          iau_id: testIauId,
          session_id: testSessionId,
          category: 'Long Data',
          data_value: longValue
        })
        .expect(400);

      expect(response.body.success).toBe(false);
    });

    it('should validate invalid data type', async () => {
      const response = await request(app)
        .post('/api/v1/actions')
        .set('Authorization', `Bearer ${API_KEY}`)
        .send({
          iau_id: testIauId,
          session_id: testSessionId,
          category: 'Test Action',
          data_type: 'invalid_type'
        })
        .expect(400);

      expect(response.body.success).toBe(false);
    });
  });

  describe('POST /api/v1/actions/batch', () => {
    it('should log multiple actions successfully', async () => {
      const actions = [
        {
          iau_id: testIauId,
          session_id: testSessionId,
          category: 'Page View',
          subcategory: 'Dashboard'
        },
        {
          iau_id: testIauId,
          session_id: testSessionId,
          category: 'Button Press',
          subcategory: 'Export',
          data_value: 'csv_export'
        },
        {
          iau_id: testIauId,
          session_id: testSessionId,
          category: 'User Action',
          data_type: 'integer',
          data_value: '5'
        }
      ];

      const response = await request(app)
        .post('/api/v1/actions/batch')
        .set('Authorization', `Bearer ${API_KEY}`)
        .send({ actions })
        .expect(201);

      expect(response.body.success).toBe(true);
      expect(response.body.data.processed).toBe(3);
      expect(response.body.data.failed).toBe(0);
      expect(response.body.data.total).toBe(3);
      expect(response.body.data.results).toHaveLength(3);
      expect(response.body.data.errors).toHaveLength(0);

      // Verify all actions were created
      response.body.data.results.forEach((result, index) => {
        expect(result.index).toBe(index);
        expect(result.action_id).toBeDefined();
        expect(result.timestamp).toBeDefined();
      });
    });

    it('should handle partial failures', async () => {
      const actions = [
        {
          iau_id: testIauId,
          session_id: testSessionId,
          category: 'Valid Action'
        },
        {
          iau_id: testIauId,
          // missing session_id - should fail
          category: 'Invalid Action'
        },
        {
          iau_id: testIauId,
          session_id: testSessionId,
          category: 'Another Valid Action'
        }
      ];

      const response = await request(app)
        .post('/api/v1/actions/batch')
        .set('Authorization', `Bearer ${API_KEY}`)
        .send({ actions })
        .expect(207); // Multi-Status for partial success

      expect(response.body.success).toBe(false);
      expect(response.body.data.processed).toBe(2);
      expect(response.body.data.failed).toBe(1);
      expect(response.body.data.total).toBe(3);
      expect(response.body.data.results).toHaveLength(2);
      expect(response.body.data.errors).toHaveLength(1);
      expect(response.body.data.errors[0].index).toBe(1);
    });

    it('should reject empty actions array', async () => {
      const response = await request(app)
        .post('/api/v1/actions/batch')
        .set('Authorization', `Bearer ${API_KEY}`)
        .send({ actions: [] })
        .expect(400);

      expect(response.body.success).toBe(false);
      expect(response.body.code).toBe('INVALID_BATCH_REQUEST');
    });

    it('should reject too many actions', async () => {
      const actions = Array(101).fill({
        iau_id: testIauId,
        session_id: testSessionId,
        category: 'Bulk Action'
      });

      const response = await request(app)
        .post('/api/v1/actions/batch')
        .set('Authorization', `Bearer ${API_KEY}`)
        .send({ actions })
        .expect(400);

      expect(response.body.success).toBe(false);
      expect(response.body.code).toBe('BATCH_SIZE_EXCEEDED');
    });
  });

  describe('GET /api/v1/actions/:action_id', () => {
    let actionId;

    beforeEach(async () => {
      // Create a test action
      const response = await request(app)
        .post('/api/v1/actions')
        .set('Authorization', `Bearer ${API_KEY}`)
        .send({
          iau_id: testIauId,
          session_id: testSessionId,
          category: 'Test Action',
          subcategory: 'Get Test',
          data_description: 'Action for get endpoint test'
        });
      
      actionId = response.body.data.action_id;
    });

    it('should get action details', async () => {
      const response = await request(app)
        .get(`/api/v1/actions/${actionId}`)
        .set('Authorization', `Bearer ${API_KEY}`)
        .expect(200);

      expect(response.body.success).toBe(true);
      expect(response.body.data.action.id).toBe(actionId);
      expect(response.body.data.action.category).toBe('Test Action');
      expect(response.body.data.action.subcategory).toBe('Get Test');
      expect(response.body.data.session.id).toBe(testSessionId);
      expect(response.body.data.context.app_name).toBe('ActionsTestApp');
      expect(response.body.data.context.user_id).toBe('actionstestuser');
    });

    it('should return 404 for non-existent action', async () => {
      const fakeUuid = '12345678-1234-1234-1234-123456789abc';
      
      const response = await request(app)
        .get(`/api/v1/actions/${fakeUuid}`)
        .set('Authorization', `Bearer ${API_KEY}`)
        .expect(404);

      expect(response.body.success).toBe(false);
      expect(response.body.code).toBe('ACTION_NOT_FOUND');
    });
  });

  describe('GET /api/v1/actions', () => {
    beforeEach(async () => {
      // Create multiple test actions
      await Promise.all([
        request(app)
          .post('/api/v1/actions')
          .set('Authorization', `Bearer ${API_KEY}`)
          .send({
            iau_id: testIauId,
            session_id: testSessionId,
            category: 'Page View',
            subcategory: 'Dashboard'
          }),
        request(app)
          .post('/api/v1/actions')
          .set('Authorization', `Bearer ${API_KEY}`)
          .send({
            iau_id: testIauId,
            session_id: testSessionId,
            category: 'Button Press',
            data_type: 'text',
            data_value: 'clicked'
          }),
        request(app)
          .post('/api/v1/actions')
          .set('Authorization', `Bearer ${API_KEY}`)
          .send({
            iau_id: testIauId,
            session_id: testSessionId,
            category: 'User Action',
            data_type: 'integer',
            data_value: '42'
          })
      ]);
    });

    it('should list actions with pagination', async () => {
      const response = await request(app)
        .get('/api/v1/actions?limit=2')
        .set('Authorization', `Bearer ${API_KEY}`)
        .expect(200);

      expect(response.body.success).toBe(true);
      expect(response.body.data.actions.length).toBeLessThanOrEqual(2);
      expect(response.body.data.pagination).toBeDefined();
      expect(response.body.data.pagination.limit).toBe(2);
    });

    it('should filter actions by session_id', async () => {
      const response = await request(app)
        .get(`/api/v1/actions?session_id=${testSessionId}`)
        .set('Authorization', `Bearer ${API_KEY}`)
        .expect(200);

      expect(response.body.success).toBe(true);
      expect(response.body.data.actions.length).toBeGreaterThan(0);
      
      // All actions should belong to the test session
      response.body.data.actions.forEach(action => {
        expect(action.session_id).toBe(testSessionId);
      });
    });

    it('should filter actions by category', async () => {
      const response = await request(app)
        .get('/api/v1/actions?category=Page View')
        .set('Authorization', `Bearer ${API_KEY}`)
        .expect(200);

      expect(response.body.success).toBe(true);
      
      // All returned actions should have the specified category
      response.body.data.actions.forEach(action => {
        expect(action.category).toBe('Page View');
      });
    });

    it('should filter actions by data_type', async () => {
      const response = await request(app)
        .get('/api/v1/actions?data_type=integer')
        .set('Authorization', `Bearer ${API_KEY}`)
        .expect(200);

      expect(response.body.success).toBe(true);
      
      // All returned actions should have integer data type
      response.body.data.actions.forEach(action => {
        expect(action.data_type).toBe('integer');
      });
    });
  });

  describe('GET /api/v1/actions/categories', () => {
    beforeEach(async () => {
      // Create actions with different categories
      await Promise.all([
        request(app)
          .post('/api/v1/actions')
          .set('Authorization', `Bearer ${API_KEY}`)
          .send({
            iau_id: testIauId,
            session_id: testSessionId,
            category: 'Page View',
            subcategory: 'Home'
          }),
        request(app)
          .post('/api/v1/actions')
          .set('Authorization', `Bearer ${API_KEY}`)
          .send({
            iau_id: testIauId,
            session_id: testSessionId,
            category: 'Page View',
            subcategory: 'About'
          }),
        request(app)
          .post('/api/v1/actions')
          .set('Authorization', `Bearer ${API_KEY}`)
          .send({
            iau_id: testIauId,
            session_id: testSessionId,
            category: 'Button Press',
            data_type: 'text'
          }),
        request(app)
          .post('/api/v1/actions')
          .set('Authorization', `Bearer ${API_KEY}`)
          .send({
            iau_id: testIauId,
            session_id: testSessionId,
            category: 'Form Submit',
            data_type: 'boolean'
          })
      ]);
    });

    it('should return category statistics', async () => {
      const response = await request(app)
        .get('/api/v1/actions/categories')
        .set('Authorization', `Bearer ${API_KEY}`)
        .expect(200);

      expect(response.body.success).toBe(true);
      expect(response.body.data.categories).toBeDefined();
      expect(response.body.data.data_types).toBeDefined();
      expect(response.body.data.total_actions).toBeGreaterThan(0);

      // Should have Page View category with count of 2
      const pageViewCategory = response.body.data.categories.find(
        cat => cat.category === 'Page View' && cat.subcategory === 'Home'
      );
      expect(pageViewCategory).toBeDefined();
      expect(pageViewCategory.count).toBe(1);

      // Should have data type statistics
      expect(Array.isArray(response.body.data.data_types)).toBe(true);
    });
  });
});

/**
 * Helper function to clean up test data
 */
async function cleanupTestData() {
  // Delete in correct order due to foreign key constraints
  await prisma.action.deleteMany({
    where: {
      iauCombination: {
        OR: [
          { identity: { hardwareSignature: { startsWith: 'test-actions' } } },
          { identity: { hardwareSignature: { startsWith: 'other-test' } } },
          { app: { appName: { startsWith: 'ActionsTestApp' } } },
          { app: { appName: { startsWith: 'OtherApp' } } }
        ]
      }
    }
  });
  
  await prisma.session.deleteMany({
    where: {
      iauCombination: {
        OR: [
          { identity: { hardwareSignature: { startsWith: 'test-actions' } } },
          { identity: { hardwareSignature: { startsWith: 'other-test' } } },
          { app: { appName: { startsWith: 'ActionsTestApp' } } },
          { app: { appName: { startsWith: 'OtherApp' } } }
        ]
      }
    }
  });
  
  await prisma.iauCombination.deleteMany({
    where: {
      OR: [
        { identity: { hardwareSignature: { startsWith: 'test-actions' } } },
        { identity: { hardwareSignature: { startsWith: 'other-test' } } },
        { app: { appName: { startsWith: 'ActionsTestApp' } } },
        { app: { appName: { startsWith: 'OtherApp' } } }
      ]
    }
  });
  
  await prisma.user.deleteMany({
    where: {
      externalId: { in: ['actionstestuser'] }
    }
  });
  
  await prisma.app.deleteMany({
    where: {
      appName: { in: ['ActionsTestApp', 'OtherApp'] }
    }
  });
  
  await prisma.identity.deleteMany({
    where: {
      hardwareSignature: { in: ['test-actions-device-signature', 'other-test-device'] }
    }
  });
}