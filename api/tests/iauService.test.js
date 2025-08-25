/**
 * IAU Service Tests
 * 
 * Tests the complex Identity-App-User business logic implementation.
 * Covers all scenarios specified in REQUIREMENTS.md.
 */

const { PrismaClient } = require('@prisma/client');
const { iauService } = require('../src/services/iauService');

// Use test database
const prisma = new PrismaClient({
  datasources: {
    db: {
      url: process.env.TEST_DATABASE_URL || process.env.DATABASE_URL
    }
  }
});

describe('IAU Service', () => {
  
  beforeAll(async () => {
    // Clean up any existing test data
    await cleanupTestData();
  });
  
  afterEach(async () => {
    // Clean up after each test
    await cleanupTestData();
  });
  
  afterAll(async () => {
    await cleanupTestData();
    await prisma.$disconnect();
  });
  
  describe('Basic IAU Creation', () => {
    it('should create new identity, app, and user when all are new', async () => {
      const result = await iauService.findOrCreateIAU(
        'test-hardware-signature-1',
        'TestApp1',
        '1.0.0',
        'user123'
      );
      
      expect(result.identity).toBeDefined();
      expect(result.identity.hardwareSignature).toBe('test-hardware-signature-1');
      
      expect(result.app).toBeDefined();
      expect(result.app.appName).toBe('TestApp1');
      
      expect(result.user).toBeDefined();
      expect(result.user.externalId).toBe('user123');
      
      expect(result.iauCombination).toBeDefined();
      expect(result.iauCombination.currentVersion).toBe('1.0.0');
      expect(result.iauCombination.identityId).toBe(result.identity.id);
      expect(result.iauCombination.appId).toBe(result.app.id);
      expect(result.iauCombination.userId).toBe(result.user.id);
    });
    
    it('should create IAU without user when user_id is null', async () => {
      const result = await iauService.findOrCreateIAU(
        'test-hardware-signature-2',
        'TestApp2',
        '2.0.0',
        null
      );
      
      expect(result.identity).toBeDefined();
      expect(result.app).toBeDefined();
      expect(result.user).toBeNull();
      
      expect(result.iauCombination.userId).toBeNull();
      expect(result.iauCombination.currentVersion).toBe('2.0.0');
    });
  });
  
  describe('IAU Business Logic Scenarios', () => {
    it('should update version for existing Identity + App combination', async () => {
      // First call - create initial IAU
      const result1 = await iauService.findOrCreateIAU(
        'test-hardware-signature-3',
        'TestApp3',
        '1.0.0',
        'user456'
      );
      
      const initialIauId = result1.iauCombination.id;
      
      // Second call - same Identity + App, newer version
      const result2 = await iauService.findOrCreateIAU(
        'test-hardware-signature-3',
        'TestApp3',
        '1.1.0',
        'user456'
      );
      
      // Should be the same IAU record, just updated
      expect(result2.iauCombination.id).toBe(initialIauId);
      expect(result2.iauCombination.currentVersion).toBe('1.1.0');
    });
    
    it('should update IAU record when user is added to Identity + App without user', async () => {
      // First call - create IAU without user
      const result1 = await iauService.findOrCreateIAU(
        'test-hardware-signature-4',
        'TestApp4',
        '1.0.0',
        null
      );
      
      expect(result1.iauCombination.userId).toBeNull();
      const initialIauId = result1.iauCombination.id;
      
      // Second call - same Identity + App, but now with user
      const result2 = await iauService.findOrCreateIAU(
        'test-hardware-signature-4',
        'TestApp4',
        '1.1.0',
        'user789'
      );
      
      // Should update the existing record to include the user
      expect(result2.iauCombination.id).toBe(initialIauId);
      expect(result2.iauCombination.userId).toBe(result2.user.id);
      expect(result2.iauCombination.currentVersion).toBe('1.1.0');
    });
    
    it('should create new IAU when Identity + App has different user', async () => {
      // First call - create IAU with user1
      const result1 = await iauService.findOrCreateIAU(
        'test-hardware-signature-5',
        'TestApp5',
        '1.0.0',
        'user1'
      );
      
      const firstIauId = result1.iauCombination.id;
      
      // Second call - same Identity + App, but different user
      const result2 = await iauService.findOrCreateIAU(
        'test-hardware-signature-5',
        'TestApp5',
        '1.0.0',
        'user2'
      );
      
      // Should create a new IAU record for the different user
      expect(result2.iauCombination.id).not.toBe(firstIauId);
      expect(result2.user.externalId).toBe('user2');
    });
    
    it('should handle complex scenario: IAU1 with user, then no user, then different user', async () => {
      const hardwareSignature = 'test-hardware-signature-complex';
      const appName = 'ComplexTestApp';
      
      // Step 1: Create IAU with user1
      const result1 = await iauService.findOrCreateIAU(
        hardwareSignature,
        appName,
        '1.0.0',
        'user1'
      );
      
      const iau1Id = result1.iauCombination.id;
      
      // Step 2: Same Identity + App, no user (should create IAU2)
      const result2 = await iauService.findOrCreateIAU(
        hardwareSignature,
        appName,
        '1.1.0',
        null
      );
      
      // Should update IAU1 (existing IAU gets version update)
      expect(result2.iauCombination.id).toBe(iau1Id);
      expect(result2.iauCombination.currentVersion).toBe('1.1.0');
      
      // Step 3: Same Identity + App with user2 (should create new IAU)
      const result3 = await iauService.findOrCreateIAU(
        hardwareSignature,
        appName,
        '1.2.0',
        'user2'
      );
      
      // Should create new IAU for user2
      expect(result3.iauCombination.id).not.toBe(iau1Id);
      expect(result3.user.externalId).toBe('user2');
      expect(result3.iauCombination.currentVersion).toBe('1.2.0');
    });
  });
  
  describe('Reuse Existing Entities', () => {
    it('should reuse existing identity across different apps', async () => {
      const hardwareSignature = 'reusable-hardware-signature';
      
      // Create first IAU
      const result1 = await iauService.findOrCreateIAU(
        hardwareSignature,
        'App1',
        '1.0.0',
        'user1'
      );
      
      // Create second IAU with same identity, different app
      const result2 = await iauService.findOrCreateIAU(
        hardwareSignature,
        'App2',
        '2.0.0',
        'user2'
      );
      
      // Should reuse the same identity
      expect(result2.identity.id).toBe(result1.identity.id);
      expect(result2.app.id).not.toBe(result1.app.id); // Different apps
      expect(result2.iauCombination.id).not.toBe(result1.iauCombination.id); // Different IAUs
    });
    
    it('should reuse existing user across different identities', async () => {
      const userId = 'reusable-user-id';
      
      // Create first IAU
      const result1 = await iauService.findOrCreateIAU(
        'identity1',
        'TestApp',
        '1.0.0',
        userId
      );
      
      // Create second IAU with same user, different identity
      const result2 = await iauService.findOrCreateIAU(
        'identity2',
        'TestApp',
        '1.0.0',
        userId
      );
      
      // Should reuse the same user
      expect(result2.user.id).toBe(result1.user.id);
      expect(result2.user.externalId).toBe(userId);
      expect(result2.identity.id).not.toBe(result1.identity.id); // Different identities
    });
  });
  
  describe('Validation and Error Handling', () => {
    it('should validate IAU exists', async () => {
      const result = await iauService.findOrCreateIAU(
        'test-validation-signature',
        'ValidationApp',
        '1.0.0',
        'validationuser'
      );
      
      // Should successfully validate existing IAU
      const validated = await iauService.validateIAUExists(result.iauCombination.id);
      expect(validated.id).toBe(result.iauCombination.id);
    });
    
    it('should throw error for non-existent IAU', async () => {
      const fakeUuid = '12345678-1234-1234-1234-123456789abc';
      
      await expect(
        iauService.validateIAUExists(fakeUuid)
      ).rejects.toThrow('IAU combination not found');
    });
  });
  
  describe('Analytics Support', () => {
    it('should retrieve IAU combinations with filters', async () => {
      // Create test data
      const result1 = await iauService.findOrCreateIAU(
        'analytics-test-1',
        'AnalyticsApp',
        '1.0.0',
        'analyticsuser'
      );
      
      const result2 = await iauService.findOrCreateIAU(
        'analytics-test-2',
        'AnalyticsApp',
        '1.0.0',
        'analyticsuser'
      );
      
      // Get IAU combinations for the app
      const combinations = await iauService.getIAUCombinations({
        appId: result1.app.id
      });
      
      expect(combinations).toHaveLength(2);
      expect(combinations[0].app.appName).toBe('AnalyticsApp');
      expect(combinations[1].app.appName).toBe('AnalyticsApp');
    });
  });
});

/**
 * Helper function to clean up test data
 */
async function cleanupTestData() {
  // Delete in correct order due to foreign key constraints
  await prisma.userFeedback.deleteMany({
    where: {
      iauCombination: {
        OR: [
          { identity: { hardwareSignature: { startsWith: 'test-' } } },
          { identity: { hardwareSignature: { startsWith: 'reusable-' } } },
          { identity: { hardwareSignature: { startsWith: 'analytics-' } } }
        ]
      }
    }
  });
  
  await prisma.applicationError.deleteMany({
    where: {
      iauCombination: {
        OR: [
          { identity: { hardwareSignature: { startsWith: 'test-' } } },
          { identity: { hardwareSignature: { startsWith: 'reusable-' } } },
          { identity: { hardwareSignature: { startsWith: 'analytics-' } } }
        ]
      }
    }
  });
  
  await prisma.action.deleteMany({
    where: {
      iauCombination: {
        OR: [
          { identity: { hardwareSignature: { startsWith: 'test-' } } },
          { identity: { hardwareSignature: { startsWith: 'reusable-' } } },
          { identity: { hardwareSignature: { startsWith: 'analytics-' } } }
        ]
      }
    }
  });
  
  await prisma.session.deleteMany({
    where: {
      iauCombination: {
        OR: [
          { identity: { hardwareSignature: { startsWith: 'test-' } } },
          { identity: { hardwareSignature: { startsWith: 'reusable-' } } },
          { identity: { hardwareSignature: { startsWith: 'analytics-' } } }
        ]
      }
    }
  });
  
  await prisma.iauCombination.deleteMany({
    where: {
      OR: [
        { identity: { hardwareSignature: { startsWith: 'test-' } } },
        { identity: { hardwareSignature: { startsWith: 'reusable-' } } },
        { identity: { hardwareSignature: { startsWith: 'analytics-' } } }
      ]
    }
  });
  
  await prisma.user.deleteMany({
    where: {
      externalId: { in: ['user123', 'user456', 'user789', 'user1', 'user2', 'reusable-user-id', 'validationuser', 'analyticsuser'] }
    }
  });
  
  await prisma.app.deleteMany({
    where: {
      appName: { startsWith: 'Test' }
    }
  });
  
  await prisma.app.deleteMany({
    where: {
      appName: { in: ['ComplexTestApp', 'App1', 'App2', 'ValidationApp', 'AnalyticsApp'] }
    }
  });
  
  await prisma.identity.deleteMany({
    where: {
      OR: [
        { hardwareSignature: { startsWith: 'test-' } },
        { hardwareSignature: { startsWith: 'reusable-' } },
        { hardwareSignature: { startsWith: 'analytics-' } },
        { hardwareSignature: { in: ['identity1', 'identity2'] } }
      ]
    }
  });
}