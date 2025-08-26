import { Logger } from '../utils/logger.js';

/**
 * Secure AuthService - Production-Hardened Authentication
 * 
 * This service implements proper environment separation and prevents
 * development credentials from being used as attack vectors in production.
 */
export class SecureAuthService {
  constructor() {
    this.logger = new Logger('SecureAuthService');
    this.environment = this.detectEnvironment();
    
    // Initialize authentication based on environment
    this.initializeAuthentication();
    
    // Rate limiting: Track requests per API key
    this.rateLimitMap = new Map();
    this.maxRequestsPerHour = parseInt(process.env.MCP_RATE_LIMIT_PER_HOUR) || 1000;
    
    // Setup security monitoring
    this.setupSecurityMonitoring();
    
    // Clean up rate limit data every hour
    this.setupRateLimitCleanup();
  }

  /**
   * Detect environment with strict validation
   * Prevents environment spoofing attacks
   */
  detectEnvironment() {
    const nodeEnv = process.env.NODE_ENV?.toLowerCase().trim();
    
    // Define allowed environments
    const allowedEnvironments = ['development', 'test', 'staging', 'production'];
    
    if (!nodeEnv || !allowedEnvironments.includes(nodeEnv)) {
      // Default to production for security - fail secure
      this.logger.warn(`Invalid or missing NODE_ENV: "${nodeEnv}". Defaulting to production for security.`);
      return 'production';
    }
    
    // Additional production detection heuristics
    if (this.isProductionEnvironment()) {
      this.logger.info('Production environment detected via heuristics, overriding NODE_ENV');
      return 'production';
    }
    
    this.logger.info(`Environment detected: ${nodeEnv}`);
    return nodeEnv;
  }

  /**
   * Detect production environment using multiple signals
   * This prevents NODE_ENV spoofing attacks
   */
  isProductionEnvironment() {
    return (
      // Check for production indicators
      process.env.PRODUCTION === 'true' ||
      process.env.NODE_ENV === 'production' ||
      // Check for cloud/hosting environment variables
      process.env.VERCEL_ENV === 'production' ||
      process.env.CLOUDFLARE_ENV === 'production' ||
      process.env.HEROKU_APP_NAME ||
      process.env.AWS_EXECUTION_ENV ||
      // Check if running on standard production ports
      process.env.PORT === '80' || process.env.PORT === '443' ||
      // Check for production domain indicators
      process.env.DOMAIN?.includes('prod') ||
      process.env.APP_ENV === 'production'
    );
  }

  /**
   * Initialize authentication system based on environment
   * Strict separation prevents dev keys from working in production
   */
  initializeAuthentication() {
    this.logger.info(`Initializing authentication for ${this.environment} environment`);

    switch (this.environment) {
      case 'production':
        this.initializeProductionAuth();
        break;
      case 'staging':
        this.initializeStagingAuth();
        break;
      case 'test':
        this.initializeTestAuth();
        break;
      case 'development':
        this.initializeDevelopmentAuth();
        break;
      default:
        // Fail secure - default to production
        this.initializeProductionAuth();
    }
  }

  /**
   * Production authentication - maximum security
   */
  initializeProductionAuth() {
    // Only accept production API keys
    this.validApiKeys = this.getProductionApiKeys();
    this.adminApiKeys = this.getProductionAdminKeys();
    
    // No fallback tokens in production
    this.developmentToken = null;
    
    // Enhanced security logging
    this.securityLogging = true;
    this.logFailedAttempts = true;
    
    // Stricter rate limiting in production
    this.maxRequestsPerHour = Math.min(this.maxRequestsPerHour, 500);
    
    this.logger.info(`Production auth initialized with ${this.validApiKeys.length} regular keys and ${this.adminApiKeys.length} admin keys`);
    
    // Validate production keys are properly configured
    this.validateProductionKeys();
  }

  /**
   * Get production API keys with strict validation
   */
  getProductionApiKeys() {
    const keys = (process.env.MCP_PRODUCTION_API_KEYS || '').split(',').filter(key => key.trim());
    
    if (keys.length === 0) {
      throw new Error('CRITICAL SECURITY ERROR: No production API keys configured. Set MCP_PRODUCTION_API_KEYS environment variable.');
    }
    
    // Validate each production key
    keys.forEach(key => this.validateProductionApiKey(key.trim()));
    
    return keys.map(key => key.trim());
  }

  /**
   * Get production admin keys with strict validation  
   */
  getProductionAdminKeys() {
    const keys = (process.env.MCP_PRODUCTION_ADMIN_KEYS || '').split(',').filter(key => key.trim());
    
    // Admin keys are optional but must be secure if provided
    keys.forEach(key => this.validateProductionApiKey(key.trim()));
    
    return keys.map(key => key.trim());
  }

  /**
   * Validate production API keys meet security requirements
   */
  validateProductionApiKey(key) {
    if (!key || typeof key !== 'string') {
      throw new Error('SECURITY ERROR: Production API key must be a non-empty string');
    }

    if (key.length < 64) {
      throw new Error('SECURITY ERROR: Production API keys must be at least 64 characters long');
    }

    // Check for development/test patterns
    const insecurePatterns = [
      'test', 'dev', 'demo', 'example', 'sample', 'default',
      '123456', 'abcdef', 'password', 'secret'
    ];
    
    const lowerKey = key.toLowerCase();
    for (const pattern of insecurePatterns) {
      if (lowerKey.includes(pattern)) {
        throw new Error(`SECURITY ERROR: Production API key contains insecure pattern: ${pattern}`);
      }
    }

    // Ensure sufficient entropy
    if (!this.hasEnoughEntropy(key)) {
      throw new Error('SECURITY ERROR: Production API key lacks sufficient entropy');
    }
  }

  /**
   * Check if key has sufficient entropy (not repetitive patterns)
   */
  hasEnoughEntropy(key) {
    // Check for repetitive patterns
    const uniqueChars = new Set(key).size;
    const entropyRatio = uniqueChars / key.length;
    
    // Require at least 50% unique characters
    return entropyRatio >= 0.5;
  }

  /**
   * Validate production keys are not development keys
   */
  validateProductionKeys() {
    const developmentPatterns = [
      'test-mcp-key',
      'inspector-test-key', 
      'admin-test-key',
      'dev-token',
      'demo-key',
      '12345678901234567890123456789012' // Sequential pattern
    ];

    const allKeys = [...this.validApiKeys, ...this.adminApiKeys];
    
    for (const key of allKeys) {
      for (const pattern of developmentPatterns) {
        if (key.includes(pattern)) {
          throw new Error(`CRITICAL SECURITY ERROR: Development key pattern detected in production: ${pattern}`);
        }
      }
    }
  }

  /**
   * Staging authentication - production-like but with some flexibility
   */
  initializeStagingAuth() {
    // Use staging-specific keys
    this.validApiKeys = (process.env.MCP_STAGING_API_KEYS || '').split(',').filter(key => key.trim());
    this.adminApiKeys = (process.env.MCP_STAGING_ADMIN_KEYS || '').split(',').filter(key => key.trim());
    
    // No development fallbacks in staging
    this.developmentToken = null;
    
    if (this.validApiKeys.length === 0) {
      throw new Error('No staging API keys configured. Set MCP_STAGING_API_KEYS environment variable.');
    }
    
    this.logger.info(`Staging auth initialized with ${this.validApiKeys.length} keys`);
  }

  /**
   * Test authentication - isolated test keys only
   */
  initializeTestAuth() {
    // Use only test-specific keys that cannot work in other environments
    this.validApiKeys = [
      'test-only-key-' + Buffer.from('test-environment').toString('base64'),
      'another-test-key-' + Buffer.from(process.pid.toString()).toString('base64')
    ];
    
    this.adminApiKeys = [
      'admin-test-only-' + Buffer.from('admin-test').toString('base64')
    ];
    
    // Test token that only works in test environment
    this.developmentToken = 'test-dev-token-' + Buffer.from('test-mode').toString('base64');
    
    this.logger.info('Test auth initialized with isolated test keys');
  }

  /**
   * Development authentication - convenience with security warnings
   */
  initializeDevelopmentAuth() {
    // Development keys (clearly marked and non-functional in other environments)
    this.validApiKeys = [
      'dev-key-localhost-' + Buffer.from('development').toString('base64'),
      'local-dev-key-' + Buffer.from(process.cwd()).toString('base64').substr(0, 32)
    ];
    
    this.adminApiKeys = [
      'admin-dev-key-' + Buffer.from('dev-admin').toString('base64')
    ];
    
    // Development token that only works locally
    this.developmentToken = 'dev-token-local-' + Buffer.from('localhost').toString('base64');
    
    this.logger.warn('Development auth initialized - DO NOT USE IN PRODUCTION');
    this.logger.warn('Development keys will not work in production environment');
  }

  /**
   * Setup security monitoring
   */
  setupSecurityMonitoring() {
    // Track authentication attempts
    this.authAttempts = new Map();
    this.suspiciousActivity = [];
    
    // Alert thresholds
    this.maxFailedAttemptsPerMinute = 10;
    this.maxFailedAttemptsPerKey = 5;
  }

  /**
   * Extract Bearer token with environment-aware security
   */
  extractBearerToken(request) {
    // Check request meta for authorization header
    if (request.meta && request.meta.authorization) {
      const authHeader = request.meta.authorization;
      if (authHeader.startsWith('Bearer ')) {
        return authHeader.substring(7);
      }
    }

    // Check for token in request params (fallback, but log as suspicious in production)
    if (request.params && request.params.token) {
      if (this.environment === 'production') {
        this.logger.security('SUSPICIOUS: API token passed in request params instead of Authorization header', {
          source: 'request.params',
          environment: this.environment
        });
      }
      return request.params.token;
    }

    // Development token ONLY works in development environment
    if (this.environment === 'development' && this.developmentToken) {
      this.logger.warn('Using development token - only works in development environment');
      return this.developmentToken;
    }

    // Test token ONLY works in test environment
    if (this.environment === 'test' && this.developmentToken) {
      return this.developmentToken;
    }

    return null;
  }

  /**
   * Enhanced authentication with security monitoring
   */
  async authenticate(request) {
    const startTime = Date.now();
    
    try {
      // Extract Bearer token
      const token = this.extractBearerToken(request);
      
      if (!token) {
        this.logAuthenticationFailure('missing_token', request);
        throw new Error('Authentication required. Provide Bearer token in Authorization header.');
      }

      // Validate the API key format
      this.validateApiKeyFormat(token);

      // Check if the API key is valid
      const authResult = await this.validateApiKey(token);

      // Check rate limiting
      await this.checkRateLimit(token);

      // Log successful authentication
      this.logAuthenticationSuccess(token, authResult, Date.now() - startTime);

      return authResult;

    } catch (error) {
      this.logAuthenticationFailure(error.message, request, Date.now() - startTime);
      throw error;
    }
  }

  /**
   * Validate API key with environment-specific logic
   */
  async validateApiKey(apiKey) {
    // In production, additional security checks
    if (this.environment === 'production') {
      // Check for development key patterns (should never happen due to initialization, but defense in depth)
      if (this.isDevelopmentKey(apiKey)) {
        this.logger.security('CRITICAL: Development key attempted in production', {
          keyHash: this.hashApiKey(apiKey),
          environment: this.environment,
          timestamp: new Date().toISOString()
        });
        throw new Error('Invalid API key');
      }
    }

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
      permissions: this.getKeyPermissions(isAdminKey),
      environment: this.environment
    };
  }

  /**
   * Check if a key matches development patterns (security check)
   */
  isDevelopmentKey(key) {
    const devPatterns = [
      'test-mcp-key',
      'inspector-test-key',
      'admin-test-key',
      'dev-token',
      'localhost',
      'development',
      '12345678901234567890123456789012'
    ];

    return devPatterns.some(pattern => key.includes(pattern));
  }

  /**
   * Enhanced logging for authentication events
   */
  logAuthenticationSuccess(token, authResult, responseTime) {
    this.logger.audit('Authentication successful', {
      keyId: authResult.keyId,
      isAdmin: authResult.isAdmin,
      environment: this.environment,
      responseTime,
      timestamp: new Date().toISOString()
    });
  }

  /**
   * Log authentication failures with security monitoring
   */
  logAuthenticationFailure(reason, request, responseTime = 0) {
    const keyHash = request.meta?.authorization ? 
      this.hashApiKey(request.meta.authorization.replace('Bearer ', '')) : 'none';
    
    this.logger.security('Authentication failed', {
      reason,
      keyHash,
      environment: this.environment,
      responseTime,
      timestamp: new Date().toISOString()
    });

    // Track for suspicious activity detection
    this.trackFailedAttempt(keyHash);
  }

  /**
   * Track failed attempts for security monitoring
   */
  trackFailedAttempt(keyHash) {
    const now = Date.now();
    const key = keyHash || 'unknown';
    
    if (!this.authAttempts.has(key)) {
      this.authAttempts.set(key, []);
    }
    
    const attempts = this.authAttempts.get(key);
    attempts.push(now);
    
    // Remove attempts older than 1 minute
    const oneMinuteAgo = now - 60000;
    const recentAttempts = attempts.filter(time => time > oneMinuteAgo);
    this.authAttempts.set(key, recentAttempts);
    
    // Check for suspicious activity
    if (recentAttempts.length > this.maxFailedAttemptsPerMinute) {
      this.logger.security('SUSPICIOUS: High frequency authentication failures detected', {
        keyHash: key,
        attemptsInLastMinute: recentAttempts.length,
        environment: this.environment
      });
    }
  }

  /**
   * Constant-time string comparison to prevent timing attacks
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
   * Validate API key format with environment-specific requirements
   */
  validateApiKeyFormat(apiKey) {
    if (!apiKey || typeof apiKey !== 'string') {
      throw new Error('Invalid API key format');
    }

    // Environment-specific length requirements
    const minLength = this.environment === 'production' ? 64 : 32;
    
    if (apiKey.length < minLength) {
      throw new Error(`API key too short - minimum ${minLength} characters required for ${this.environment}`);
    }

    // API keys should contain only alphanumeric characters and hyphens/underscores
    if (!/^[a-zA-Z0-9\-_]+$/.test(apiKey)) {
      throw new Error('API key contains invalid characters');
    }
  }

  /**
   * Rate limiting with environment-specific limits
   */
  async checkRateLimit(apiKey) {
    const keyHash = this.hashApiKey(apiKey);
    const now = Date.now();
    const hourAgo = now - (60 * 60 * 1000);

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
      this.logger.security('Rate limit exceeded', {
        keyHash,
        requestCount: recentRequests.length,
        limit: this.maxRequestsPerHour,
        environment: this.environment
      });
      
      throw new Error(`Rate limit exceeded. Maximum ${this.maxRequestsPerHour} requests per hour.`);
    }

    // Add current request timestamp
    recentRequests.push(now);
    this.rateLimitMap.set(keyHash, recentRequests);
  }

  /**
   * Get permissions based on key type and environment
   */
  getKeyPermissions(isAdmin) {
    const basePermissions = [
      'query_app_analytics',
      'query_user_behavior', 
      'generate_session_flow',
      'analyze_error_patterns'
    ];

    if (isAdmin) {
      const adminPermissions = [...basePermissions];
      
      // Environment-specific admin permissions
      if (this.environment === 'production') {
        adminPermissions.push('production_analytics', 'system_health');
      } else if (this.environment === 'development') {
        adminPermissions.push('dev_admin', 'debug_tools');
      }
      
      return adminPermissions;
    }

    return basePermissions;
  }

  /**
   * Create a hash of API key for logging (non-reversible)
   */
  hashApiKey(apiKey) {
    let hash = 0;
    for (let i = 0; i < apiKey.length; i++) {
      const char = apiKey.charCodeAt(i);
      hash = ((hash << 5) - hash) + char;
      hash = hash & hash;
    }
    
    return `${this.environment}_key_${Math.abs(hash).toString(16)}`;
  }

  /**
   * Setup rate limit cleanup interval
   */
  setupRateLimitCleanup() {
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
   * Get authentication statistics for monitoring
   */
  getAuthStats() {
    return {
      environment: this.environment,
      totalActiveKeys: this.rateLimitMap.size,
      maxRequestsPerHour: this.maxRequestsPerHour,
      validKeyCount: this.validApiKeys.length,
      adminKeyCount: this.adminApiKeys.length,
      failedAttempts: this.authAttempts.size,
      securityLogging: this.securityLogging || false
    };
  }
}