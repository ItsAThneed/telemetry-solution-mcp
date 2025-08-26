/**
 * Middleware Tests
 * 
 * Tests all middleware components including error handling, request logging,
 * and authentication middleware.
 */

const request = require('supertest');
const express = require('express');
const { PrismaClient } = require('@prisma/client');
const { errorHandler, asyncErrorHandler, createError, validationError } = require('../src/middleware/errorHandler');
const { requestLogger, performanceLogger, sanitizeRequestBody } = require('../src/middleware/requestLogger');
const auth = require('../src/middleware/auth');

// Create test app for middleware testing
const createTestApp = () => {
  const app = express();
  app.use(express.json());
  app.use(requestLogger);
  return app;
};

describe('Middleware Tests', () => {
  let consoleSpy;
  
  beforeEach(() => {
    // Spy on console methods to test logging
    consoleSpy = {
      log: jest.spyOn(console, 'log').mockImplementation(() => {}),
      error: jest.spyOn(console, 'error').mockImplementation(() => {}),
      warn: jest.spyOn(console, 'warn').mockImplementation(() => {})
    };
  });
  
  afterEach(() => {
    // Restore console methods
    Object.values(consoleSpy).forEach(spy => spy.mockRestore());
  });

  describe('Error Handler Middleware', () => {
    let app;
    
    beforeEach(() => {
      app = express();
      app.use(express.json());
    });

    it('should handle generic errors with default 500 status', async () => {
      app.get('/test-error', (req, res, next) => {
        next(new Error('Generic test error'));
      });
      app.use(errorHandler);

      const response = await request(app)
        .get('/test-error')
        .expect(500);

      expect(response.body.success).toBe(false);
      expect(response.body.error).toBe('Internal server error');
      expect(response.body.code).toBe('INTERNAL_ERROR');
      expect(response.body.timestamp).toBeDefined();
      expect(response.body.requestId).toBeDefined();
    });

    it('should handle validation errors with 400 status', async () => {
      app.get('/validation-error', (req, res, next) => {
        const error = new Error('Validation failed');
        error.name = 'ValidationError';
        error.details = { field: 'email', message: 'Invalid email format' };
        next(error);
      });
      app.use(errorHandler);

      const response = await request(app)
        .get('/validation-error')
        .expect(400);

      expect(response.body.success).toBe(false);
      expect(response.body.error).toBe('Request validation failed');
      expect(response.body.code).toBe('VALIDATION_ERROR');
      expect(response.body.details).toEqual({ field: 'email', message: 'Invalid email format' });
    });

    it('should handle Prisma known request errors', async () => {
      app.get('/prisma-duplicate', (req, res, next) => {
        const error = new Error('Unique constraint failed');
        error.name = 'PrismaClientKnownRequestError';
        error.code = 'P2002';
        next(error);
      });
      app.use(errorHandler);

      const response = await request(app)
        .get('/prisma-duplicate')
        .expect(400);

      expect(response.body.success).toBe(false);
      expect(response.body.error).toBe('Duplicate entry - record already exists');
      expect(response.body.code).toBe('DUPLICATE_ENTRY');
    });

    it('should handle Prisma record not found errors', async () => {
      app.get('/prisma-not-found', (req, res, next) => {
        const error = new Error('Record to update not found');
        error.name = 'PrismaClientKnownRequestError';
        error.code = 'P2025';
        next(error);
      });
      app.use(errorHandler);

      const response = await request(app)
        .get('/prisma-not-found')
        .expect(400);

      expect(response.body.success).toBe(false);
      expect(response.body.error).toBe('Record not found');
      expect(response.body.code).toBe('NOT_FOUND');
    });

    it('should handle Prisma validation errors', async () => {
      app.get('/prisma-validation', (req, res, next) => {
        const error = new Error('Argument id is missing');
        error.name = 'PrismaClientValidationError';
        next(error);
      });
      app.use(errorHandler);

      const response = await request(app)
        .get('/prisma-validation')
        .expect(400);

      expect(response.body.success).toBe(false);
      expect(response.body.error).toBe('Invalid data provided');
      expect(response.body.code).toBe('INVALID_DATA');
    });

    it('should handle HTTP errors with custom status codes', async () => {
      app.get('/custom-error', (req, res, next) => {
        const error = new Error('Unauthorized access');
        error.statusCode = 401;
        error.code = 'UNAUTHORIZED';
        next(error);
      });
      app.use(errorHandler);

      const response = await request(app)
        .get('/custom-error')
        .expect(401);

      expect(response.body.success).toBe(false);
      expect(response.body.error).toBe('Unauthorized access');
      expect(response.body.code).toBe('UNAUTHORIZED');
    });

    it('should include stack trace in development mode', async () => {
      const originalEnv = process.env.NODE_ENV;
      process.env.NODE_ENV = 'development';

      app.get('/dev-error', (req, res, next) => {
        next(new Error('Development error'));
      });
      app.use(errorHandler);

      const response = await request(app)
        .get('/dev-error')
        .expect(500);

      expect(response.body.stack).toBeDefined();
      expect(response.body.stack).toContain('Error: Development error');

      process.env.NODE_ENV = originalEnv;
    });

    it('should not include stack trace in production mode', async () => {
      const originalEnv = process.env.NODE_ENV;
      process.env.NODE_ENV = 'production';

      app.get('/prod-error', (req, res, next) => {
        next(new Error('Production error'));
      });
      app.use(errorHandler);

      const response = await request(app)
        .get('/prod-error')
        .expect(500);

      expect(response.body.stack).toBeUndefined();

      process.env.NODE_ENV = originalEnv;
    });

    it('should log detailed error information', async () => {
      app.post('/logged-error', (req, res, next) => {
        next(new Error('Test error for logging'));
      });
      app.use(errorHandler);

      await request(app)
        .post('/logged-error')
        .send({ test: 'data' })
        .expect(500);

      expect(consoleSpy.error).toHaveBeenCalledWith(
        '🚨 API Error:',
        expect.objectContaining({
          message: 'Test error for logging',
          url: '/logged-error',
          method: 'POST',
          body: { test: 'data' }
        })
      );
    });
  });

  describe('Async Error Handler', () => {
    it('should catch promise rejections from async handlers', async () => {
      const app = express();
      
      app.get('/async-error', asyncErrorHandler(async (req, res) => {
        throw new Error('Async error');
      }));
      app.use(errorHandler);

      const response = await request(app)
        .get('/async-error')
        .expect(500);

      expect(response.body.success).toBe(false);
      expect(response.body.error).toBe('Internal server error');
    });

    it('should handle successful async operations', async () => {
      const app = express();
      
      app.get('/async-success', asyncErrorHandler(async (req, res) => {
        res.json({ success: true, message: 'Async success' });
      }));

      const response = await request(app)
        .get('/async-success')
        .expect(200);

      expect(response.body.success).toBe(true);
      expect(response.body.message).toBe('Async success');
    });

    it('should handle async promise rejections', async () => {
      const app = express();
      
      app.get('/async-rejection', asyncErrorHandler(async (req, res) => {
        return Promise.reject(new Error('Promise rejection'));
      }));
      app.use(errorHandler);

      const response = await request(app)
        .get('/async-rejection')
        .expect(500);

      expect(response.body.success).toBe(false);
    });
  });

  describe('Error Creation Utilities', () => {
    it('should create custom errors with createError', () => {
      const error = createError('Custom message', 422, 'CUSTOM_ERROR', { extra: 'data' });

      expect(error).toBeInstanceOf(Error);
      expect(error.message).toBe('Custom message');
      expect(error.statusCode).toBe(422);
      expect(error.code).toBe('CUSTOM_ERROR');
      expect(error.details).toEqual({ extra: 'data' });
    });

    it('should create validation errors with validationError', () => {
      const error = validationError('email', 'Invalid email format', 'not-an-email');

      expect(error).toBeInstanceOf(Error);
      expect(error.message).toBe('Validation failed for field: email');
      expect(error.statusCode).toBe(400);
      expect(error.code).toBe('VALIDATION_ERROR');
      expect(error.details).toEqual({
        field: 'email',
        message: 'Invalid email format',
        value: 'not-an-email'
      });
    });

    it('should create validation errors without value', () => {
      const error = validationError('name', 'Name is required');

      expect(error.details).toEqual({
        field: 'name',
        message: 'Name is required'
      });
    });
  });

  describe('Request Logger Middleware', () => {
    let app;

    beforeEach(() => {
      app = createTestApp();
    });

    it('should log incoming requests', async () => {
      app.get('/test-logging', (req, res) => {
        res.json({ message: 'test response' });
      });

      await request(app)
        .get('/test-logging')
        .set('User-Agent', 'test-agent')
        .expect(200);

      expect(consoleSpy.log).toHaveBeenCalledWith(
        '📥 GET /test-logging',
        expect.objectContaining({
          requestId: expect.any(String),
          userAgent: 'test-agent',
          timestamp: expect.any(String)
        })
      );
    });

    it('should log outgoing responses with timing', async () => {
      app.get('/test-response', (req, res) => {
        res.json({ message: 'response' });
      });

      await request(app)
        .get('/test-response')
        .expect(200);

      expect(consoleSpy.log).toHaveBeenCalledWith(
        '📤 GET /test-response - 200',
        expect.objectContaining({
          requestId: expect.any(String),
          statusCode: 200,
          duration: expect.stringMatching(/\d+ms/),
          responseSize: expect.any(Number),
          timestamp: expect.any(String)
        })
      );
    });

    it('should add unique request IDs', async () => {
      app.get('/test-id', (req, res) => {
        res.json({ requestId: req.id });
      });

      const response = await request(app)
        .get('/test-id')
        .expect(200);

      expect(response.body.requestId).toBeDefined();
      expect(response.headers['x-request-id']).toBe(response.body.requestId);
    });

    it('should use existing X-Request-ID header if provided', async () => {
      const customId = 'custom-request-id';
      
      app.get('/test-custom-id', (req, res) => {
        res.json({ requestId: req.id });
      });

      const response = await request(app)
        .get('/test-custom-id')
        .set('X-Request-ID', customId)
        .expect(200);

      expect(response.body.requestId).toBe(customId);
      expect(response.headers['x-request-id']).toBe(customId);
    });

    it('should skip health check logging in production', async () => {
      const originalEnv = process.env.NODE_ENV;
      process.env.NODE_ENV = 'production';

      app.get('/health', (req, res) => {
        res.json({ status: 'healthy' });
      });

      await request(app)
        .get('/health')
        .expect(200);

      // Should not log health check requests in production
      const logCalls = consoleSpy.log.mock.calls.filter(call => 
        call[0] && call[0].includes('GET /health')
      );
      expect(logCalls).toHaveLength(0);

      process.env.NODE_ENV = originalEnv;
    });

    it('should log request body in development mode', async () => {
      const originalEnv = process.env.NODE_ENV;
      process.env.NODE_ENV = 'development';

      app.post('/test-body', (req, res) => {
        res.json({ received: req.body });
      });

      await request(app)
        .post('/test-body')
        .send({ test: 'data', password: 'secret' })
        .expect(200);

      expect(consoleSpy.log).toHaveBeenCalledWith(
        '📝 Request Body:',
        expect.objectContaining({
          test: 'data',
          password: '***REDACTED***'
        })
      );

      process.env.NODE_ENV = originalEnv;
    });

    it('should log error responses in development mode', async () => {
      const originalEnv = process.env.NODE_ENV;
      process.env.NODE_ENV = 'development';

      app.get('/test-error-response', (req, res) => {
        res.status(400).json({ success: false, error: 'Bad request' });
      });

      await request(app)
        .get('/test-error-response')
        .expect(400);

      expect(consoleSpy.log).toHaveBeenCalledWith(
        '❌ Error Response:',
        expect.objectContaining({
          success: false,
          error: 'Bad request'
        })
      );

      process.env.NODE_ENV = originalEnv;
    });
  });

  describe('Request Body Sanitization', () => {
    it('should redact sensitive fields', () => {
      const body = {
        username: 'testuser',
        password: 'secretpassword',
        api_key: 'secret-api-key',
        token: 'bearer-token',
        data: {
          nested_secret: 'hidden',
          normal_field: 'visible'
        }
      };

      const sanitized = sanitizeRequestBody(body);

      expect(sanitized).toEqual({
        username: 'testuser',
        password: '***REDACTED***',
        api_key: '***REDACTED***',
        token: '***REDACTED***',
        data: {
          nested_secret: '***REDACTED***',
          normal_field: 'visible'
        }
      });
    });

    it('should handle arrays and complex nested objects', () => {
      const body = {
        items: [
          { name: 'item1', secret_key: 'hidden1' },
          { name: 'item2', authorization: 'hidden2' }
        ],
        metadata: {
          level1: {
            level2: {
              credential: 'deep-secret',
              value: 'visible'
            }
          }
        }
      };

      const sanitized = sanitizeRequestBody(body);

      expect(sanitized.items[0].secret_key).toBe('***REDACTED***');
      expect(sanitized.items[1].authorization).toBe('***REDACTED***');
      expect(sanitized.metadata.level1.level2.credential).toBe('***REDACTED***');
      expect(sanitized.metadata.level1.level2.value).toBe('visible');
    });

    it('should not modify original object', () => {
      const body = { password: 'secret' };
      const sanitized = sanitizeRequestBody(body);

      expect(body.password).toBe('secret');
      expect(sanitized.password).toBe('***REDACTED***');
    });

    it('should handle null and undefined values', () => {
      const body = {
        normal: 'value',
        null_value: null,
        undefined_value: undefined,
        secret: 'hidden'
      };

      const sanitized = sanitizeRequestBody(body);

      expect(sanitized.normal).toBe('value');
      expect(sanitized.null_value).toBeNull();
      expect(sanitized.undefined_value).toBeUndefined();
      expect(sanitized.secret).toBe('***REDACTED***');
    });
  });

  describe('Performance Logger Middleware', () => {
    it('should log slow requests above threshold', async () => {
      const app = express();
      app.use(performanceLogger(10)); // 10ms threshold

      app.get('/slow-request', (req, res) => {
        setTimeout(() => {
          res.json({ message: 'slow response' });
        }, 50); // 50ms delay
      });

      await request(app)
        .get('/slow-request')
        .expect(200);

      expect(consoleSpy.warn).toHaveBeenCalledWith(
        '⚠️  Slow request detected:',
        expect.objectContaining({
          method: 'GET',
          url: '/slow-request',
          duration: expect.stringMatching(/\d+ms/),
          statusCode: 200
        })
      );
    });

    it('should not log fast requests below threshold', async () => {
      const app = express();
      app.use(performanceLogger(1000)); // 1000ms threshold

      app.get('/fast-request', (req, res) => {
        res.json({ message: 'fast response' });
      });

      await request(app)
        .get('/fast-request')
        .expect(200);

      expect(consoleSpy.warn).not.toHaveBeenCalled();
    });

    it('should use custom threshold', async () => {
      const app = express();
      app.use(performanceLogger(5)); // 5ms threshold

      app.get('/custom-threshold', (req, res) => {
        setTimeout(() => {
          res.json({ message: 'response' });
        }, 10); // 10ms delay
      });

      await request(app)
        .get('/custom-threshold')
        .expect(200);

      expect(consoleSpy.warn).toHaveBeenCalledWith(
        '⚠️  Slow request detected:',
        expect.objectContaining({
          duration: expect.stringMatching(/\d+ms/)
        })
      );
    });
  });

  describe('Authentication Middleware Integration', () => {
    it('should work with auth middleware for protected routes', async () => {
      const app = express();
      app.use(express.json());
      app.use(requestLogger);
      
      app.get('/protected', auth, (req, res) => {
        res.json({ message: 'authorized', apiKeyId: req.apiKeyId });
      });
      app.use(errorHandler);

      // Test without auth
      const unauthorizedResponse = await request(app)
        .get('/protected')
        .expect(401);

      expect(unauthorizedResponse.body.success).toBe(false);
      expect(unauthorizedResponse.body.code).toBe('AUTH_MISSING_HEADER');

      // Test with valid auth
      const API_KEY = process.env.API_KEY || 'test-api-key-12345';
      const authorizedResponse = await request(app)
        .get('/protected')
        .set('Authorization', `Bearer ${API_KEY}`)
        .expect(200);

      expect(authorizedResponse.body.message).toBe('authorized');
    });
  });

  describe('Middleware Chain Integration', () => {
    it('should handle errors through entire middleware chain', async () => {
      const app = express();
      app.use(express.json());
      app.use(requestLogger);
      app.use(performanceLogger(100));

      app.post('/chain-error', asyncErrorHandler(async (req, res) => {
        throw createError('Chain error test', 422, 'CHAIN_ERROR', { chain: true });
      }));

      app.use(errorHandler);

      const response = await request(app)
        .post('/chain-error')
        .send({ test: 'data' })
        .expect(422);

      expect(response.body.success).toBe(false);
      expect(response.body.code).toBe('CHAIN_ERROR');
      expect(response.body.details).toEqual({ chain: true });

      // Should have logged request and response
      expect(consoleSpy.log).toHaveBeenCalledWith(
        expect.stringContaining('📥 POST /chain-error'),
        expect.any(Object)
      );
    });

    it('should maintain request context across middleware', async () => {
      const app = express();
      app.use(express.json());
      app.use(requestLogger);

      app.get('/context-test', (req, res) => {
        res.json({
          hasId: !!req.id,
          hasStartTime: !!req.startTime,
          requestId: req.id
        });
      });

      const response = await request(app)
        .get('/context-test')
        .expect(200);

      expect(response.body.hasId).toBe(true);
      expect(response.body.hasStartTime).toBe(true);
      expect(response.body.requestId).toBeDefined();
      expect(response.headers['x-request-id']).toBe(response.body.requestId);
    });
  });
});