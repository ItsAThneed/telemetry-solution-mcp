/**
 * Jest Test Setup
 * 
 * Global test setup and configuration for the Telemetry Logger API tests.
 */

const dotenv = require('dotenv');

// Load environment variables for testing
dotenv.config({ path: '.env.test' });

// Fallback to regular .env if .env.test doesn't exist
if (!process.env.DATABASE_URL) {
  dotenv.config();
}

// Set test environment variables
process.env.NODE_ENV = 'test';
process.env.API_KEY = process.env.TEST_API_KEY || 'test-api-key-12345';

// Suppress console output during tests unless explicitly requested
if (!process.env.VERBOSE_TESTS) {
  const originalConsoleError = console.error;
  const originalConsoleWarn = console.warn;
  const originalConsoleLog = console.log;
  
  console.error = (...args) => {
    // Only show actual errors, not expected ones
    if (!args[0]?.includes?.('Expected error') && !args[0]?.includes?.('Test error')) {
      originalConsoleError(...args);
    }
  };
  
  console.warn = (...args) => {
    // Show warnings in tests only if they're important
    if (args[0]?.includes?.('API key') || args[0]?.includes?.('Security')) {
      originalConsoleWarn(...args);
    }
  };
  
  console.log = (...args) => {
    // Suppress most logs during tests
    if (args[0]?.includes?.('Test:') || process.env.DEBUG_TESTS) {
      originalConsoleLog(...args);
    }
  };
}

// Global test timeout
jest.setTimeout(30000);

// Handle unhandled promise rejections
process.on('unhandledRejection', (reason, promise) => {
  console.error('Unhandled Rejection at:', promise, 'reason:', reason);
  // Don't exit in tests - let Jest handle it
});

// Global teardown
afterAll(async () => {
  // Give time for async operations to complete
  await new Promise(resolve => setTimeout(resolve, 1000));
});