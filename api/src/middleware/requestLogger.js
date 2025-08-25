/**
 * Request Logging Middleware
 * 
 * Logs incoming requests for debugging and monitoring purposes.
 * Provides request tracking and performance monitoring.
 */

const crypto = require('crypto');

/**
 * Request logging middleware
 * 
 * Logs all incoming requests with timing information.
 * Adds unique request ID for tracking across logs.
 * 
 * @param {Request} req - Express request object
 * @param {Response} res - Express response object
 * @param {Function} next - Express next function
 */
const requestLogger = (req, res, next) => {
  // Add unique request ID
  req.id = req.headers['x-request-id'] || crypto.randomUUID();
  res.setHeader('X-Request-ID', req.id);
  
  // Record request start time
  req.startTime = Date.now();
  
  // Skip logging for health checks in production
  if (req.path === '/health' && process.env.NODE_ENV === 'production') {
    return next();
  }
  
  // Log request details
  console.log(`📥 ${req.method} ${req.originalUrl}`, {
    requestId: req.id,
    ip: req.ip || req.connection.remoteAddress,
    userAgent: req.get('User-Agent'),
    contentType: req.get('Content-Type'),
    contentLength: req.get('Content-Length'),
    timestamp: new Date().toISOString()
  });
  
  // Log request body in development (excluding sensitive fields)
  if (process.env.NODE_ENV === 'development' && req.body && Object.keys(req.body).length > 0) {
    const sanitizedBody = sanitizeRequestBody(req.body);
    console.log(`📝 Request Body:`, sanitizedBody);
  }
  
  // Track response details
  const originalSend = res.send;
  res.send = function(data) {
    const duration = Date.now() - req.startTime;
    
    // Log response
    console.log(`📤 ${req.method} ${req.originalUrl} - ${res.statusCode}`, {
      requestId: req.id,
      statusCode: res.statusCode,
      duration: `${duration}ms`,
      responseSize: data ? Buffer.byteLength(data, 'utf8') : 0,
      timestamp: new Date().toISOString()
    });
    
    // Log response body in development for errors
    if (process.env.NODE_ENV === 'development' && res.statusCode >= 400) {
      try {
        const responseBody = JSON.parse(data);
        console.log(`❌ Error Response:`, responseBody);
      } catch (e) {
        // Response is not JSON
        console.log(`❌ Error Response: ${data}`);
      }
    }
    
    originalSend.call(this, data);
  };
  
  next();
};

/**
 * Sanitizes request body to remove sensitive information
 * 
 * @param {object} body - Request body to sanitize
 * @returns {object} - Sanitized body
 */
function sanitizeRequestBody(body) {
  const sensitiveFields = [
    'password', 'token', 'secret', 'key', 'authorization',
    'api_key', 'apikey', 'auth', 'credential', 'credentials'
  ];
  
  const sanitized = JSON.parse(JSON.stringify(body));
  
  function sanitizeObject(obj) {
    for (const key in obj) {
      if (typeof obj[key] === 'object' && obj[key] !== null) {
        sanitizeObject(obj[key]);
      } else if (sensitiveFields.some(field => 
        key.toLowerCase().includes(field.toLowerCase())
      )) {
        obj[key] = '***REDACTED***';
      }
    }
  }
  
  sanitizeObject(sanitized);
  return sanitized;
}

/**
 * Performance monitoring middleware
 * 
 * Logs slow requests for performance monitoring.
 * 
 * @param {number} threshold - Threshold in milliseconds (default: 1000ms)
 * @returns {Function} - Express middleware function
 */
const performanceLogger = (threshold = 1000) => {
  return (req, res, next) => {
    const startTime = Date.now();
    
    res.on('finish', () => {
      const duration = Date.now() - startTime;
      
      if (duration > threshold) {
        console.warn(`⚠️  Slow request detected:`, {
          method: req.method,
          url: req.originalUrl,
          duration: `${duration}ms`,
          statusCode: res.statusCode,
          requestId: req.id,
          timestamp: new Date().toISOString()
        });
      }
    });
    
    next();
  };
};

module.exports = {
  requestLogger,
  performanceLogger,
  sanitizeRequestBody
};