import dotenv from 'dotenv';

// Load test environment variables
dotenv.config({ path: '.env.test' });

// Set test-specific environment variables
process.env.NODE_ENV = 'test';
process.env.LOG_LEVEL = 'error'; // Reduce logging during tests
process.env.DATABASE_URL = process.env.TEST_DATABASE_URL || 'postgresql://test:test@localhost:5432/test_telemetry_db';

// Mock console methods if needed for cleaner test output
const originalConsoleError = console.error;
const originalConsoleWarn = console.warn;

beforeAll(() => {
  // Suppress console output during tests unless specifically needed
  if (process.env.SUPPRESS_TEST_LOGS !== 'false') {
    console.error = jest.fn();
    console.warn = jest.fn();
  }
});

afterAll(() => {
  // Restore console methods
  console.error = originalConsoleError;
  console.warn = originalConsoleWarn;
});

// Global test utilities
global.testUtils = {
  // Generate valid test UUIDs
  generateTestUUID: () => '123e4567-e89b-12d3-a456-426614174000',
  
  // Generate test date range
  generateTestDateRange: (daysBetween = 1) => {
    const startDate = new Date('2024-01-01T00:00:00.000Z');
    const endDate = new Date(startDate);
    endDate.setDate(endDate.getDate() + daysBetween);
    
    return {
      start_date: startDate.toISOString(),
      end_date: endDate.toISOString()
    };
  },
  
  // Generate test API key
  generateTestApiKey: (suffix = '1234567890abcdef1234567890abcdef') => {
    return `test-key-${suffix}`;
  },
  
  // Create mock MCP request
  createMockMCPRequest: (token = null, params = {}) => ({
    meta: token ? { authorization: `Bearer ${token}` } : {},
    params
  })
};