# Production Security Guide

This guide explains how to properly secure the MCP server for production deployment and prevent development credentials from being security vulnerabilities.

## 🔒 Environment Security Model

### Environment Detection & Isolation

The secure authentication system uses multiple signals to detect the environment:

```javascript
// Multi-factor environment detection
isProductionEnvironment() {
  return (
    process.env.PRODUCTION === 'true' ||           // Explicit production flag
    process.env.NODE_ENV === 'production' ||      // Standard Node.js env
    process.env.VERCEL_ENV === 'production' ||    // Vercel deployment
    process.env.CLOUDFLARE_ENV === 'production' || // CloudFlare deployment
    process.env.HEROKU_APP_NAME ||                // Heroku deployment
    process.env.AWS_EXECUTION_ENV ||              // AWS Lambda/ECS
    process.env.PORT === '80' || process.env.PORT === '443' || // Standard ports
    process.env.DOMAIN?.includes('prod')          // Production domain
  );
}
```

### Environment Isolation Matrix

| Environment | API Keys | Dev Tokens | Validation | Rate Limit |
|-------------|----------|------------|------------|------------|
| **Production** | ✅ Prod keys only (64+ chars) | ❌ None | ✅ Strict | ✅ 500/hour |
| **Staging** | ✅ Staging keys only | ❌ None | ✅ Medium | ✅ 750/hour |  
| **Test** | ✅ Test keys only | ✅ Test only | ✅ Basic | ✅ 100/hour |
| **Development** | ✅ Dev keys only | ✅ Local only | ⚠️ Relaxed | ✅ 1000/hour |

## 🚨 Security Issues Prevented

### 1. **Development Key Leakage**
```bash
# ❌ VULNERABLE - Development keys could work in production
MCP_API_KEYS="test-mcp-key-12345678901234567890123456789012,production-key-xyz"

# ✅ SECURE - Separate environment variables
MCP_PRODUCTION_API_KEYS="prod-secure-key-abcdef1234567890abcdef1234567890abcdef1234567890"
MCP_STAGING_API_KEYS="staging-key-987654321..."
```

### 2. **Environment Spoofing**
```bash
# ❌ VULNERABLE - Attacker could set NODE_ENV=development
NODE_ENV=development # This alone is not sufficient

# ✅ SECURE - Multiple environment signals required
PRODUCTION=true
NODE_ENV=production
CLOUDFLARE_ENV=production
```

### 3. **Weak Production Keys**
```javascript
// ❌ VULNERABLE - Weak keys detected and rejected
validateProductionApiKey(key) {
  if (key.length < 64) {
    throw new Error('Production API keys must be at least 64 characters long');
  }
  
  // Reject keys with development patterns
  const insecurePatterns = ['test', 'dev', 'demo', '123456'];
  if (insecurePatterns.some(pattern => key.includes(pattern))) {
    throw new Error('Production API key contains insecure pattern');
  }
}
```

## 🔧 Production Deployment Setup

### 1. **Environment Variables**

#### Production Environment
```bash
# Core environment detection
NODE_ENV=production
PRODUCTION=true

# Production API keys (64+ characters, high entropy)
MCP_PRODUCTION_API_KEYS="prod-mcp-a1b2c3d4e5f6789012345678901234567890123456789012345678901234,prod-admin-x9y8z7w6v5u4321098765432109876543210987654321098765432109876"

# Production admin keys (separate from regular keys)  
MCP_PRODUCTION_ADMIN_KEYS="prod-admin-z9y8x7w6v5u4t3s2r1q0p9o8n7m6l5k4j3i2h1g0f9e8d7c6b5a4321098765"

# Database (production connection)
DATABASE_URL="postgresql://prod_user:secure_password@prod-db-host:5432/telemetry_prod"

# Rate limiting (conservative for production)
MCP_RATE_LIMIT_PER_HOUR=500

# Logging (structured JSON for production)
LOG_LEVEL=info
STRUCTURED_LOGS=true

# Security monitoring
ENABLE_SECURITY_LOGGING=true
```

#### Staging Environment  
```bash
NODE_ENV=staging
MCP_STAGING_API_KEYS="staging-key-different-from-prod-123456789012345678901234"
MCP_STAGING_ADMIN_KEYS="staging-admin-different-from-prod-123456789012345678"
DATABASE_URL="postgresql://staging_user:staging_password@staging-db:5432/telemetry_staging"
MCP_RATE_LIMIT_PER_HOUR=750
```

#### Development Environment
```bash
NODE_ENV=development
# No MCP_PRODUCTION_API_KEYS or MCP_STAGING_API_KEYS set
DATABASE_URL="postgresql://dev_user:dev_password@localhost:5432/telemetry_dev"
MCP_RATE_LIMIT_PER_HOUR=1000
```

### 2. **API Key Generation**

#### Secure Production Key Generation
```bash
# Generate cryptographically secure 64-character keys
openssl rand -hex 32  # Generates 64-character hex string
# Example: a1b2c3d4e5f67890abcdef1234567890abcdef1234567890abcdef1234567890

# Or use a password manager to generate strong keys
# Ensure keys have high entropy and no predictable patterns
```

#### Key Naming Convention
```bash
# Use prefixes to identify key purpose and environment
prod-mcp-analytics-a1b2c3d4e5f67890...  # Production analytics key
prod-admin-dashboard-x9y8z7w6v5u4...     # Production admin key  
staging-mcp-test-m3n4o5p6q7r8...         # Staging test key
```

### 3. **Key Validation Requirements**

#### Production Key Requirements
- **Minimum Length**: 64 characters
- **High Entropy**: At least 50% unique characters
- **No Patterns**: Cannot contain 'test', 'dev', 'demo', '123456', etc.
- **Cryptographic Quality**: Generated using secure random methods

#### Validation Process
```javascript
// Automatic validation on server startup
validateProductionKeys() {
  const developmentPatterns = [
    'test-mcp-key',
    'inspector-test-key',
    'admin-test-key', 
    'dev-token',
    '12345678901234567890123456789012'
  ];

  for (const key of this.validApiKeys) {
    for (const pattern of developmentPatterns) {
      if (key.includes(pattern)) {
        throw new Error(`CRITICAL: Development key pattern detected: ${pattern}`);
      }
    }
  }
}
```

## 🔍 Security Monitoring

### 1. **Authentication Event Logging**

```javascript
// Successful authentication
logger.audit('Authentication successful', {
  keyId: 'prod_key_a1b2c3d4',
  isAdmin: false,
  environment: 'production',
  timestamp: '2024-01-26T...'
});

// Failed authentication  
logger.security('Authentication failed', {
  reason: 'Invalid API key',
  keyHash: 'unknown_key_xyz123',
  environment: 'production'
});

// Suspicious activity
logger.security('SUSPICIOUS: Development key attempted in production', {
  keyHash: 'dev_key_detected',
  environment: 'production',
  severity: 'critical'
});
```

### 2. **Rate Limiting Monitoring**

```javascript
// Track rate limit violations
logger.security('Rate limit exceeded', {
  keyHash: 'prod_key_a1b2c3d4',
  requestCount: 501,
  limit: 500,
  environment: 'production'
});
```

### 3. **Security Alerts**

Set up alerts for:
- Development key patterns in production
- High frequency authentication failures
- Rate limit violations
- Invalid authentication attempts
- Environment detection anomalies

## 🚀 Deployment Checklist

### Pre-Deployment Security Checklist

- [ ] **Environment Detection**: Multiple production signals configured
- [ ] **API Key Generation**: Cryptographically secure 64+ character keys generated
- [ ] **Key Validation**: All keys pass entropy and pattern checks
- [ ] **Environment Separation**: No development/test keys in production environment
- [ ] **Database Security**: Production database with secure credentials
- [ ] **Rate Limiting**: Conservative limits configured (≤500 requests/hour)
- [ ] **Logging**: Structured logging enabled for security monitoring
- [ ] **HTTPS**: All traffic encrypted in transit
- [ ] **Firewall**: Network access restricted to authorized sources

### Post-Deployment Verification

```bash
# 1. Verify environment detection
curl -H "Authorization: Bearer dev-token-should-fail" https://your-api.com/mcp/tools
# Expected: 401 Unauthorized

# 2. Test production key
curl -H "Authorization: Bearer your-production-key" https://your-api.com/mcp/tools  
# Expected: 200 OK with tool list

# 3. Verify rate limiting
# Make 501 requests rapidly
# Expected: 429 Too Many Requests after 500 requests

# 4. Check logs for security events
tail -f /var/log/mcp-server.log | grep "security"
```

## 🛡️ Incident Response

### If Development Keys Are Exposed

1. **Immediate Action**:
   - Rotate all production API keys immediately
   - Check logs for unauthorized usage
   - Verify environment isolation is working

2. **Investigation**:
   - Identify how keys were exposed
   - Check for data access or modification
   - Review access logs for suspicious activity

3. **Prevention**:
   - Implement additional environment detection
   - Add monitoring for key exposure
   - Update deployment procedures

### Environment Compromise Response

1. **Detection Indicators**:
   - Development keys working in production
   - Unexpected environment variable changes
   - Unusual authentication patterns

2. **Response Actions**:
   - Immediately revoke compromised keys
   - Force environment re-validation
   - Enable additional security logging
   - Investigate access patterns

## 📚 Best Practices Summary

### ✅ DO
- Use separate API keys for each environment
- Generate cryptographically secure keys (64+ chars)
- Implement multi-factor environment detection  
- Monitor authentication events continuously
- Use structured logging in production
- Set conservative rate limits
- Validate keys on server startup
- Use HTTPS everywhere

### ❌ DON'T
- Use the same keys across environments
- Include development patterns in production keys
- Rely solely on NODE_ENV for environment detection
- Store keys in code or configuration files
- Use predictable or weak API keys
- Skip key rotation procedures
- Disable security logging
- Allow fallback tokens in production

This security model ensures that development credentials can never be used as attack vectors in production, while maintaining development convenience and comprehensive security monitoring.
