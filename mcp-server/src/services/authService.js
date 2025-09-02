import { Logger } from '../utils/logger.js';

/**
 * AuthService - Handles authentication and authorization for MCP requests
 * 
 * This service implements Bearer token authentication with rate limiting
 * and security measures for MCP tool access. It validates API keys against
 * the existing authentication system.
 */
export class AuthService {
  constructor() {
    this.logger = new Logger('AuthService');
    
    // Rate limiting: Track requests per API key
    this.rateLimitMap = new Map();
    this.maxRequestsPerHour = parseInt(process.env.MCP_RATE_LIMIT_PER_HOUR) || 1000;
    
    // Valid API keys from environment (comma-separated)
    this.validApiKeys = (process.env.MCP_API_KEYS || '').split(',').filter(key => key.trim());
    
    // Add MCP_DEV_TOKEN to valid keys if present (for Claude Desktop)
    if (process.env.MCP_DEV_TOKEN) {
      this.validApiKeys.push(process.env.MCP_DEV_TOKEN);
      this.logger.debug('Added MCP_DEV_TOKEN to valid API keys');
    }
    
    if (this.validApiKeys.length === 0) {
      this.logger.warn('No MCP API keys configured. Set MCP_API_KEYS environment variable.');
    }

    // Admin API keys for enhanced access
    this.adminApiKeys = (process.env.MCP_ADMIN_API_KEYS || '').split(',').filter(key => key.trim());

    // Clean up rate limit data every hour
    this.setupRateLimitCleanup();
  }

  /**
   * Authenticate an MCP request
   * 
   * @param {Object} request - The MCP request object
   * @returns {Promise<Object>} Authentication result with user context
   * @throws {Error} If authentication fails
   */
  async authenticate(request) {
    try {
      // Extract Bearer token from request headers or meta
      const token = this.extractBearerToken(request);
      
      if (!token) {
        throw new Error('Authentication required. Provide Bearer token in request.');
      }

      // Validate the API key format
      this.validateApiKeyFormat(token);

      // Check if the API key is valid
      const authResult = await this.validateApiKey(token);

      // Check rate limiting
      await this.checkRateLimit(token);

      // Log successful authentication
      this.logger.info('MCP request authenticated successfully', {
        keyId: this.hashApiKey(token),
        isAdmin: authResult.isAdmin,
        timestamp: new Date().toISOString()
      });

      return authResult;

    } catch (error) {
      this.logger.warn('MCP authentication failed:', error.message);
      throw error;
    }
  }

  /**
   * Extract Bearer token from MCP request
   * 
   * @param {Object} request - MCP request object
   * @returns {string|null} Extracted token or null
   */
  extractBearerToken(request) {
    // Check request meta for authorization header
    if (request.meta && request.meta.authorization) {
      const authHeader = request.meta.authorization;
      if (authHeader.startsWith('Bearer ')) {
        return authHeader.substring(7);
      }
    }

    // Check for token in request params (fallback)
    if (request.params && request.params.token) {
      return request.params.token;
    }

    // Check environment variable for MCP usage (both development and production)
    // This allows Claude Desktop to work without explicit Bearer tokens
    if (process.env.MCP_DEV_TOKEN) {
      this.logger.debug('Using MCP token from environment');
      return process.env.MCP_DEV_TOKEN;
    }

    return null;
  }

  /**
   * Validate API key format
   * 
   * @param {string} apiKey - API key to validate
   * @throws {Error} If format is invalid
   */
  validateApiKeyFormat(apiKey) {
    if (!apiKey || typeof apiKey !== 'string') {
      throw new Error('Invalid API key format');
    }

    // API keys should be at least 32 characters
    if (apiKey.length < 32) {
      throw new Error('API key too short');
    }

    // API keys should contain only alphanumeric characters and hyphens
    if (!/^[a-zA-Z0-9\-_]+$/.test(apiKey)) {
      throw new Error('API key contains invalid characters');
    }
  }

  /**
   * Validate API key against known keys
   * 
   * @param {string} apiKey - API key to validate
   * @returns {Promise<Object>} Validation result
   * @throws {Error} If API key is invalid
   */
  async validateApiKey(apiKey) {
    // Use constant-time comparison to prevent timing attacks
    const isValidKey = this.validApiKeys.some(validKey => 
      this.constantTimeEquals(apiKey, validKey)
    );

    const isAdminKey = this.adminApiKeys.some(adminKey => 
      this.constantTimeEquals(apiKey, adminKey)
    );

    if (!isValidKey && !isAdminKey) {
      throw new Error('Invalid API key');
    }

    return {
      isValid: true,
      isAdmin: isAdminKey,
      keyId: this.hashApiKey(apiKey),
      permissions: this.getKeyPermissions(isAdminKey)
    };
  }

  /**
   * Check rate limiting for API key
   * 
   * @param {string} apiKey - API key to check
   * @throws {Error} If rate limit exceeded
   */
  async checkRateLimit(apiKey) {
    const keyHash = this.hashApiKey(apiKey);
    const now = Date.now();
    const hourAgo = now - (60 * 60 * 1000); // 1 hour ago

    // Get or create rate limit data for this key
    if (!this.rateLimitMap.has(keyHash)) {
      this.rateLimitMap.set(keyHash, []);
    }

    const requests = this.rateLimitMap.get(keyHash);

    // Remove old requests (older than 1 hour)
    const recentRequests = requests.filter(timestamp => timestamp > hourAgo);
    this.rateLimitMap.set(keyHash, recentRequests);

    // Check if rate limit is exceeded
    if (recentRequests.length >= this.maxRequestsPerHour) {
      throw new Error(`Rate limit exceeded. Maximum ${this.maxRequestsPerHour} requests per hour.`);
    }

    // Add current request timestamp
    recentRequests.push(now);
    this.rateLimitMap.set(keyHash, recentRequests);

    this.logger.debug(`Rate limit check passed for key ${keyHash}`, {
      requestCount: recentRequests.length,
      limit: this.maxRequestsPerHour
    });
  }

  /**
   * Get permissions for API key type
   * 
   * @param {boolean} isAdmin - Whether key is admin
   * @returns {Array<string>} Array of permissions
   */
  getKeyPermissions(isAdmin) {
    const basePermissions = [
      'query_app_analytics',
      'query_user_behavior', 
      'generate_session_flow',
      'analyze_error_patterns'
    ];

    if (isAdmin) {
      return [
        ...basePermissions,
        'admin_analytics',
        'system_health',
        'database_stats'
      ];
    }

    return basePermissions;
  }

  /**
   * Constant-time string comparison to prevent timing attacks
   * 
   * @param {string} a - First string
   * @param {string} b - Second string
   * @returns {boolean} Whether strings are equal
   */
  constantTimeEquals(a, b) {
    if (a.length !== b.length) {
      return false;
    }

    let result = 0;
    for (let i = 0; i < a.length; i++) {
      result |= a.charCodeAt(i) ^ b.charCodeAt(i);
    }

    return result === 0;
  }

  /**
   * Create a hash of API key for logging (non-reversible)
   * 
   * @param {string} apiKey - API key to hash
   * @returns {string} Hash of API key
   */
  hashApiKey(apiKey) {
    // Simple hash for logging purposes (not cryptographically secure)
    let hash = 0;
    for (let i = 0; i < apiKey.length; i++) {
      const char = apiKey.charCodeAt(i);
      hash = ((hash << 5) - hash) + char;
      hash = hash & hash; // Convert to 32-bit integer
    }
    
    return `key_${Math.abs(hash).toString(16)}`;
  }

  /**
   * Setup rate limit cleanup interval
   */
  setupRateLimitCleanup() {
    // Clean up old rate limit data every hour
    setInterval(() => {
      const now = Date.now();
      const hourAgo = now - (60 * 60 * 1000);

      for (const [keyHash, requests] of this.rateLimitMap.entries()) {
        const recentRequests = requests.filter(timestamp => timestamp > hourAgo);
        
        if (recentRequests.length === 0) {
          this.rateLimitMap.delete(keyHash);
        } else {
          this.rateLimitMap.set(keyHash, recentRequests);
        }
      }

      this.logger.debug(`Rate limit cleanup completed. Active keys: ${this.rateLimitMap.size}`);
    }, 60 * 60 * 1000); // Run every hour
  }

  /**
   * Get rate limiting statistics
   * 
   * @returns {Object} Rate limiting statistics
   */
  getRateLimitStats() {
    const stats = {
      totalActiveKeys: this.rateLimitMap.size,
      maxRequestsPerHour: this.maxRequestsPerHour,
      keyStats: {}
    };

    const now = Date.now();
    const hourAgo = now - (60 * 60 * 1000);

    for (const [keyHash, requests] of this.rateLimitMap.entries()) {
      const recentRequests = requests.filter(timestamp => timestamp > hourAgo);
      stats.keyStats[keyHash] = {
        requestsInLastHour: recentRequests.length,
        remainingRequests: Math.max(0, this.maxRequestsPerHour - recentRequests.length),
        lastRequestTime: recentRequests.length > 0 ? new Date(Math.max(...recentRequests)).toISOString() : null
      };
    }

    return stats;
  }
}