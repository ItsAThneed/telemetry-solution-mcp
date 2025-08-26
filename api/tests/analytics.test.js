/**
 * Analytics Routes Tests
 * 
 * Tests all analytics endpoints for data retrieval and dashboard functionality.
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

describe('Analytics Routes', () => {
  const API_KEY = process.env.API_KEY || 'test-api-key-12345';
  let testAppId;
  let testIauId;
  let testSessionId;
  let testIdentityId;
  let testUserId;
  let testActionId;
  let testErrorId;
  
  beforeAll(async () => {
    await cleanupTestData();
    
    // Create comprehensive test data for analytics
    await createTestData();
  });
  
  afterAll(async () => {
    await cleanupTestData();
    await prisma.$disconnect();
  });

  describe('GET /api/v1/analytics/apps', () => {
    it('should list all apps with statistics', async () => {
      const response = await request(app)
        .get('/api/v1/analytics/apps')
        .set('Authorization', `Bearer ${API_KEY}`)
        .expect(200);

      expect(response.body.success).toBe(true);
      expect(response.body.data.apps).toBeDefined();
      expect(response.body.data.apps.length).toBeGreaterThan(0);
      expect(response.body.data.pagination).toBeDefined();
      expect(response.body.data.pagination.total).toBeGreaterThan(0);

      // Check app statistics structure
      const app = response.body.data.apps[0];
      expect(app.id).toBeDefined();
      expect(app.name).toBeDefined();
      expect(app.created).toBeDefined();
      expect(app.statistics).toBeDefined();
      expect(app.statistics.total_sessions).toBeDefined();
      expect(app.statistics.unique_identities).toBeDefined();
      expect(app.statistics.total_actions).toBeDefined();
      expect(app.statistics.total_errors).toBeDefined();
      expect(app.statistics.total_feedback).toBeDefined();
      expect(app.statistics.average_session_duration_ms).toBeDefined();
      expect(app.statistics.version_distribution).toBeDefined();
    });

    it('should support pagination', async () => {
      const response = await request(app)
        .get('/api/v1/analytics/apps?limit=1&offset=0')
        .set('Authorization', `Bearer ${API_KEY}`)
        .expect(200);

      expect(response.body.success).toBe(true);
      expect(response.body.data.apps).toHaveLength(1);
      expect(response.body.data.pagination.limit).toBe(1);
      expect(response.body.data.pagination.offset).toBe(0);
    });

    it('should support date filtering', async () => {
      const yesterday = new Date();
      yesterday.setDate(yesterday.getDate() - 1);
      const tomorrow = new Date();
      tomorrow.setDate(tomorrow.getDate() + 1);

      const response = await request(app)
        .get(`/api/v1/analytics/apps?date_from=${yesterday.toISOString()}&date_to=${tomorrow.toISOString()}`)
        .set('Authorization', `Bearer ${API_KEY}`)
        .expect(200);

      expect(response.body.success).toBe(true);
      expect(response.body.data.apps).toBeDefined();
    });

    it('should require authentication', async () => {
      const response = await request(app)
        .get('/api/v1/analytics/apps')
        .expect(401);

      expect(response.body.success).toBe(false);
      expect(response.body.code).toBe('AUTH_MISSING_HEADER');
    });
  });

  describe('GET /api/v1/analytics/apps/:app_id/sessions', () => {
    it('should get session data for specific app', async () => {
      const response = await request(app)
        .get(`/api/v1/analytics/apps/${testAppId}/sessions`)
        .set('Authorization', `Bearer ${API_KEY}`)
        .expect(200);

      expect(response.body.success).toBe(true);
      expect(response.body.data.sessions).toBeDefined();
      expect(response.body.data.sessions.length).toBeGreaterThan(0);
      expect(response.body.data.pagination).toBeDefined();

      // Check session structure
      const session = response.body.data.sessions[0];
      expect(session.id).toBeDefined();
      expect(session.started).toBeDefined();
      expect(session.app_version).toBeDefined();
      expect(session.identity_id).toBeDefined();
      expect(session.statistics).toBeDefined();
      expect(session.statistics.actions_count).toBeDefined();
      expect(session.statistics.errors_count).toBeDefined();
      expect(session.statistics.feedback_count).toBeDefined();
    });

    it('should support pagination for sessions', async () => {
      const response = await request(app)
        .get(`/api/v1/analytics/apps/${testAppId}/sessions?limit=1`)
        .set('Authorization', `Bearer ${API_KEY}`)
        .expect(200);

      expect(response.body.success).toBe(true);
      expect(response.body.data.sessions).toHaveLength(1);
      expect(response.body.data.pagination.limit).toBe(1);
    });

    it('should support date filtering for sessions', async () => {
      const yesterday = new Date();
      yesterday.setDate(yesterday.getDate() - 1);

      const response = await request(app)
        .get(`/api/v1/analytics/apps/${testAppId}/sessions?date_from=${yesterday.toISOString()}`)
        .set('Authorization', `Bearer ${API_KEY}`)
        .expect(200);

      expect(response.body.success).toBe(true);
      expect(response.body.data.sessions).toBeDefined();
    });

    it('should return empty results for non-existent app', async () => {
      const fakeUuid = '12345678-1234-1234-1234-123456789abc';
      
      const response = await request(app)
        .get(`/api/v1/analytics/apps/${fakeUuid}/sessions`)
        .set('Authorization', `Bearer ${API_KEY}`)
        .expect(200);

      expect(response.body.success).toBe(true);
      expect(response.body.data.sessions).toHaveLength(0);
      expect(response.body.data.pagination.total).toBe(0);
    });

    it('should validate UUID format', async () => {
      const response = await request(app)
        .get('/api/v1/analytics/apps/invalid-uuid/sessions')
        .set('Authorization', `Bearer ${API_KEY}`)
        .expect(400);

      expect(response.body.success).toBe(false);
    });
  });

  describe('GET /api/v1/analytics/apps/:app_id/actions', () => {
    it('should get action analytics for specific app', async () => {
      const response = await request(app)
        .get(`/api/v1/analytics/apps/${testAppId}/actions`)
        .set('Authorization', `Bearer ${API_KEY}`)
        .expect(200);

      expect(response.body.success).toBe(true);
      expect(response.body.data.total_actions).toBeDefined();
      expect(response.body.data.average_actions_per_session).toBeDefined();
      expect(response.body.data.category_distribution).toBeDefined();
      expect(response.body.data.data_type_distribution).toBeDefined();
      expect(response.body.data.hourly_distribution).toBeDefined();

      // Check category distribution structure
      if (response.body.data.category_distribution.length > 0) {
        const category = response.body.data.category_distribution[0];
        expect(category.category).toBeDefined();
        expect(category.count).toBeDefined();
        expect(category.percentage).toBeDefined();
      }

      // Check data type distribution structure
      if (response.body.data.data_type_distribution.length > 0) {
        const dataType = response.body.data.data_type_distribution[0];
        expect(dataType.data_type).toBeDefined();
        expect(dataType.count).toBeDefined();
        expect(dataType.percentage).toBeDefined();
      }

      // Check hourly distribution structure
      if (response.body.data.hourly_distribution.length > 0) {
        const hourly = response.body.data.hourly_distribution[0];
        expect(hourly.hour).toBeDefined();
        expect(hourly.count).toBeDefined();
        expect(hourly.hour).toBeGreaterThanOrEqual(0);
        expect(hourly.hour).toBeLessThan(24);
      }
    });

    it('should support date filtering for actions', async () => {
      const yesterday = new Date();
      yesterday.setDate(yesterday.getDate() - 1);

      const response = await request(app)
        .get(`/api/v1/analytics/apps/${testAppId}/actions?date_from=${yesterday.toISOString()}`)
        .set('Authorization', `Bearer ${API_KEY}`)
        .expect(200);

      expect(response.body.success).toBe(true);
      expect(response.body.data.total_actions).toBeDefined();
    });

    it('should return zero statistics for non-existent app', async () => {
      const fakeUuid = '12345678-1234-1234-1234-123456789abc';
      
      const response = await request(app)
        .get(`/api/v1/analytics/apps/${fakeUuid}/actions`)
        .set('Authorization', `Bearer ${API_KEY}`)
        .expect(200);

      expect(response.body.success).toBe(true);
      expect(response.body.data.total_actions).toBe(0);
      expect(response.body.data.category_distribution).toHaveLength(0);
      expect(response.body.data.data_type_distribution).toHaveLength(0);
    });

    it('should calculate percentages correctly', async () => {
      const response = await request(app)
        .get(`/api/v1/analytics/apps/${testAppId}/actions`)
        .set('Authorization', `Bearer ${API_KEY}`)
        .expect(200);

      if (response.body.data.category_distribution.length > 0) {
        const totalPercentage = response.body.data.category_distribution
          .reduce((sum, cat) => sum + cat.percentage, 0);
        expect(Math.abs(totalPercentage - 100)).toBeLessThan(1); // Allow for rounding
      }

      if (response.body.data.data_type_distribution.length > 0) {
        const totalPercentage = response.body.data.data_type_distribution
          .reduce((sum, type) => sum + type.percentage, 0);
        expect(Math.abs(totalPercentage - 100)).toBeLessThan(1); // Allow for rounding
      }
    });
  });

  describe('GET /api/v1/analytics/identities/:identity_id', () => {
    it('should get analytics for specific identity', async () => {
      const response = await request(app)
        .get(`/api/v1/analytics/identities/${testIdentityId}`)
        .set('Authorization', `Bearer ${API_KEY}`)
        .expect(200);

      expect(response.body.success).toBe(true);
      expect(response.body.data.identity).toBeDefined();
      expect(response.body.data.identity.id).toBe(testIdentityId);
      expect(response.body.data.identity.hardware_signature).toBeDefined();
      expect(response.body.data.identity.created).toBeDefined();
      
      expect(response.body.data.statistics).toBeDefined();
      expect(response.body.data.statistics.apps_used).toBeDefined();
      expect(response.body.data.statistics.total_sessions).toBeDefined();
      expect(response.body.data.statistics.total_actions).toBeDefined();
      expect(response.body.data.statistics.total_errors).toBeDefined();
      
      expect(response.body.data.apps).toBeDefined();
      expect(Array.isArray(response.body.data.apps)).toBe(true);

      // Check apps structure
      if (response.body.data.apps.length > 0) {
        const app = response.body.data.apps[0];
        expect(app.app_id).toBeDefined();
        expect(app.app_name).toBeDefined();
        expect(app.current_version).toBeDefined();
        expect(app.total_sessions).toBeDefined();
        expect(app.total_actions).toBeDefined();
        expect(app.total_errors).toBeDefined();
        expect(app.total_feedback).toBeDefined();
        expect(app.session_history).toBeDefined();
        expect(Array.isArray(app.session_history)).toBe(true);
      }
    });

    it('should support date filtering for identity analytics', async () => {
      const yesterday = new Date();
      yesterday.setDate(yesterday.getDate() - 1);

      const response = await request(app)
        .get(`/api/v1/analytics/identities/${testIdentityId}?date_from=${yesterday.toISOString()}`)
        .set('Authorization', `Bearer ${API_KEY}`)
        .expect(200);

      expect(response.body.success).toBe(true);
      expect(response.body.data.identity.id).toBe(testIdentityId);
    });

    it('should return 404 for non-existent identity', async () => {
      const fakeUuid = '12345678-1234-1234-1234-123456789abc';
      
      const response = await request(app)
        .get(`/api/v1/analytics/identities/${fakeUuid}`)
        .set('Authorization', `Bearer ${API_KEY}`)
        .expect(404);

      expect(response.body.success).toBe(false);
      expect(response.body.code).toBe('IDENTITY_NOT_FOUND');
    });

    it('should mask hardware signature for security', async () => {
      const response = await request(app)
        .get(`/api/v1/analytics/identities/${testIdentityId}`)
        .set('Authorization', `Bearer ${API_KEY}`)
        .expect(200);

      expect(response.body.data.identity.hardware_signature).toContain('...');
      expect(response.body.data.identity.hardware_signature.length).toBeLessThan(50);
    });
  });

  describe('GET /api/v1/analytics/actions/flow/:session_id', () => {
    it('should get action flow for specific session', async () => {
      const response = await request(app)
        .get(`/api/v1/analytics/actions/flow/${testSessionId}`)
        .set('Authorization', `Bearer ${API_KEY}`)
        .expect(200);

      expect(response.body.success).toBe(true);
      expect(response.body.data.session).toBeDefined();
      expect(response.body.data.session.id).toBe(testSessionId);
      expect(response.body.data.session.started).toBeDefined();
      expect(response.body.data.session.app_name).toBeDefined();
      expect(response.body.data.session.app_version).toBeDefined();
      
      expect(response.body.data.event_flow).toBeDefined();
      expect(Array.isArray(response.body.data.event_flow)).toBe(true);
      
      expect(response.body.data.statistics).toBeDefined();
      expect(response.body.data.statistics.total_events).toBeDefined();
      expect(response.body.data.statistics.actions).toBeDefined();
      expect(response.body.data.statistics.errors).toBeDefined();
      expect(response.body.data.statistics.feedback).toBeDefined();

      // Check event flow structure
      if (response.body.data.event_flow.length > 0) {
        const event = response.body.data.event_flow[0];
        expect(event.type).toBeDefined();
        expect(event.timestamp).toBeDefined();
        expect(event.sequence).toBeDefined();
        expect(event.time_since_start_ms).toBeDefined();
        expect(event.time_since_previous_ms).toBeDefined();
        
        // First event should have 0 time since previous
        if (event.sequence === 1) {
          expect(event.time_since_previous_ms).toBe(0);
        }
      }
    });

    it('should return 404 for non-existent session', async () => {
      const fakeUuid = '12345678-1234-1234-1234-123456789abc';
      
      const response = await request(app)
        .get(`/api/v1/analytics/actions/flow/${fakeUuid}`)
        .set('Authorization', `Bearer ${API_KEY}`)
        .expect(404);

      expect(response.body.success).toBe(false);
      expect(response.body.code).toBe('SESSION_NOT_FOUND');
    });

    it('should handle session with no events', async () => {
      // Create a session with no actions/errors/feedback
      const emptySessionResponse = await request(app)
        .post('/api/v1/sessions/start')
        .set('Authorization', `Bearer ${API_KEY}`)
        .send({
          identity: 'test-device-analytics-empty',
          app_name: 'EmptyAnalyticsApp',
          app_version: '1.0.0'
        });

      const emptySessionId = emptySessionResponse.body.data.session_id;

      const response = await request(app)
        .get(`/api/v1/analytics/actions/flow/${emptySessionId}`)
        .set('Authorization', `Bearer ${API_KEY}`)
        .expect(200);

      expect(response.body.success).toBe(true);
      expect(response.body.data.event_flow).toHaveLength(0);
      expect(response.body.data.statistics.total_events).toBe(0);
      expect(response.body.data.statistics.actions).toBe(0);
      expect(response.body.data.statistics.errors).toBe(0);
      expect(response.body.data.statistics.feedback).toBe(0);

      // Cleanup
      await prisma.session.delete({ where: { id: emptySessionId } });
    });

    it('should sort events chronologically', async () => {
      const response = await request(app)
        .get(`/api/v1/analytics/actions/flow/${testSessionId}`)
        .set('Authorization', `Bearer ${API_KEY}`)
        .expect(200);

      const events = response.body.data.event_flow;
      
      // Check sequential ordering
      for (let i = 0; i < events.length; i++) {
        expect(events[i].sequence).toBe(i + 1);
        
        if (i > 0) {
          const prevTime = new Date(events[i - 1].timestamp).getTime();
          const currTime = new Date(events[i].timestamp).getTime();
          expect(currTime).toBeGreaterThanOrEqual(prevTime);
        }
      }
    });

    it('should calculate time differences correctly', async () => {
      const response = await request(app)
        .get(`/api/v1/analytics/actions/flow/${testSessionId}`)
        .set('Authorization', `Bearer ${API_KEY}`)
        .expect(200);

      const events = response.body.data.event_flow;
      const sessionStart = new Date(response.body.data.session.started).getTime();
      
      events.forEach((event, index) => {
        const eventTime = new Date(event.timestamp).getTime();
        
        // Check time since start
        expect(event.time_since_start_ms).toBe(eventTime - sessionStart);
        
        // Check time since previous
        if (index === 0) {
          expect(event.time_since_previous_ms).toBe(0);
        } else {
          const prevEventTime = new Date(events[index - 1].timestamp).getTime();
          expect(event.time_since_previous_ms).toBe(eventTime - prevEventTime);
        }
      });
    });
  });

  describe('GET /api/v1/analytics/overview', () => {
    it('should get dashboard overview statistics', async () => {
      const response = await request(app)
        .get('/api/v1/analytics/overview')
        .set('Authorization', `Bearer ${API_KEY}`)
        .expect(200);

      expect(response.body.success).toBe(true);
      expect(response.body.data.overview).toBeDefined();
      expect(response.body.data.overview.total_apps).toBeDefined();
      expect(response.body.data.overview.total_identities).toBeDefined();
      expect(response.body.data.overview.total_users).toBeDefined();
      expect(response.body.data.overview.total_sessions).toBeDefined();
      expect(response.body.data.overview.total_actions).toBeDefined();
      expect(response.body.data.overview.total_errors).toBeDefined();
      expect(response.body.data.overview.total_feedback).toBeDefined();
      expect(response.body.data.overview.error_rate).toBeDefined();
      
      expect(response.body.data.recent_activity).toBeDefined();
      expect(response.body.data.recent_activity.latest_sessions).toBeDefined();
      expect(Array.isArray(response.body.data.recent_activity.latest_sessions)).toBe(true);
      
      expect(response.body.data.date_range).toBeDefined();

      // Check recent sessions structure
      if (response.body.data.recent_activity.latest_sessions.length > 0) {
        const session = response.body.data.recent_activity.latest_sessions[0];
        expect(session.id).toBeDefined();
        expect(session.started).toBeDefined();
        expect(session.app_name).toBeDefined();
        expect(session.app_version).toBeDefined();
      }

      // Check that totals are non-negative numbers
      expect(response.body.data.overview.total_apps).toBeGreaterThanOrEqual(0);
      expect(response.body.data.overview.total_identities).toBeGreaterThanOrEqual(0);
      expect(response.body.data.overview.total_sessions).toBeGreaterThanOrEqual(0);
      expect(response.body.data.overview.error_rate).toBeGreaterThanOrEqual(0);
      expect(response.body.data.overview.error_rate).toBeLessThanOrEqual(100);
    });

    it('should support date filtering for overview', async () => {
      const yesterday = new Date();
      yesterday.setDate(yesterday.getDate() - 1);
      const tomorrow = new Date();
      tomorrow.setDate(tomorrow.getDate() + 1);

      const response = await request(app)
        .get(`/api/v1/analytics/overview?date_from=${yesterday.toISOString()}&date_to=${tomorrow.toISOString()}`)
        .set('Authorization', `Bearer ${API_KEY}`)
        .expect(200);

      expect(response.body.success).toBe(true);
      expect(response.body.data.date_range.from).toBe(yesterday.toISOString());
      expect(response.body.data.date_range.to).toBe(tomorrow.toISOString());
    });

    it('should calculate error rate correctly', async () => {
      const response = await request(app)
        .get('/api/v1/analytics/overview')
        .set('Authorization', `Bearer ${API_KEY}`)
        .expect(200);

      const overview = response.body.data.overview;
      
      if (overview.total_sessions > 0) {
        const expectedErrorRate = Math.round((overview.total_errors / overview.total_sessions) * 100 * 100) / 100;
        expect(overview.error_rate).toBe(expectedErrorRate);
      } else {
        expect(overview.error_rate).toBe(0);
      }
    });

    it('should limit recent sessions to 10', async () => {
      const response = await request(app)
        .get('/api/v1/analytics/overview')
        .set('Authorization', `Bearer ${API_KEY}`)
        .expect(200);

      expect(response.body.data.recent_activity.latest_sessions.length).toBeLessThanOrEqual(10);
    });

    it('should require authentication for overview', async () => {
      const response = await request(app)
        .get('/api/v1/analytics/overview')
        .expect(401);

      expect(response.body.success).toBe(false);
      expect(response.body.code).toBe('AUTH_MISSING_HEADER');
    });
  });

  describe('Analytics Performance Tests', () => {
    it('should handle concurrent analytics requests efficiently', async () => {
      const startTime = Date.now();
      
      const promises = [
        request(app).get('/api/v1/analytics/overview').set('Authorization', `Bearer ${API_KEY}`),
        request(app).get('/api/v1/analytics/apps').set('Authorization', `Bearer ${API_KEY}`),
        request(app).get(`/api/v1/analytics/apps/${testAppId}/sessions`).set('Authorization', `Bearer ${API_KEY}`),
        request(app).get(`/api/v1/analytics/apps/${testAppId}/actions`).set('Authorization', `Bearer ${API_KEY}`),
        request(app).get(`/api/v1/analytics/identities/${testIdentityId}`).set('Authorization', `Bearer ${API_KEY}`)
      ];

      const responses = await Promise.all(promises);
      const endTime = Date.now();
      
      // All requests should complete within reasonable time (5 seconds)
      expect(endTime - startTime).toBeLessThan(5000);
      
      // All responses should be successful
      responses.forEach(response => {
        expect(response.status).toBe(200);
        expect(response.body.success).toBe(true);
      });
    });

    it('should handle large date ranges efficiently', async () => {
      const oneYearAgo = new Date();
      oneYearAgo.setFullYear(oneYearAgo.getFullYear() - 1);

      const startTime = Date.now();
      
      const response = await request(app)
        .get(`/api/v1/analytics/overview?date_from=${oneYearAgo.toISOString()}`)
        .set('Authorization', `Bearer ${API_KEY}`)
        .expect(200);

      const endTime = Date.now();
      
      // Should complete within reasonable time even with large date range
      expect(endTime - startTime).toBeLessThan(3000);
      expect(response.body.success).toBe(true);
    });
  });

  describe('Analytics Data Consistency Tests', () => {
    it('should have consistent counts across different endpoints', async () => {
      // Get overview stats
      const overviewResponse = await request(app)
        .get('/api/v1/analytics/overview')
        .set('Authorization', `Bearer ${API_KEY}`);

      // Get app-specific stats
      const appResponse = await request(app)
        .get(`/api/v1/analytics/apps/${testAppId}/actions`)
        .set('Authorization', `Bearer ${API_KEY}`);

      // Get session flow
      const flowResponse = await request(app)
        .get(`/api/v1/analytics/actions/flow/${testSessionId}`)
        .set('Authorization', `Bearer ${API_KEY}`);

      expect(overviewResponse.body.success).toBe(true);
      expect(appResponse.body.success).toBe(true);
      expect(flowResponse.body.success).toBe(true);

      // Verify data consistency (flow should have events if actions exist)
      if (appResponse.body.data.total_actions > 0) {
        expect(flowResponse.body.data.statistics.total_events).toBeGreaterThan(0);
      }
    });

    it('should maintain referential integrity in analytics', async () => {
      // Get identity analytics
      const identityResponse = await request(app)
        .get(`/api/v1/analytics/identities/${testIdentityId}`)
        .set('Authorization', `Bearer ${API_KEY}`)
        .expect(200);

      const apps = identityResponse.body.data.apps;
      
      // Each app should have valid session history
      apps.forEach(app => {
        expect(app.total_sessions).toBe(app.session_history.length);
        
        app.session_history.forEach(session => {
          expect(session.id).toBeDefined();
          expect(session.started).toBeDefined();
          expect(session.app_version).toBeDefined();
        });
      });
    });
  });
});

/**
 * Helper function to create comprehensive test data
 */
async function createTestData() {
  // Create session with associated data
  const sessionResponse = await request(require('../src/server'))
    .post('/api/v1/sessions/start')
    .set('Authorization', `Bearer ${process.env.API_KEY || 'test-api-key-12345'}`)
    .send({
      identity: 'test-device-analytics-comprehensive',
      app_name: 'AnalyticsTestApp',
      app_version: '1.2.0',
      user_id: 'analyticstestuser'
    });

  testIauId = sessionResponse.body.data.iau_id;
  testSessionId = sessionResponse.body.data.session_id;
  
  // Get the created app, identity, and user IDs
  const session = await prisma.session.findUnique({
    where: { id: testSessionId },
    include: {
      iauCombination: {
        include: {
          app: true,
          identity: true,
          user: true
        }
      }
    }
  });
  
  testAppId = session.iauCombination.app.id;
  testIdentityId = session.iauCombination.identity.id;
  testUserId = session.iauCombination.user?.id;

  // Create test actions
  await request(require('../src/server'))
    .post('/api/v1/actions')
    .set('Authorization', `Bearer ${process.env.API_KEY || 'test-api-key-12345'}`)
    .send({
      iau_id: testIauId,
      session_id: testSessionId,
      category: 'Button',
      subcategory: 'Login',
      data_type: 'text',
      data_value: 'login_successful',
      data_description: 'User successfully logged in'
    });

  await request(require('../src/server'))
    .post('/api/v1/actions')
    .set('Authorization', `Bearer ${process.env.API_KEY || 'test-api-key-12345'}`)
    .send({
      iau_id: testIauId,
      session_id: testSessionId,
      category: 'Navigation',
      subcategory: 'Menu',
      data_type: 'integer',
      data_value: '5',
      data_description: 'User navigated to profile page'
    });

  // Create test application error
  const errorResponse = await request(require('../src/server'))
    .post('/api/v1/errors/application')
    .set('Authorization', `Bearer ${process.env.API_KEY || 'test-api-key-12345'}`)
    .send({
      iau_id: testIauId,
      session_id: testSessionId,
      error_description: 'Network timeout while fetching user profile',
      supporting_data: 'Request timeout after 30 seconds'
    });

  testErrorId = errorResponse.body.data.error_id;

  // Create test user feedback
  await request(require('../src/server'))
    .post('/api/v1/errors/user-feedback')
    .set('Authorization', `Bearer ${process.env.API_KEY || 'test-api-key-12345'}`)
    .send({
      iau_id: testIauId,
      session_id: testSessionId,
      category: 'Feedback',
      description: 'Great app! Love the new analytics features.'
    });

  // Create another session for more comprehensive analytics
  const session2Response = await request(require('../src/server'))
    .post('/api/v1/sessions/start')
    .set('Authorization', `Bearer ${process.env.API_KEY || 'test-api-key-12345'}`)
    .send({
      identity: 'test-device-analytics-comprehensive',
      app_name: 'AnalyticsTestApp',
      app_version: '1.2.1',
      user_id: 'analyticstestuser'
    });

  // Add some actions to the second session
  await request(require('../src/server'))
    .post('/api/v1/actions')
    .set('Authorization', `Bearer ${process.env.API_KEY || 'test-api-key-12345'}`)
    .send({
      iau_id: testIauId,
      session_id: session2Response.body.data.session_id,
      category: 'Search',
      data_type: 'text',
      data_value: 'user query',
      data_description: 'User performed search'
    });

  // End the second session to have some completed sessions
  await request(require('../src/server'))
    .post('/api/v1/sessions/end')
    .set('Authorization', `Bearer ${process.env.API_KEY || 'test-api-key-12345'}`)
    .send({
      session_id: session2Response.body.data.session_id
    });
}

/**
 * Helper function to clean up test data
 */
async function cleanupTestData() {
  // Delete in correct order due to foreign key constraints
  await prisma.action.deleteMany({
    where: {
      iauCombination: {
        OR: [
          { identity: { hardwareSignature: { startsWith: 'test-device-analytics' } } },
          { app: { appName: { startsWith: 'AnalyticsTestApp' } } },
          { app: { appName: { startsWith: 'EmptyAnalyticsApp' } } }
        ]
      }
    }
  });
  
  await prisma.applicationError.deleteMany({
    where: {
      iauCombination: {
        OR: [
          { identity: { hardwareSignature: { startsWith: 'test-device-analytics' } } },
          { app: { appName: { startsWith: 'AnalyticsTestApp' } } },
          { app: { appName: { startsWith: 'EmptyAnalyticsApp' } } }
        ]
      }
    }
  });
  
  await prisma.userFeedback.deleteMany({
    where: {
      iauCombination: {
        OR: [
          { identity: { hardwareSignature: { startsWith: 'test-device-analytics' } } },
          { app: { appName: { startsWith: 'AnalyticsTestApp' } } },
          { app: { appName: { startsWith: 'EmptyAnalyticsApp' } } }
        ]
      }
    }
  });
  
  await prisma.session.deleteMany({
    where: {
      iauCombination: {
        OR: [
          { identity: { hardwareSignature: { startsWith: 'test-device-analytics' } } },
          { app: { appName: { startsWith: 'AnalyticsTestApp' } } },
          { app: { appName: { startsWith: 'EmptyAnalyticsApp' } } }
        ]
      }
    }
  });
  
  await prisma.iauCombination.deleteMany({
    where: {
      OR: [
        { identity: { hardwareSignature: { startsWith: 'test-device-analytics' } } },
        { app: { appName: { startsWith: 'AnalyticsTestApp' } } },
        { app: { appName: { startsWith: 'EmptyAnalyticsApp' } } }
      ]
    }
  });
  
  await prisma.user.deleteMany({
    where: {
      externalId: { in: ['analyticstestuser'] }
    }
  });
  
  await prisma.app.deleteMany({
    where: {
      appName: { 
        in: ['AnalyticsTestApp', 'EmptyAnalyticsApp'] 
      }
    }
  });
  
  await prisma.identity.deleteMany({
    where: {
      hardwareSignature: { startsWith: 'test-device-analytics' }
    }
  });
}