# Security Guide

**© 2025 ItsAThneed. All Rights Reserved.**

*This document is part of the Telemetry Solution MCP system and is proprietary and confidential. Unauthorized distribution or copying is prohibited.*

---

## Overview

This security guide outlines the comprehensive security measures implemented in the Telemetry Solution MCP system and provides best practices for secure deployment, operation, and maintenance.

## Security Architecture

### Defense in Depth Strategy

The system implements multiple layers of security controls:

1. **Network Security**: TLS encryption, firewall rules, CDN protection
2. **Authentication & Authorization**: Multi-tier API keys, session tokens
3. **Application Security**: Input validation, SQL injection prevention, XSS protection
4. **Data Security**: Encryption at rest and in transit, data anonymization
5. **Infrastructure Security**: Secure deployment practices, monitoring, auditing

### Security Principles

- **Zero Trust**: No implicit trust, verify all requests
- **Least Privilege**: Minimal access rights for all components
- **Defense in Depth**: Multiple security layers
- **Privacy by Design**: Data protection built into the architecture
- **Continuous Security**: Ongoing monitoring and threat detection

## Authentication & Authorization

### 1. API Key Management

**Key Generation**:
```javascript
// Cryptographically secure API key generation
const crypto = require('crypto');
const apiKey = crypto.randomBytes(32).toString('hex');
```

**Key Storage**:
- Environment variables (never in code)
- Encrypted configuration files
- Secrets management systems (AWS Secrets Manager, Azure Key Vault)

**Key Types**:
- **Standard Keys**: Regular application access (1,000 req/hour)
- **Admin Keys**: Application registration and management (10,000 req/hour)
- **Development Keys**: Testing and development environments

### 2. Session Security

**Cryptographic Session Tokens**:
```javascript
// HMAC-SHA256 session token generation
const sessionToken = crypto
  .createHmac('sha256', process.env.SESSION_SECRET)
  .update(`${sessionId}:${deviceId}:${timestamp}`)
  .digest('hex');
```

**Device Binding**:
- Sessions are bound to device fingerprints
- Prevents cross-device session theft
- Automatic invalidation on device changes

**Session Lifecycle**:
- 1-hour automatic timeout
- Heartbeat extension mechanism
- Secure session termination
- Audit logging of all session events

### 3. Bearer Token Authentication

**Implementation**:
```javascript
const authHeader = request.headers.authorization;
if (!authHeader?.startsWith('Bearer ')) {
  throw new AuthenticationError('Invalid authorization header');
}
const token = authHeader.substring(7);
```

**Security Features**:
- Constant-time comparison to prevent timing attacks
- Rate limiting per API key
- Request correlation IDs for audit trails
- Automatic token validation and expiration

## Input Validation & Sanitization

### 1. Comprehensive Validation

**UUID Validation**:
```javascript
const uuidPattern = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

validateUUID(uuid) {
  if (!this.uuidPattern.test(uuid)) {
    throw new Error('Invalid UUID format');
  }
  
  // Prevent null UUIDs
  if (uuid === '00000000-0000-0000-0000-000000000000') {
    throw new Error('Null UUID not allowed');
  }
}
```

**Date Range Validation**:
```javascript
validateDateRange(dateRange) {
  const { start_date, end_date } = dateRange;
  
  const startDate = new Date(start_date);
  const endDate = new Date(end_date);
  
  // Prevent time-based attacks
  if (startDate >= endDate) {
    throw new Error('Invalid date range');
  }
  
  // Limit query scope to prevent resource exhaustion
  const daysDiff = (endDate - startDate) / (1000 * 60 * 60 * 24);
  if (daysDiff > 365) {
    throw new Error('Date range too large (max 365 days)');
  }
}
```

### 2. SQL Injection Prevention

**Parameterized Queries (Prisma)**:
```javascript
// Safe - uses parameterized queries
const sessions = await prisma.session.findMany({
  where: {
    app_id: appId,           // Parameter binding
    session_start: {
      gte: new Date(startDate)  // Type-safe date handling
    }
  }
});

// NEVER use string concatenation
// const query = `SELECT * FROM sessions WHERE app_id = '${appId}'`; // DANGEROUS
```

**Additional Protections**:
- Input sanitization for all user-provided data
- Whitelist validation for enum values
- Length limits on all string inputs
- Type validation for all parameters

### 3. XSS Prevention

**Output Encoding**:
```javascript
// Sanitize user feedback before storage
sanitizeString(input, options = {}) {
  let sanitized = input;
  
  // Remove HTML tags
  sanitized = sanitized.replace(/<[^>]*>/g, '');
  
  // Remove script content
  sanitized = sanitized.replace(/javascript:/gi, '');
  sanitized = sanitized.replace(/vbscript:/gi, '');
  
  // Remove event handlers
  sanitized = sanitized.replace(/on\w+=/gi, '');
  
  return sanitized.trim();
}
```

**Content Security Policy**:
```javascript
app.use(helmet({
  contentSecurityPolicy: {
    directives: {
      defaultSrc: ["'self'"],
      scriptSrc: ["'self'", "'unsafe-inline'"],  // Minimal inline scripts
      styleSrc: ["'self'", "'unsafe-inline'"],   // Required for React
      imgSrc: ["'self'", "data:", "https:"],
      connectSrc: ["'self'", "https://api.yourdomain.com"],
      fontSrc: ["'self'"],
      objectSrc: ["'none'"],
      mediaSrc: ["'self'"],
      frameSrc: ["'none'"]
    }
  }
}));
```

## Authentication & Authorization

### 1. Row Level Security (RLS)

The dashboard authentication system uses Supabase's Row Level Security to enforce fine-grained access controls at the database level.

**User Roles System**:
```sql
-- User roles table with RLS enabled
CREATE TABLE user_roles (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID REFERENCES auth.users(id) ON DELETE CASCADE,
  role TEXT NOT NULL CHECK (role IN ('admin', 'viewer')),
  approved_at TIMESTAMP WITH TIME ZONE,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  UNIQUE(user_id)
);

ALTER TABLE user_roles ENABLE ROW LEVEL SECURITY;
```

**RLS Policies Implementation**:
```sql
-- Self-access policy: Users can read their own role
CREATE POLICY "Users can view own role" ON user_roles
  FOR SELECT USING (auth.uid() = user_id);

-- Admin management policy: Only approved admins can manage roles
CREATE POLICY "Admins can manage roles" ON user_roles
  FOR ALL USING (
    EXISTS (
      SELECT 1 FROM user_roles 
      WHERE user_id = auth.uid() 
      AND role = 'admin' 
      AND approved_at IS NOT NULL
    )
  );

-- Viewer restriction policy: Prevent unauthorized role changes
CREATE POLICY "Prevent role escalation" ON user_roles
  FOR UPDATE USING (
    -- Only admins can change roles, and they cannot change their own role
    EXISTS (
      SELECT 1 FROM user_roles 
      WHERE user_id = auth.uid() 
      AND role = 'admin' 
      AND approved_at IS NOT NULL
    ) 
    AND user_id != auth.uid()
  );
```

**Role-Based Access Control**:
```javascript
// Frontend role checking
export const useUserRole = () => {
  const [userRole, setUserRole] = useState(null);
  const [loading, setLoading] = useState(true);
  
  useEffect(() => {
    const checkUserRole = async () => {
      const { data: { user } } = await supabase.auth.getUser();
      
      if (user) {
        const { data, error } = await supabase
          .from('user_roles')
          .select('role, approved_at')
          .eq('user_id', user.id)
          .single();
          
        if (data && data.approved_at) {
          setUserRole(data.role);
        }
      }
      
      setLoading(false);
    };
    
    checkUserRole();
  }, []);
  
  return { userRole, loading, isAdmin: userRole === 'admin' };
};
```

**Admin User Management**:
```javascript
// Admin functions with RLS enforcement
export const adminService = {
  // Get all pending user requests (admin only)
  async getPendingUsers() {
    const { data, error } = await supabase
      .from('user_roles')
      .select(`
        id,
        user_id,
        role,
        approved_at,
        created_at,
        auth_users:user_id (email, created_at)
      `)
      .is('approved_at', null)
      .order('created_at', { ascending: false });
      
    if (error) throw error;
    return data;
  },
  
  // Approve user access (admin only)
  async approveUser(userId, role = 'viewer') {
    const { data, error } = await supabase
      .from('user_roles')
      .update({ 
        role,
        approved_at: new Date().toISOString() 
      })
      .eq('user_id', userId);
      
    if (error) throw error;
    return data;
  },
  
  // Revoke user access (admin only)
  async revokeUser(userId) {
    const { data, error } = await supabase
      .from('user_roles')
      .delete()
      .eq('user_id', userId);
      
    if (error) throw error;
    return data;
  }
};
```

### 2. Multi-Factor Authentication

**Optional MFA Setup**:
```javascript
// Enable MFA for admin users
const enableMFA = async () => {
  const { data, error } = await supabase.auth.mfa.enroll({
    factorType: 'totp'
  });
  
  if (error) throw error;
  
  // Show QR code to user
  return data;
};

// Verify MFA during admin operations
const verifyMFA = async (factorId, challengeId, code) => {
  const { data, error } = await supabase.auth.mfa.verify({
    factorId,
    challengeId,
    code
  });
  
  return { data, error };
};
```

### 3. OAuth Security

**OAuth Provider Security**:
```javascript
// Secure OAuth configuration
export const authConfig = {
  google: {
    provider: 'google',
    options: {
      redirectTo: `${window.location.origin}/auth/callback`,
      scopes: 'openid email profile', // Minimal scopes
      queryParams: {
        access_type: 'online', // No refresh token needed
        prompt: 'consent'      // Always show consent screen
      }
    }
  },
  github: {
    provider: 'github',
    options: {
      redirectTo: `${window.location.origin}/auth/callback`,
      scopes: 'user:email'   // Minimal GitHub scopes
    }
  }
};

// Security headers for OAuth
const secureSignIn = async (provider) => {
  // Generate state parameter for CSRF protection
  const state = crypto.randomUUID();
  sessionStorage.setItem('oauth_state', state);
  
  const { data, error } = await supabase.auth.signInWithOAuth({
    ...authConfig[provider],
    options: {
      ...authConfig[provider].options,
      queryParams: {
        ...authConfig[provider].options.queryParams,
        state
      }
    }
  });
  
  return { data, error };
};
```

**OAuth Callback Security**:
```javascript
// Secure callback handling
export const handleOAuthCallback = async () => {
  const urlParams = new URLSearchParams(window.location.search);
  const state = urlParams.get('state');
  const storedState = sessionStorage.getItem('oauth_state');
  
  // Verify state parameter (CSRF protection)
  if (state !== storedState) {
    throw new Error('Invalid OAuth state parameter');
  }
  
  // Clear stored state
  sessionStorage.removeItem('oauth_state');
  
  // Process the callback
  const { data, error } = await supabase.auth.getSession();
  return { data, error };
};
```

## Data Protection

### 1. Encryption at Rest

**Database Encryption**:
```sql
-- Enable transparent data encryption
ALTER DATABASE telemetry SET encryption = 'on';

-- Encrypt sensitive columns
CREATE TABLE user_feedback (
  id UUID PRIMARY KEY,
  feedback_text TEXT,
  feedback_encrypted BYTEA, -- Encrypted version
  encryption_key_id INTEGER
);
```

**Application-Level Encryption**:
```javascript
const crypto = require('crypto');

// Encrypt sensitive data before storage
function encryptData(plaintext, key) {
  const iv = crypto.randomBytes(16);
  const cipher = crypto.createCipher('aes-256-gcm', key);
  const encrypted = Buffer.concat([cipher.update(plaintext, 'utf8'), cipher.final()]);
  const authTag = cipher.getAuthTag();
  
  return {
    encrypted: encrypted.toString('hex'),
    iv: iv.toString('hex'),
    authTag: authTag.toString('hex')
  };
}
```

### 2. Encryption in Transit

**TLS Configuration**:
```javascript
// Minimum TLS 1.2
const tlsOptions = {
  secureProtocol: 'TLSv1_2_method',
  ciphers: [
    'ECDHE-RSA-AES256-GCM-SHA384',
    'ECDHE-RSA-AES128-GCM-SHA256',
    'ECDHE-RSA-AES256-SHA384',
    'ECDHE-RSA-AES128-SHA256'
  ].join(':'),
  honorCipherOrder: true
};
```

**Certificate Pinning** (for mobile apps):
```javascript
// Pin certificates to prevent MITM attacks
const expectedFingerprint = 'AA:BB:CC:DD:EE:FF...';

if (actualFingerprint !== expectedFingerprint) {
  throw new Error('Certificate pinning validation failed');
}
```

### 3. Data Anonymization

**Identity Protection**:
```javascript
// Hash user identities for privacy
function hashIdentity(identity, salt) {
  return crypto
    .createHash('sha256')
    .update(identity + salt)
    .digest('hex');
}

// Store only hashed versions for analytics
const hashedIdentity = hashIdentity(userIdentity, process.env.IDENTITY_SALT);
```

**Data Aggregation**:
```javascript
// Aggregate data to prevent individual identification
SELECT 
  DATE_TRUNC('day', session_start) as date,
  COUNT(*) as session_count,           -- No individual data
  AVG(duration_seconds) as avg_duration
FROM sessions 
WHERE app_id = $1 
GROUP BY DATE_TRUNC('day', session_start);
```

## Rate Limiting & DDoS Protection

### 1. Application-Level Rate Limiting

**Implementation**:
```javascript
class RateLimiter {
  constructor(maxRequests = 1000, windowMs = 3600000) {
    this.requests = new Map();
    this.maxRequests = maxRequests;
    this.windowMs = windowMs;
  }
  
  checkLimit(apiKey) {
    const now = Date.now();
    const windowStart = now - this.windowMs;
    
    if (!this.requests.has(apiKey)) {
      this.requests.set(apiKey, []);
    }
    
    const keyRequests = this.requests.get(apiKey);
    
    // Remove old requests
    const recentRequests = keyRequests.filter(time => time > windowStart);
    this.requests.set(apiKey, recentRequests);
    
    if (recentRequests.length >= this.maxRequests) {
      throw new Error('Rate limit exceeded');
    }
    
    recentRequests.push(now);
    return true;
  }
}
```

**Dynamic Rate Limiting**:
```javascript
// Implement progressive penalties for abuse
function getAdjustedLimit(apiKey, baseLimit) {
  const violations = getViolationCount(apiKey);
  
  if (violations > 10) return baseLimit * 0.1;  // 90% reduction
  if (violations > 5) return baseLimit * 0.5;   // 50% reduction
  if (violations > 2) return baseLimit * 0.75;  // 25% reduction
  
  return baseLimit;
}
```

### 2. Infrastructure Protection

**CloudFlare DDoS Protection**:
- Automatic DDoS mitigation
- Bot management and CAPTCHA challenges
- Geographic access controls
- Custom firewall rules

**AWS Shield/WAF Configuration**:
```json
{
  "Rules": [
    {
      "Name": "RateLimitRule",
      "Priority": 1,
      "Statement": {
        "RateBasedStatement": {
          "Limit": 2000,
          "AggregateKeyType": "IP"
        }
      },
      "Action": { "Block": {} }
    },
    {
      "Name": "SQLInjectionRule",
      "Priority": 2,
      "Statement": {
        "SqliMatchStatement": {
          "FieldToMatch": { "Body": {} },
          "TextTransformations": [
            { "Priority": 0, "Type": "URL_DECODE" }
          ]
        }
      },
      "Action": { "Block": {} }
    }
  ]
}
```

## Logging & Monitoring

### 1. Security Event Logging

**Authentication Events**:
```javascript
function logAuthEvent(event, details) {
  const logEntry = {
    timestamp: new Date().toISOString(),
    event: event,                    // 'AUTH_SUCCESS', 'AUTH_FAILURE', etc.
    ip_address: details.ip,
    user_agent: details.userAgent,
    api_key_hash: hashApiKey(details.apiKey),
    session_id: details.sessionId,
    risk_score: calculateRiskScore(details)
  };
  
  // Send to security monitoring system
  securityLogger.log(logEntry);
  
  // Alert on suspicious patterns
  if (logEntry.risk_score > 80) {
    alertSecurityTeam(logEntry);
  }
}
```

**Access Monitoring**:
```javascript
// Log all data access attempts
function logDataAccess(apiKey, resource, query) {
  dataAccessLogger.log({
    timestamp: new Date().toISOString(),
    api_key_hash: hashApiKey(apiKey),
    resource: resource,
    query_hash: hashQuery(query),
    result_count: query.resultCount,
    sensitive_data_accessed: containsSensitiveData(query)
  });
}
```

### 2. Anomaly Detection

**Behavioral Analysis**:
```javascript
function detectAnomalies(apiKey, request) {
  const historical = getHistoricalUsage(apiKey);
  const current = analyzeCurrentRequest(request);
  
  const anomalies = [];
  
  // Unusual request volume
  if (current.requestRate > historical.averageRate * 5) {
    anomalies.push('HIGH_REQUEST_VOLUME');
  }
  
  // Unusual query patterns
  if (current.queryComplexity > historical.averageComplexity * 3) {
    anomalies.push('COMPLEX_QUERY_PATTERN');
  }
  
  // Geographic anomaly
  if (current.location !== historical.primaryLocation) {
    anomalies.push('GEOGRAPHIC_ANOMALY');
  }
  
  return anomalies;
}
```

### 3. Real-time Alerting

**Alert Configuration**:
```javascript
const alertRules = [
  {
    name: 'Multiple Authentication Failures',
    condition: 'auth_failures > 10 in 5 minutes',
    severity: 'HIGH',
    action: 'BLOCK_IP_TEMP'
  },
  {
    name: 'Unusual Data Access Volume',
    condition: 'data_records_accessed > 10000 in 1 hour',
    severity: 'MEDIUM',
    action: 'NOTIFY_ADMIN'
  },
  {
    name: 'SQL Injection Attempt',
    condition: 'sql_injection_pattern_detected',
    severity: 'CRITICAL',
    action: 'BLOCK_IP_PERMANENT'
  }
];
```

## Incident Response

### 1. Security Incident Classification

**Severity Levels**:
- **CRITICAL**: Active security breach, data compromise
- **HIGH**: Potential breach, multiple failed attacks
- **MEDIUM**: Suspicious activity, policy violations
- **LOW**: Minor security events, informational

### 2. Response Procedures

**Immediate Response**:
```bash
#!/bin/bash
# Emergency security lockdown script

echo "Initiating security lockdown..."

# Block suspicious IPs
iptables -A INPUT -s $SUSPICIOUS_IP -j DROP

# Disable compromised API keys
node scripts/revoke-api-key.js $COMPROMISED_KEY

# Enable enhanced logging
export LOG_LEVEL="debug"
pm2 restart all

# Notify security team
curl -X POST "$SLACK_WEBHOOK" -d "{\"text\": \"Security incident detected: $INCIDENT_TYPE\"}"

echo "Security lockdown complete"
```

**Investigation Steps**:
1. **Contain**: Isolate affected systems
2. **Assess**: Determine scope and impact
3. **Eradicate**: Remove threats and vulnerabilities
4. **Recover**: Restore normal operations
5. **Document**: Record lessons learned

### 3. Data Breach Response

**Immediate Actions**:
```javascript
async function handleDataBreach(incidentDetails) {
  // 1. Stop data exposure
  await disableAffectedApiKeys(incidentDetails.affectedKeys);
  
  // 2. Preserve evidence
  await captureForensicEvidence(incidentDetails);
  
  // 3. Assess impact
  const impact = await assessBreachImpact(incidentDetails);
  
  // 4. Notify stakeholders
  await notifyStakeholders(impact);
  
  // 5. Begin recovery
  await initiateRecoveryProcedures(impact);
}
```

## Compliance & Privacy

### 1. GDPR Compliance

**Data Subject Rights**:
```javascript
// Right to access
async function exportUserData(identityId) {
  const userData = await prisma.session.findMany({
    where: { iau_combination: { identity_id: identityId } },
    include: { actions: true, errors: true }
  });
  
  return sanitizeExportData(userData);
}

// Right to erasure
async function deleteUserData(identityId) {
  await prisma.$transaction(async (tx) => {
    await tx.action.deleteMany({
      where: { session: { iau_combination: { identity_id: identityId } } }
    });
    
    await tx.session.deleteMany({
      where: { iau_combination: { identity_id: identityId } }
    });
    
    await tx.iauCombination.deleteMany({
      where: { identity_id: identityId }
    });
  });
}
```

**Data Processing Basis**:
- Legitimate interest for analytics
- Consent for marketing communications
- Contract performance for service delivery
- Legal obligation for security logging

### 2. Privacy by Design

**Data Minimization**:
```javascript
// Collect only necessary data
const sessionData = {
  app_version: request.app_version,
  // Don't collect: exact location, device model, etc.
  metadata: sanitizeMetadata(request.metadata)
};

function sanitizeMetadata(metadata) {
  const allowed = ['platform', 'browser_family', 'timezone'];
  return Object.keys(metadata)
    .filter(key => allowed.includes(key))
    .reduce((obj, key) => {
      obj[key] = metadata[key];
      return obj;
    }, {});
}
```

**Retention Policies**:
```javascript
// Automatic data deletion after retention period
async function enforceRetentionPolicy() {
  const cutoffDate = new Date();
  cutoffDate.setFullYear(cutoffDate.getFullYear() - 2); // 2-year retention
  
  await prisma.session.deleteMany({
    where: { session_start: { lt: cutoffDate } }
  });
}

// Run retention policy weekly
cron.schedule('0 2 * * 0', enforceRetentionPolicy);
```

## Security Testing

### 1. Automated Security Testing

**SAST (Static Analysis)**:
```json
{
  "scripts": {
    "security:audit": "npm audit && semgrep --config=auto src/",
    "security:secrets": "truffleHog --regex --entropy=False .",
    "security:dependencies": "snyk test"
  }
}
```

**DAST (Dynamic Analysis)**:
```bash
# OWASP ZAP automated scan
zap-baseline.py -t https://api.yourdomain.com \
  -g gen.conf \
  -r zap-report.html

# SQL injection testing
sqlmap -u "https://api.yourdomain.com/api/v1/analytics" \
  --headers="Authorization: Bearer test-key" \
  --batch --crawl=2
```

### 2. Penetration Testing

**Internal Testing Schedule**:
- Monthly: Automated vulnerability scans
- Quarterly: Manual penetration testing
- Annually: Comprehensive security audit

**External Testing**:
- Annual third-party penetration testing
- Bug bounty program for responsible disclosure
- Red team exercises for critical systems

### 3. Security Code Review

**Checklist for Code Reviews**:
- [ ] Input validation implemented
- [ ] SQL injection protection verified
- [ ] Authentication/authorization checks
- [ ] Error handling doesn't leak information
- [ ] Logging includes security events
- [ ] No hardcoded secrets or credentials
- [ ] Rate limiting implemented
- [ ] HTTPS enforced for all communications

## Security Configuration

### 1. Production Hardening

**Server Hardening**:
```bash
# Disable unnecessary services
systemctl disable apache2
systemctl disable ssh  # If not needed

# Configure secure SSH (if enabled)
echo "Protocol 2" >> /etc/ssh/sshd_config
echo "PermitRootLogin no" >> /etc/ssh/sshd_config
echo "PasswordAuthentication no" >> /etc/ssh/sshd_config

# Set up automatic security updates
echo 'Unattended-Upgrade::Automatic-Reboot "false";' >> /etc/apt/apt.conf.d/50unattended-upgrades
```

**Database Hardening**:
```sql
-- Remove default accounts
DROP ROLE IF EXISTS postgres;

-- Limit connection attempts
ALTER SYSTEM SET log_connections = 'on';
ALTER SYSTEM SET log_disconnections = 'on';
ALTER SYSTEM SET log_statement = 'all';

-- Enable SSL only
ALTER SYSTEM SET ssl = 'on';
ALTER SYSTEM SET ssl_cert_file = '/path/to/server.crt';
ALTER SYSTEM SET ssl_key_file = '/path/to/server.key';
```

### 2. Environment Security

**Environment Variables**:
```bash
# Secure environment file permissions
chmod 600 .env.production
chown app:app .env.production

# Use secrets management in production
export DATABASE_URL=$(aws ssm get-parameter --name "/telemetry/database-url" --with-decryption --query "Parameter.Value" --output text)
```

**Container Security**:
```dockerfile
# Use minimal base image
FROM node:18-alpine

# Create non-root user
RUN addgroup -g 1001 -S nodejs && \
    adduser -S telemetry -u 1001

# Set security headers
ENV NODE_ENV=production
ENV NODE_OPTIONS="--max-old-space-size=512"

# Run as non-root user
USER telemetry
```

## Security Checklist

### Development
- [ ] Secure coding practices followed
- [ ] Input validation implemented
- [ ] Authentication/authorization tested
- [ ] No hardcoded secrets
- [ ] Error handling doesn't leak information
- [ ] Security testing completed
- [ ] Code review includes security check

### Deployment
- [ ] TLS certificates configured
- [ ] Firewall rules implemented
- [ ] Database encryption enabled
- [ ] Access controls configured
- [ ] Monitoring and alerting active
- [ ] Backup encryption verified
- [ ] Incident response plan tested

### Operations
- [ ] Security logs monitored
- [ ] Regular security updates applied
- [ ] Access reviews conducted
- [ ] Penetration testing scheduled
- [ ] Compliance requirements met
- [ ] Staff security training completed
- [ ] Incident response procedures documented

## Contact Information

### Security Team
- **Security Officer**: security@itsathneed.com
- **Incident Response**: incident@itsathneed.com
- **Compliance**: compliance@itsathneed.com

### Responsible Disclosure
Report security vulnerabilities to: security@itsathneed.com

Include:
- Detailed description of the vulnerability
- Steps to reproduce the issue
- Potential impact assessment
- Suggested remediation (if any)

### Emergency Response
- **24/7 Security Hotline**: +1-XXX-XXX-XXXX
- **Escalation**: Automated alerts to security team
- **Communication**: Slack #security-incidents channel

---

*Security is an ongoing process. This guide should be reviewed and updated regularly to address emerging threats and changing requirements. For specific security concerns or questions, contact our security team at security@itsathneed.com*