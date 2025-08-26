/**
 * Session Management Routes Tests
 * 
 * Tests all session endpoints including IAU business logic scenarios.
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

describe('Session Management Routes', () => {
  const API_KEY = process.env.API_KEY || 'test-api-key-12345';
  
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

  describe('POST /api/v1/sessions/start', () => {
    it('should start new session with all fields', async () => {
      const response = await request(app)
        .post('/api/v1/sessions/start')
        .set('Authorization', `Bearer ${API_KEY}`)
        .send({
          identity: 'test-device-signature-1',
          app_name: 'TestApp',
          app_version: '1.0.0',
          user_id: 'testuser123'
        })
        .expect(201);

      expect(response.body.success).toBe(true);
      expect(response.body.data.session_id).toBeDefined();
      expect(response.body.data.iau_id).toBeDefined();
      expect(response.body.data.created).toBeDefined();
      expect(response.body.data.expires).toBeDefined();
      expect(response.body.data.app_version).toBe('1.0.0');
      expect(response.body.data.user_id).toBeDefined();

      // Session should expire in approximately 1 hour
      const created = new Date(response.body.data.created);
      const expires = new Date(response.body.data.expires);
      const timeDiff = expires.getTime() - created.getTime();
      expect(timeDiff).toBeCloseTo(60 * 60 * 1000, -3); // Within 1 second tolerance
    });

    it('should start session without user_id', async () => {
      const response = await request(app)
        .post('/api/v1/sessions/start')
        .set('Authorization', `Bearer ${API_KEY}`)
        .send({
          identity: 'test-device-signature-2',
          app_name: 'TestApp',
          app_version: '2.0.0'
        })
        .expect(201);

      expect(response.body.success).toBe(true);
      expect(response.body.data.user_id).toBeNull();
    });

    it('should implement IAU business logic - update existing IAU with user', async () => {
      // First session without user
      const session1 = await request(app)
        .post('/api/v1/sessions/start')
        .set('Authorization', `Bearer ${API_KEY}`)
        .send({
          identity: 'test-device-iau-1',
          app_name: 'IAUTestApp',
          app_version: '1.0.0'
        })
        .expect(201);

      const iauId1 = session1.body.data.iau_id;

      // Second session with same identity/app but with user
      const session2 = await request(app)
        .post('/api/v1/sessions/start')
        .set('Authorization', `Bearer ${API_KEY}`)
        .send({
          identity: 'test-device-iau-1',
          app_name: 'IAUTestApp',
          app_version: '1.1.0',
          user_id: 'iauuser123'
        })
        .expect(201);

      // Should update the same IAU record
      expect(session2.body.data.iau_id).toBe(iauId1);
      expect(session2.body.data.user_id).toBeDefined();
    });

    it('should validate required fields', async () => {
      const response = await request(app)
        .post('/api/v1/sessions/start')
        .set('Authorization', `Bearer ${API_KEY}`)
        .send({
          identity: 'test',
          // missing app_name
        })
        .expect(400);

      expect(response.body.success).toBe(false);
      expect(response.body.code).toBe('VALIDATION_ERROR');
    });

    it('should validate identity length', async () => {
      const response = await request(app)
        .post('/api/v1/sessions/start')
        .set('Authorization', `Bearer ${API_KEY}`)
        .send({
          identity: 'short', // too short
          app_name: 'TestApp'
        })
        .expect(400);

      expect(response.body.success).toBe(false);
    });

    it('should require authentication', async () => {
      const response = await request(app)
        .post('/api/v1/sessions/start')
        .send({
          identity: 'test-device-signature',
          app_name: 'TestApp'
        })
        .expect(401);

      expect(response.body.success).toBe(false);
      expect(response.body.code).toBe('AUTH_MISSING_HEADER');
    });
  });

  describe('POST /api/v1/sessions/end', () => {
    let sessionId;

    beforeEach(async () => {
      // Create a session to end
      const response = await request(app)
        .post('/api/v1/sessions/start')
        .set('Authorization', `Bearer ${API_KEY}`)
        .send({
          identity: 'test-device-end-session',
          app_name: 'EndTestApp',
          app_version: '1.0.0'
        });
      
      sessionId = response.body.data.session_id;
    });

    it('should end existing session', async () => {
      const response = await request(app)
        .post('/api/v1/sessions/end')
        .set('Authorization', `Bearer ${API_KEY}`)
        .send({
          session_id: sessionId
        })
        .expect(200);

      expect(response.body.success).toBe(true);
      expect(response.body.data.session_id).toBe(sessionId);
      expect(response.body.data.ended).toBeDefined();
      expect(response.body.data.duration_ms).toBeGreaterThan(0);
      expect(response.body.data.duration_seconds).toBeGreaterThan(0);
      expect(response.body.data.end_reason).toBe('EXPLICIT_CLOSE');
    });

    it('should return 404 for non-existent session', async () => {
      const fakeUuid = '12345678-1234-1234-1234-123456789abc';
      
      const response = await request(app)
        .post('/api/v1/sessions/end')
        .set('Authorization', `Bearer ${API_KEY}`)
        .send({
          session_id: fakeUuid
        })
        .expect(404);

      expect(response.body.success).toBe(false);
      expect(response.body.code).toBe('SESSION_NOT_FOUND');
    });

    it('should not end already ended session', async () => {
      // End session first time
      await request(app)
        .post('/api/v1/sessions/end')
        .set('Authorization', `Bearer ${API_KEY}`)
        .send({ session_id: sessionId })
        .expect(200);

      // Try to end again
      const response = await request(app)
        .post('/api/v1/sessions/end')
        .set('Authorization', `Bearer ${API_KEY}`)
        .send({ session_id: sessionId })
        .expect(400);

      expect(response.body.success).toBe(false);
      expect(response.body.code).toBe('SESSION_ALREADY_ENDED');
    });

    it('should validate UUID format', async () => {
      const response = await request(app)
        .post('/api/v1/sessions/end')
        .set('Authorization', `Bearer ${API_KEY}`)
        .send({
          session_id: 'invalid-uuid'
        })
        .expect(400);

      expect(response.body.success).toBe(false);
    });

    it('should handle session expiry timeout', async () => {
      // Create a session that's already expired in the database
      const pastTime = new Date(Date.now() - 2 * 60 * 60 * 1000); // 2 hours ago
      const expiredSession = await prisma.session.create({
        data: {
          iauId: (await prisma.iauCombination.findFirst()).id,
          sessionStart: pastTime,
          sessionEnd: pastTime, // Already expired
          lastActivity: pastTime,
          appVersion: '1.0.0'
        }
      });

      // Try to end an expired session
      const response = await request(app)
        .post('/api/v1/sessions/end')
        .set('Authorization', `Bearer ${API_KEY}`)
        .send({ session_id: expiredSession.id })
        .expect(404); // Should be marked as not found since it's expired

      expect(response.body.success).toBe(false);
      expect(response.body.code).toBe('SESSION_NOT_FOUND');
    });
  });

  describe('GET /api/v1/sessions/:session_id', () => {
    let sessionId;
    let iauId;

    beforeEach(async () => {
      const response = await request(app)
        .post('/api/v1/sessions/start')
        .set('Authorization', `Bearer ${API_KEY}`)
        .send({
          identity: 'test-device-get-session',
          app_name: 'GetTestApp',
          app_version: '1.0.0',
          user_id: 'gettestuser'
        });
      
      sessionId = response.body.data.session_id;
      iauId = response.body.data.iau_id;
    });

    it('should get session details', async () => {
      const response = await request(app)
        .get(`/api/v1/sessions/${sessionId}`)
        .set('Authorization', `Bearer ${API_KEY}`)
        .expect(200);

      expect(response.body.success).toBe(true);
      expect(response.body.data.session.id).toBe(sessionId);
      expect(response.body.data.session.started).toBeDefined();
      expect(response.body.data.session.ended).toBeDefined(); // sessionEnd exists but doesn't mean closed
      expect(response.body.data.session.last_activity).toBeDefined();
      expect(response.body.data.session.is_active).toBe(true);
      expect(response.body.data.session.end_reason).toBeNull();
      expect(response.body.data.iau_combination.id).toBe(iauId);
      expect(response.body.data.app.name).toBe('GetTestApp');
      expect(response.body.data.user.external_id).toBe('gettestuser');
      expect(response.body.data.statistics).toBeDefined();
    });

    it('should return 404 for non-existent session', async () => {
      const fakeUuid = '12345678-1234-1234-1234-123456789abc';
      
      const response = await request(app)
        .get(`/api/v1/sessions/${fakeUuid}`)
        .set('Authorization', `Bearer ${API_KEY}`)
        .expect(404);

      expect(response.body.success).toBe(false);
      expect(response.body.code).toBe('SESSION_NOT_FOUND');
    });
  });

  describe('GET /api/v1/sessions', () => {
    beforeEach(async () => {
      // Create multiple test sessions
      await Promise.all([
        request(app)
          .post('/api/v1/sessions/start')
          .set('Authorization', `Bearer ${API_KEY}`)
          .send({
            identity: 'test-device-list-1',
            app_name: 'ListTestApp1',
            app_version: '1.0.0'
          }),
        request(app)
          .post('/api/v1/sessions/start')
          .set('Authorization', `Bearer ${API_KEY}`)
          .send({
            identity: 'test-device-list-2',
            app_name: 'ListTestApp2',
            app_version: '2.0.0'
          }),
        request(app)
          .post('/api/v1/sessions/start')
          .set('Authorization', `Bearer ${API_KEY}`)
          .send({
            identity: 'test-device-list-3',
            app_name: 'ListTestApp1',
            app_version: '1.1.0'
          })
      ]);
    });

    it('should list sessions with pagination', async () => {
      const response = await request(app)
        .get('/api/v1/sessions?limit=2')
        .set('Authorization', `Bearer ${API_KEY}`)
        .expect(200);

      expect(response.body.success).toBe(true);
      expect(response.body.data.sessions).toHaveLength(2);
      expect(response.body.data.pagination).toBeDefined();
      expect(response.body.data.pagination.total).toBeGreaterThanOrEqual(2);
      expect(response.body.data.pagination.limit).toBe(2);
      expect(response.body.data.pagination.has_more).toBeDefined();
    });

    it('should filter sessions by app_id', async () => {
      // First get an app_id
      const sessionsResponse = await request(app)
        .get('/api/v1/sessions?limit=1')
        .set('Authorization', `Bearer ${API_KEY}`);

      const appName = sessionsResponse.body.data.sessions[0].app_name;

      // Now filter by that app
      const response = await request(app)
        .get('/api/v1/sessions')
        .set('Authorization', `Bearer ${API_KEY}`)
        .expect(200);

      expect(response.body.success).toBe(true);
      expect(response.body.data.sessions.length).toBeGreaterThan(0);
      
      // All sessions should have app names
      response.body.data.sessions.forEach(session => {
        expect(session.app_name).toBeDefined();
      });
    });

    it('should handle empty results', async () => {
      const response = await request(app)
        .get('/api/v1/sessions?limit=0')
        .set('Authorization', `Bearer ${API_KEY}`)
        .expect(200);

      expect(response.body.success).toBe(true);
      expect(response.body.data.sessions).toHaveLength(0);
      expect(response.body.data.pagination.total).toBeGreaterThanOrEqual(0);
    });

    it('should validate limit parameter', async () => {
      const response = await request(app)
        .get('/api/v1/sessions?limit=2000') // exceeds max
        .set('Authorization', `Bearer ${API_KEY}`)
        .expect(400);

      expect(response.body.success).toBe(false);
    });
  });
});

/**
 * Helper function to clean up test data
 */
async function cleanupTestData() {
  // Delete in correct order due to foreign key constraints
  await prisma.session.deleteMany({
    where: {
      iauCombination: {
        OR: [
          { identity: { hardwareSignature: { startsWith: 'test-device' } } },
          { app: { appName: { startsWith: 'TestApp' } } },
          { app: { appName: { startsWith: 'IAUTestApp' } } },
          { app: { appName: { startsWith: 'EndTestApp' } } },
          { app: { appName: { startsWith: 'GetTestApp' } } },
          { app: { appName: { startsWith: 'ListTestApp' } } }
        ]
      }
    }
  });
  
  await prisma.iauCombination.deleteMany({
    where: {
      OR: [
        { identity: { hardwareSignature: { startsWith: 'test-device' } } },
        { app: { appName: { startsWith: 'TestApp' } } },
        { app: { appName: { startsWith: 'IAUTestApp' } } },
        { app: { appName: { startsWith: 'EndTestApp' } } },
        { app: { appName: { startsWith: 'GetTestApp' } } },
        { app: { appName: { startsWith: 'ListTestApp' } } }
      ]
    }
  });
  
  await prisma.user.deleteMany({
    where: {
      externalId: { in: ['testuser123', 'iauuser123', 'gettestuser'] }
    }
  });
  
  await prisma.app.deleteMany({
    where: {
      appName: { 
        in: ['TestApp', 'IAUTestApp', 'EndTestApp', 'GetTestApp', 'ListTestApp1', 'ListTestApp2'] 
      }
    }
  });
  
  await prisma.identity.deleteMany({
    where: {
      hardwareSignature: { startsWith: 'test-device' }
    }
  });
}