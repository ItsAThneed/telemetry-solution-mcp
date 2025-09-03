/**
 * Authentication Middleware
 * 
 * Validates API keys for all telemetry endpoints to prevent unauthorized access.
 * Implements the security requirement: "System where only authorized app types 
 * can write to telemetry logger"
 */

const crypto = require('crypto');

/**
 * API Key Authentication Middleware
 * 
 * Validates Bearer tokens in Authorization header against configured API keys.
 * Supports multiple API keys for different applications.
 * 
 * @param {Request} req - Express request object
 * @param {Response} res - Express response object  
 * @param {Function} next - Express next function
 */
const authMiddleware = (req, res, next) => {
  try {
    // Extract Authorization header
    const authHeader = req.headers.authorization;
    
    if (!authHeader) {
      return res.status(401).json({
        success: false,
        error: 'Authorization header required',
        code: 'AUTH_MISSING_HEADER'
      });
    }

    // Validate Bearer token format
    const tokenMatch = authHeader.match(/^Bearer\s+(.+)$/);
    if (!tokenMatch) {
      return res.status(401).json({
        success: false,
        error: 'Invalid authorization format. Use: Bearer <api-key>',
        code: 'AUTH_INVALID_FORMAT'
      });
    }

    const providedApiKey = tokenMatch[1];

    // Validate API key
    if (!isValidApiKey(providedApiKey)) {
      // Security monitoring in development only
      if (process.env.NODE_ENV === 'development') {
        console.warn(`🔒 Invalid API key attempt from IP: ${req.ip}, User-Agent: ${req.get('User-Agent')}`);
      }
      
      return res.status(401).json({
        success: false,
        error: 'Invalid API key',
        code: 'AUTH_INVALID_KEY'
      });
    }

    // Add API key info to request for potential rate limiting per key
    req.apiKey = providedApiKey;
    req.apiKeyHash = hashApiKey(providedApiKey);

    // Log successful authentication in development
    if (process.env.NODE_ENV === 'development') {
      console.log(`🔐 Authenticated request from API key: ${req.apiKeyHash.substring(0, 8)}...`);
    }

    next();
  } catch (error) {
    console.error('❌ Authentication error:', error);
    
    return res.status(500).json({
      success: false,
      error: 'Authentication processing failed',
      code: 'AUTH_PROCESSING_ERROR'
    });
  }
};

/**
 * Validates if provided API key is authorized
 * 
 * Supports multiple API keys from environment variables:
 * - API_KEY: Primary API key
 * - API_KEYS: Comma-separated list of additional API keys
 * 
 * @param {string} apiKey - API key to validate
 * @returns {boolean} - True if API key is valid
 */
function isValidApiKey(apiKey) {
  if (!apiKey || typeof apiKey !== 'string') {
    return false;
  }

  // Get configured API keys
  const validApiKeys = getValidApiKeys();
  
  if (validApiKeys.length === 0) {
    if (process.env.NODE_ENV === 'development') {
      console.warn('⚠️  No API keys configured - all requests will be rejected');
    }
    return false;
  }

  // Use constant-time comparison to prevent timing attacks
  return validApiKeys.some(validKey => {
    if (validKey.length !== apiKey.length) {
      return false;
    }
    
    return crypto.timingSafeEqual(
      Buffer.from(validKey, 'utf8'),
      Buffer.from(apiKey, 'utf8')
    );
  });
}

/**
 * Gets all valid API keys from environment variables
 * 
 * @returns {string[]} - Array of valid API keys
 */
function getValidApiKeys() {
  const keys = [];
  
  // Primary API key
  if (process.env.API_KEY) {
    keys.push(process.env.API_KEY);
  }
  
  // Additional API keys (comma-separated)
  if (process.env.API_KEYS) {
    const additionalKeys = process.env.API_KEYS
      .split(',')
      .map(key => key.trim())
      .filter(key => key.length > 0);
    
    keys.push(...additionalKeys);
  }
  
  return keys;
}

/**
 * Creates a hash of API key for logging (security)
 * 
 * @param {string} apiKey - API key to hash
 * @returns {string} - SHA256 hash of API key
 */
function hashApiKey(apiKey) {
  return crypto
    .createHash('sha256')
    .update(apiKey)
    .digest('hex');
}

/**
 * Middleware to validate API key and extract app information
 * Used for endpoints that need to associate requests with specific apps
 * 
 * @param {Request} req - Express request object
 * @param {Response} res - Express response object
 * @param {Function} next - Express next function
 */
const validateAppApiKey = (req, res, next) => {
  // For now, we'll use a simple mapping
  // In production, this could query a database of registered apps
  const apiKeyToApp = {
    [process.env.API_KEY]: 'default-app'
  };
  
  req.appIdentifier = apiKeyToApp[req.apiKey] || 'unknown-app';
  next();
};

module.exports = {
  authMiddleware,
  validateAppApiKey,
  isValidApiKey,
  hashApiKey
};