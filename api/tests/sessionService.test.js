/**
 * Session Service Tests
 * 
 * Tests the SessionService class for session timeout, validation, and heartbeat functionality.
 */

const { PrismaClient } = require('@prisma/client');
const sessionService = require('../src/services/sessionService');
const { iauService } = require('../src/services/iauService');

const prisma = new PrismaClient({
  datasources: {
    db: {
      url: process.env.TEST_DATABASE_URL || process.env.DATABASE_URL
    }
  }
});

describe('SessionService', () => {
  let testIauId;
  let testSessionId;

  beforeAll(async () => {
    await cleanupTestData();
    
    // Create test IAU combination
    const iauResult = await iauService.findOrCreateIAU(
      'test-device-sessionservice',
      'SessionServiceTestApp',
      '1.0.0',
      'testuser'
    );
    testIauId = iauResult.iauCombination.id;
  });

  afterEach(async () => {
    // Clean up sessions between tests
    await prisma.session.deleteMany({
      where: { iauId: testIauId }
    });
  });

  afterAll(async () => {
    await cleanupTestData();
    await prisma.$disconnect();
  });

  describe('createSession', () => {
    it('should create new session with 1-hour timeout', async () => {
      const session = await sessionService.createSession(testIauId, '1.0.0');

      expect(session.id).toBeDefined();
      expect(session.iauId).toBe(testIauId);
      expect(session.sessionStart).toBeDefined();
      expect(session.sessionEnd).toBeDefined();
      expect(session.lastActivity).toBeDefined();
      expect(session.appVersion).toBe('1.0.0');
      expect(session.endReason).toBeNull();

      // Session should be set to expire in 1 hour (with small tolerance)
      const expectedEnd = new Date(session.sessionStart.getTime() + 60 * 60 * 1000);
      const timeDiff = Math.abs(session.sessionEnd.getTime() - expectedEnd.getTime());
      expect(timeDiff).toBeLessThan(1000); // Within 1 second tolerance
    });

    it('should create session without app version', async () => {
      const session = await sessionService.createSession(testIauId);

      expect(session.id).toBeDefined();
      expect(session.appVersion).toBeNull();
    });
  });

  describe('isSessionValid', () => {
    it('should return true for active session', async () => {
      const session = await sessionService.createSession(testIauId);
      
      expect(sessionService.isSessionValid(session)).toBe(true);
    });

    it('should return false for expired session', async () => {
      // Create session with past end time
      const pastTime = new Date(Date.now() - 60 * 60 * 1000); // 1 hour ago
      const expiredSession = await prisma.session.create({
        data: {
          iauId: testIauId,
          sessionStart: pastTime,
          sessionEnd: pastTime,
          lastActivity: pastTime,
          appVersion: '1.0.0'
        }
      });

      expect(sessionService.isSessionValid(expiredSession)).toBe(false);
    });

    it('should return false for null session', () => {
      expect(sessionService.isSessionValid(null)).toBe(false);
    });
  });

  describe('extendSession', () => {
    beforeEach(async () => {
      const session = await sessionService.createSession(testIauId);
      testSessionId = session.id;
    });

    it('should extend session by 1 hour', async () => {
      const originalSession = await prisma.session.findUnique({
        where: { id: testSessionId }
      });

      // Wait a moment to ensure different timestamps
      await new Promise(resolve => setTimeout(resolve, 10));

      const extendedSession = await sessionService.extendSession(testSessionId);

      expect(extendedSession.id).toBe(testSessionId);
      expect(extendedSession.sessionEnd.getTime()).toBeGreaterThan(originalSession.sessionEnd.getTime());
      expect(extendedSession.lastActivity.getTime()).toBeGreaterThan(originalSession.lastActivity.getTime());
      expect(extendedSession.endReason).toBeNull();

      // Should be extended by approximately 1 hour from now
      const now = new Date();
      const expectedEnd = new Date(now.getTime() + 60 * 60 * 1000);
      const timeDiff = Math.abs(extendedSession.sessionEnd.getTime() - expectedEnd.getTime());
      expect(timeDiff).toBeLessThan(2000); // Within 2 seconds tolerance
    });
  });

  describe('validateAndExtendSession', () => {
    beforeEach(async () => {
      const session = await sessionService.createSession(testIauId);
      testSessionId = session.id;
    });

    it('should validate and extend valid session', async () => {
      const result = await sessionService.validateAndExtendSession(testSessionId, testIauId);

      expect(result.valid).toBe(true);
      expect(result.session).toBeDefined();
      expect(result.session.id).toBe(testSessionId);
      expect(result.error).toBeUndefined();
    });

    it('should return error for non-existent session', async () => {
      const fakeSessionId = '12345678-1234-1234-1234-123456789abc';
      
      const result = await sessionService.validateAndExtendSession(fakeSessionId, testIauId);

      expect(result.valid).toBe(false);
      expect(result.session).toBeUndefined();
      expect(result.error).toBeDefined();
      expect(result.error.code).toBe('SESSION_NOT_FOUND');
      expect(result.error.session_id).toBe(fakeSessionId);
    });

    it('should return error for IAU mismatch', async () => {
      const fakeIauId = '12345678-1234-1234-1234-123456789abc';
      
      const result = await sessionService.validateAndExtendSession(testSessionId, fakeIauId);

      expect(result.valid).toBe(false);
      expect(result.error).toBeDefined();
      expect(result.error.code).toBe('SESSION_IAU_MISMATCH');
      expect(result.error.session_id).toBe(testSessionId);
      expect(result.error.session_iau_id).toBe(testIauId);
      expect(result.error.provided_iau_id).toBe(fakeIauId);
    });

    it('should handle expired session', async () => {
      // Create expired session
      const pastTime = new Date(Date.now() - 60 * 60 * 1000);
      const expiredSession = await prisma.session.create({
        data: {
          iauId: testIauId,
          sessionStart: pastTime,
          sessionEnd: pastTime,
          lastActivity: pastTime,
          appVersion: '1.0.0'
        }
      });

      const result = await sessionService.validateAndExtendSession(expiredSession.id, testIauId);

      expect(result.valid).toBe(false);
      expect(result.error).toBeDefined();
      expect(result.error.code).toBe('SESSION_EXPIRED');
      expect(result.error.suggested_action).toBe('Create a new session to continue logging telemetry');

      // Session should be marked as timed out
      const updatedSession = await prisma.session.findUnique({
        where: { id: expiredSession.id }
      });
      expect(updatedSession.endReason).toBe('ACTIVITY_TIMEOUT');
    });
  });

  describe('closeSessionExplicitly', () => {
    beforeEach(async () => {
      const session = await sessionService.createSession(testIauId);
      testSessionId = session.id;
    });

    it('should close session explicitly', async () => {
      const result = await sessionService.closeSessionExplicitly(testSessionId);

      expect(result.session).toBeDefined();
      expect(result.session.id).toBe(testSessionId);
      expect(result.session.endReason).toBe('EXPLICIT_CLOSE');
      expect(result.duration_ms).toBeGreaterThan(0);

      // Session end time should be updated to now
      const now = new Date();
      const timeDiff = Math.abs(result.session.sessionEnd.getTime() - now.getTime());
      expect(timeDiff).toBeLessThan(1000); // Within 1 second
    });

    it('should throw error for non-existent session', async () => {
      const fakeSessionId = '12345678-1234-1234-1234-123456789abc';
      
      await expect(
        sessionService.closeSessionExplicitly(fakeSessionId)
      ).rejects.toThrow('Session not found');
    });
  });

  describe('handleExpiredSessionWithReplacement', () => {
    beforeEach(async () => {
      const session = await sessionService.createSession(testIauId);
      testSessionId = session.id;
    });

    it('should replace expired session with new one', async () => {
      const result = await sessionService.handleExpiredSessionWithReplacement(
        testSessionId, 
        testIauId, 
        '1.1.0'
      );

      expect(result.new_session).toBeDefined();
      expect(result.new_session.id).not.toBe(testSessionId);
      expect(result.new_session.iauId).toBe(testIauId);
      expect(result.new_session.appVersion).toBe('1.1.0');
      expect(result.old_session_id).toBe(testSessionId);

      // Old session should be marked as replaced
      const oldSession = await prisma.session.findUnique({
        where: { id: testSessionId }
      });
      expect(oldSession.endReason).toBe('SESSION_REPLACED');
    });
  });

  describe('getSessionHealthMetrics', () => {
    beforeEach(async () => {
      // Create various test sessions for metrics
      await Promise.all([
        // Active session
        sessionService.createSession(testIauId, '1.0.0'),
        
        // Expired session (simulate by creating with past time)
        prisma.session.create({
          data: {
            iauId: testIauId,
            sessionStart: new Date(Date.now() - 25 * 60 * 60 * 1000),
            sessionEnd: new Date(Date.now() - 24 * 60 * 60 * 1000),
            lastActivity: new Date(Date.now() - 24 * 60 * 60 * 1000),
            appVersion: '1.0.0',
            endReason: 'ACTIVITY_TIMEOUT'
          }
        }),
        
        // Another expired session
        prisma.session.create({
          data: {
            iauId: testIauId,
            sessionStart: new Date(Date.now() - 23 * 60 * 60 * 1000),
            sessionEnd: new Date(Date.now() - 22 * 60 * 60 * 1000),
            lastActivity: new Date(Date.now() - 22 * 60 * 60 * 1000),
            appVersion: '1.0.0',
            endReason: 'SESSION_REPLACED'
          }
        })
      ]);
    });

    it('should return session health metrics', async () => {
      const metrics = await sessionService.getSessionHealthMetrics();

      expect(metrics).toBeDefined();
      expect(typeof metrics.active_sessions).toBe('number');
      expect(typeof metrics.expired_last_24h).toBe('number');
      expect(typeof metrics.total_sessions).toBe('number');
      expect(typeof metrics.timeout_rate).toBe('number');

      expect(metrics.active_sessions).toBeGreaterThanOrEqual(1);
      expect(metrics.expired_last_24h).toBeGreaterThanOrEqual(2);
      expect(metrics.total_sessions).toBeGreaterThanOrEqual(3);
      expect(metrics.timeout_rate).toBeGreaterThanOrEqual(0);
      expect(metrics.timeout_rate).toBeLessThanOrEqual(100);
    });
  });
});

/**
 * Helper function to clean up test data
 */
async function cleanupTestData() {
  // Delete sessions first
  await prisma.session.deleteMany({
    where: {
      iauCombination: {
        OR: [
          { identity: { hardwareSignature: 'test-device-sessionservice' } },
          { app: { appName: 'SessionServiceTestApp' } }
        ]
      }
    }
  });

  // Delete IAU combinations
  await prisma.iauCombination.deleteMany({
    where: {
      OR: [
        { identity: { hardwareSignature: 'test-device-sessionservice' } },
        { app: { appName: 'SessionServiceTestApp' } }
      ]
    }
  });

  // Delete users, apps, identities
  await prisma.user.deleteMany({
    where: { externalId: 'testuser' }
  });

  await prisma.app.deleteMany({
    where: { appName: 'SessionServiceTestApp' }
  });

  await prisma.identity.deleteMany({
    where: { hardwareSignature: 'test-device-sessionservice' }
  });
}