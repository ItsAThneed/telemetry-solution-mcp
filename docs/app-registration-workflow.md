# App Registration & Integration Workflow

This document explains the complete process for registering new applications with the telemetry solution and distributing API keys securely.

## 🏢 Registration Workflow Overview

### 1. **Admin Registration Process**
### 2. **SDK Generation & Distribution** 
### 3. **App Integration**
### 4. **Security & Monitoring**

---

## 1. 🔐 Admin Registration Process

### Interactive Registration
```bash
# Interactive mode - asks for details
npm run register-app

# Command line mode - provide all details
npm run register-app -- --app-name "MyMobileApp" --email "dev@company.com" --description "iOS mobile application"
```

### What This Creates
- **App Configuration**: `apps/mymobileapp.json`
- **Environment Template**: `apps/mymobileapp.env`
- **Integration Guide**: `apps/mymobileapp-integration.md`
- **API Key**: Secure, app-specific key generated

### Example Registration Output
```
🚀 Telemetry Solution - App Registration Tool

App name: MyMobileApp
Contact email: dev@company.com
App description: iOS mobile application

📋 Registration Details:
   App Name: MyMobileApp
   Contact: dev@company.com
   Description: iOS mobile application
   API Key: mymobile_a1b2c3d4e5f6g7h8i9j0k1l2m3n4o5p6q7r8s9t0u1v2w3x4y5z6

✅ Register this app? (y/N): y

🎉 App registered successfully!

📁 Files generated:
   - apps/mymobileapp.json (app config)
   - apps/mymobileapp-integration.md (setup guide)
   - apps/mymobileapp.env (environment template)

📧 Next steps:
   1. Share the integration guide with the development team
   2. Securely distribute the API key
   3. Update environment variables in production
   4. Test the integration using the provided examples
```

---

## 2. 📦 SDK Generation & Distribution

### Generate SDKs for Multiple Languages
```bash
# Generate JavaScript and Python SDKs
npm run generate-sdk MyMobileApp mymobile_a1b2c3d4e5f6g7h8i9j0k1l2m3n4o5p6q7r8s9t0u1v2w3x4y5z6
```

### What Gets Generated
```
sdks/mymobileapp/
├── telemetry-sdk.js        # JavaScript/Node.js SDK
├── telemetry_sdk.py        # Python SDK
├── package.json            # NPM package config
└── setup.py               # Python package config
```

### SDK Features
- **Auto Device Fingerprinting**: Generates unique hardware signatures
- **Session Management**: Automatic session start/end
- **Action Logging**: Simple API for tracking user actions
- **Error Logging**: Built-in error and feedback reporting
- **Batch Operations**: Efficient bulk logging
- **Environment Detection**: Works in browser and Node.js

---

## 3. 🔧 App Integration

### Method 1: Direct API Integration

#### Environment Setup
```bash
# Add to app's .env file
TELEMETRY_API_URL="https://your-api-domain.com/api/v1"
TELEMETRY_API_KEY="mymobile_a1b2c3d4e5f6g7h8i9j0k1l2m3n4o5p6q7r8s9t0u1v2w3x4y5z6"
```

#### Basic Usage (cURL example)
```bash
# 1. Start session
curl -X POST "$TELEMETRY_API_URL/sessions/start" \
  -H "Authorization: Bearer $TELEMETRY_API_KEY" \
  -H "Content-Type: application/json" \
  -d '{
    "identity": "iPhone-12-ABC123-hardware-signature",
    "app_name": "MyMobileApp",
    "app_version": "2.1.0",
    "user_id": "user123"
  }'

# Response: { "success": true, "data": { "session_id": "...", "iau_id": "..." } }

# 2. Log actions
curl -X POST "$TELEMETRY_API_URL/actions" \
  -H "Authorization: Bearer $TELEMETRY_API_KEY" \
  -H "Content-Type: application/json" \
  -d '{
    "iau_id": "iau-id-from-session-start",
    "session_id": "session-id-from-start", 
    "category": "Button Press",
    "subcategory": "Login Button",
    "data_value": "user_clicked_login"
  }'

# 3. End session
curl -X POST "$TELEMETRY_API_URL/sessions/end" \
  -H "Authorization: Bearer $TELEMETRY_API_KEY" \
  -H "Content-Type: application/json" \
  -d '{ "session_id": "session-id" }'
```

### Method 2: SDK Integration

#### JavaScript/Node.js
```javascript
const TelemetrySDK = require('./telemetry-sdk');

const telemetry = new TelemetrySDK({
  apiUrl: process.env.TELEMETRY_API_URL,
  apiKey: process.env.TELEMETRY_API_KEY,
  appName: 'MyMobileApp',
  appVersion: '2.1.0'
});

// Session management
await telemetry.startSession('user123');
await telemetry.logAction('Page View', { subcategory: 'Dashboard' });
await telemetry.logAction('Button Press', { 
  subcategory: 'Export Data',
  dataValue: 'csv_export',
  description: 'User exported data as CSV'
});
await telemetry.endSession();

// Error logging
await telemetry.logError('Network connection failed', JSON.stringify(errorDetails));

// User feedback
await telemetry.logFeedback('Feedback', 'The export feature is very useful!');

// Batch operations (for performance)
await telemetry.logActionsBatch([
  { category: 'Page View', subcategory: 'Profile' },
  { category: 'Form Submit', subcategory: 'Profile Update' },
  { category: 'API Call', subcategory: 'Save Profile' }
]);
```

#### Python
```python
from telemetry_sdk import TelemetrySDK, TelemetrySession

# Direct usage
telemetry = TelemetrySDK(
    api_url=os.getenv('TELEMETRY_API_URL'),
    api_key=os.getenv('TELEMETRY_API_KEY'),
    app_name='MyMobileApp',
    app_version='2.1.0'
)

telemetry.start_session('user123')
telemetry.log_action('User Login', subcategory='OAuth', data_value='google')
telemetry.log_action('Data Export', data_type='text', data_value='csv')
telemetry.end_session()

# Context manager (auto session management)
with TelemetrySession(user_id='user123') as telemetry:
    telemetry.log_action('Page View', 'Dashboard')
    telemetry.log_action('Button Click', 'Generate Report')
    # Session automatically ends, errors logged if exception occurs
```

#### iOS (Swift) - Custom Implementation
```swift
class TelemetryClient {
    private let apiUrl: String
    private let apiKey: String
    private let appName: String
    private var sessionId: String?
    private var iauId: String?
    
    init(apiUrl: String, apiKey: String, appName: String) {
        self.apiUrl = apiUrl
        self.apiKey = apiKey
        self.appName = appName
    }
    
    func startSession(userId: String? = nil) async {
        let identity = generateDeviceIdentity()
        
        let payload = [
            "identity": identity,
            "app_name": appName,
            "app_version": Bundle.main.infoDictionary?["CFBundleShortVersionString"] as? String ?? "1.0",
            "user_id": userId
        ]
        
        // HTTP request implementation...
    }
    
    private func generateDeviceIdentity() -> String {
        let device = UIDevice.current
        let components = [
            device.identifierForVendor?.uuidString ?? "unknown",
            device.systemName,
            device.systemVersion,
            device.model
        ]
        return "ios_" + components.joined(separator: "|").sha256
    }
}
```

---

## 4. 🛡️ Security & Distribution

### API Key Security Best Practices

#### ✅ Secure Storage
```bash
# Environment variables (recommended)
export TELEMETRY_API_KEY="your-key-here"

# Docker secrets
docker secret create telemetry_key /path/to/key/file

# Kubernetes secrets
kubectl create secret generic telemetry-secret --from-literal=api-key="your-key-here"

# Mobile apps - use keychain/keystore
```

#### ❌ What NOT to Do
```javascript
// ❌ NEVER hardcode in source code
const API_KEY = "mymobile_a1b2c3d4e5f6g7h8i9j0k1l2m3n4o5p6";

// ❌ NEVER commit to version control
// .env files should be in .gitignore

// ❌ NEVER expose in client-side code
const config = {
  telemetryKey: "exposed-in-browser" // Visible to users!
};
```

### Distribution Methods

#### Method 1: Secure Configuration Management
```bash
# Use tools like HashiCorp Vault, AWS Secrets Manager, etc.
vault kv put secret/myapp telemetry_key="your-key-here"

# App retrieves at runtime
TELEMETRY_API_KEY=$(vault kv get -field=telemetry_key secret/myapp)
```

#### Method 2: CI/CD Pipeline Integration
```yaml
# GitHub Actions example
- name: Deploy with secrets
  env:
    TELEMETRY_API_KEY: ${{ secrets.TELEMETRY_API_KEY }}
  run: |
    echo "TELEMETRY_API_KEY=$TELEMETRY_API_KEY" >> .env
    npm run deploy
```

#### Method 3: Team Distribution
```markdown
## For Development Team

1. **Integration Guide**: Share `apps/myapp-integration.md`
2. **SDK Package**: Distribute generated SDK files
3. **Test API Key**: Provide development/staging key
4. **Production Key**: Distribute via secure channel (password manager, encrypted email)

## Key Rotation Schedule
- Development: Every 90 days
- Production: Every 30 days
- Emergency: Immediate rotation if compromised
```

---

## 5. 📊 Management & Monitoring

### Admin API for Key Management

#### List Registered Apps
```bash
curl -X GET "http://localhost:3001/api/v1/admin/apps" \
  -H "Authorization: Bearer $ADMIN_API_KEY"
```

#### Rotate API Key
```bash
curl -X POST "http://localhost:3001/api/v1/admin/apps/app-id/rotate-key" \
  -H "Authorization: Bearer $ADMIN_API_KEY"
```

#### Revoke App Access
```bash
curl -X DELETE "http://localhost:3001/api/v1/admin/apps/app-id/revoke" \
  -H "Authorization: Bearer $ADMIN_API_KEY"
```

### Monitoring & Alerts

#### Failed Authentication Monitoring
```javascript
// From auth.js - logs invalid attempts
console.warn(`🔒 Invalid API key attempt from IP: ${req.ip}, User-Agent: ${req.get('User-Agent')}`);
```

#### Usage Analytics
```sql
-- Query for app usage statistics
SELECT 
  app_name,
  COUNT(DISTINCT identity_id) as unique_devices,
  COUNT(*) as total_sessions,
  MAX(session_start) as last_activity
FROM sessions s
JOIN iau_combinations iau ON s.iau_id = iau.id
JOIN apps a ON iau.app_id = a.id
GROUP BY app_name
ORDER BY total_sessions DESC;
```

---

## 6. 🚀 Production Deployment

### Environment Configuration
```bash
# Production environment variables
NODE_ENV=production
API_PORT=8080
DATABASE_URL="postgresql://user:pass@prod-db:5432/telemetry"

# Admin access
ADMIN_API_KEY="secure-admin-key-for-app-management"

# Multiple API keys
API_KEY="primary-api-key"
API_KEYS="mobile-key,web-key,partner-key,analytics-key"

# Security settings
CORS_ORIGINS="https://app1.com,https://app2.com"
RATE_LIMIT_MAX_REQUESTS=2000
```

### App Registration Workflow
```mermaid
graph TD
    A[Development Team Requests Access] --> B[Admin Reviews Request]
    B --> C{Approve?}
    C -->|Yes| D[Run Registration Script]
    C -->|No| E[Request Denied]
    D --> F[Generate API Key & SDK]
    F --> G[Share Integration Guide]
    G --> H[Team Integrates SDK]
    H --> I[Test Integration]
    I --> J{Tests Pass?}
    J -->|Yes| K[Deploy to Production]
    J -->|No| L[Debug & Fix]
    L --> I
    K --> M[Monitor Usage]
```

This workflow ensures secure, trackable app registration with proper key management and distribution, making it easy for development teams to integrate telemetry while maintaining security and administrative oversight.

---

## Summary

**How Apps Get Registered:**
1. Admin runs `npm run register-app`
2. Generates unique API key and integration materials
3. Creates SDK packages for easy integration

**How Apps Learn About The Solution:**
1. Integration guide with examples and documentation
2. Generated SDK packages with built-in functionality
3. Environment templates for configuration
4. Testing examples and best practices

**Security & Management:**
1. API keys never hardcoded, always in environment variables
2. Admin endpoints for key rotation and revocation
3. Monitoring and logging of authentication attempts
4. Multiple distribution methods for different environments