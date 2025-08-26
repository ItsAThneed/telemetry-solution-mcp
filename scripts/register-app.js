#!/usr/bin/env node

/**
 * App Registration CLI Tool
 * 
 * Interactive command-line tool for registering new applications
 * and generating API keys for the telemetry solution.
 * 
 * Usage:
 *   node scripts/register-app.js
 *   npm run register-app -- --app-name "MyApp" --email "dev@company.com"
 */

const readline = require('readline');
const crypto = require('crypto');
const fs = require('fs').promises;
const path = require('path');

// Parse command line arguments
const args = process.argv.slice(2);
const getArg = (name) => {
  const index = args.indexOf(`--${name}`);
  return index !== -1 ? args[index + 1] : null;
};

const rl = readline.createInterface({
  input: process.stdin,
  output: process.stdout
});

const question = (query) => new Promise(resolve => rl.question(query, resolve));

async function main() {
  console.log('🚀 Telemetry Solution - App Registration Tool\n');
  
  try {
    // Get app details
    const appName = getArg('app-name') || await question('App name: ');
    const contactEmail = getArg('email') || await question('Contact email: ');
    const description = getArg('description') || await question('App description (optional): ');
    
    // Validate inputs
    if (!appName || !contactEmail) {
      console.error('❌ App name and contact email are required');
      process.exit(1);
    }
    
    if (!isValidEmail(contactEmail)) {
      console.error('❌ Invalid email address');
      process.exit(1);
    }
    
    // Generate API key
    const apiKey = generateApiKey(appName);
    
    console.log('\n📋 Registration Details:');
    console.log(`   App Name: ${appName}`);
    console.log(`   Contact: ${contactEmail}`);
    console.log(`   Description: ${description || 'N/A'}`);
    console.log(`   API Key: ${apiKey}`);
    
    const confirm = await question('\n✅ Register this app? (y/N): ');
    
    if (confirm.toLowerCase() !== 'y' && confirm.toLowerCase() !== 'yes') {
      console.log('❌ Registration cancelled');
      process.exit(0);
    }
    
    // Save to configuration
    await saveAppConfig({
      appName,
      contactEmail,
      description,
      apiKey,
      createdAt: new Date().toISOString()
    });
    
    // Generate integration guide
    await generateIntegrationGuide(appName, apiKey);
    
    console.log('\n🎉 App registered successfully!');
    console.log('\n📁 Files generated:');
    console.log(`   - apps/${sanitizeFilename(appName)}.json (app config)`);
    console.log(`   - apps/${sanitizeFilename(appName)}-integration.md (setup guide)`);
    console.log(`   - apps/${sanitizeFilename(appName)}.env (environment template)`);
    
    console.log('\n📧 Next steps:');
    console.log('   1. Share the integration guide with the development team');
    console.log('   2. Securely distribute the API key');
    console.log('   3. Update environment variables in production');
    console.log('   4. Test the integration using the provided examples');
    
  } catch (error) {
    console.error('❌ Registration failed:', error.message);
    process.exit(1);
  } finally {
    rl.close();
  }
}

/**
 * Generate secure API key
 */
function generateApiKey(appName) {
  const prefix = appName.toLowerCase().replace(/[^a-z0-9]/g, '').substring(0, 8);
  const random = crypto.randomBytes(32).toString('hex');
  return `${prefix}_${random}`;
}

/**
 * Validate email address
 */
function isValidEmail(email) {
  const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
  return emailRegex.test(email);
}

/**
 * Sanitize filename
 */
function sanitizeFilename(name) {
  return name.toLowerCase().replace(/[^a-z0-9]/g, '-').replace(/-+/g, '-');
}

/**
 * Save app configuration
 */
async function saveAppConfig(config) {
  const appsDir = path.join(process.cwd(), 'apps');
  
  // Create apps directory if it doesn't exist
  try {
    await fs.mkdir(appsDir, { recursive: true });
  } catch (error) {
    // Directory might already exist
  }
  
  const filename = `${sanitizeFilename(config.appName)}.json`;
  const filepath = path.join(appsDir, filename);
  
  await fs.writeFile(filepath, JSON.stringify(config, null, 2));
  
  // Also save environment template
  const envTemplate = `# Telemetry Configuration for ${config.appName}
TELEMETRY_API_URL="http://localhost:3001/api/v1"
TELEMETRY_API_KEY="${config.apiKey}"

# Production URL (update for production)
# TELEMETRY_API_URL="https://your-api-domain.com/api/v1"
`;
  
  const envFilepath = path.join(appsDir, `${sanitizeFilename(config.appName)}.env`);
  await fs.writeFile(envFilepath, envTemplate);
}

/**
 * Generate integration guide
 */
async function generateIntegrationGuide(appName, apiKey) {
  const guide = `# ${appName} - Telemetry Integration Guide

## Quick Start

### 1. Environment Setup

Add to your environment variables:
\`\`\`bash
TELEMETRY_API_URL="http://localhost:3001/api/v1"
TELEMETRY_API_KEY="${apiKey}"
\`\`\`

### 2. Basic Integration

#### Start Session
\`\`\`bash
curl -X POST "$TELEMETRY_API_URL/sessions/start" \\
  -H "Authorization: Bearer $TELEMETRY_API_KEY" \\
  -H "Content-Type: application/json" \\
  -d '{
    "identity": "unique-device-signature",
    "app_name": "${appName}",
    "app_version": "1.0.0",
    "user_id": "optional-user-id"
  }'
\`\`\`

#### Log Action
\`\`\`bash
curl -X POST "$TELEMETRY_API_URL/actions" \\
  -H "Authorization: Bearer $TELEMETRY_API_KEY" \\
  -H "Content-Type: application/json" \\
  -d '{
    "iau_id": "your-iau-id-from-session-start",
    "session_id": "your-session-id",
    "category": "Button Press",
    "subcategory": "Login Button",
    "data_type": "text",
    "data_value": "user_clicked_login",
    "data_description": "User initiated login process"
  }'
\`\`\`

#### End Session
\`\`\`bash
curl -X POST "$TELEMETRY_API_URL/sessions/end" \\
  -H "Authorization: Bearer $TELEMETRY_API_KEY" \\
  -H "Content-Type: application/json" \\
  -d '{
    "session_id": "your-session-id"
  }'
\`\`\`

## SDK Integration Examples

### JavaScript/Node.js
\`\`\`javascript
class TelemetryClient {
  constructor(apiUrl, apiKey) {
    this.apiUrl = apiUrl;
    this.apiKey = apiKey;
    this.sessionId = null;
    this.iauId = null;
  }
  
  async startSession(identity, appVersion, userId = null) {
    const response = await fetch(\`\${this.apiUrl}/sessions/start\`, {
      method: 'POST',
      headers: {
        'Authorization': \`Bearer \${this.apiKey}\`,
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({
        identity,
        app_name: '${appName}',
        app_version: appVersion,
        user_id: userId
      })
    });
    
    const data = await response.json();
    if (data.success) {
      this.sessionId = data.data.session_id;
      this.iauId = data.data.iau_id;
    }
    
    return data;
  }
  
  async logAction(category, subcategory = null, dataValue = null) {
    if (!this.sessionId || !this.iauId) {
      throw new Error('Session not started');
    }
    
    return fetch(\`\${this.apiUrl}/actions\`, {
      method: 'POST',
      headers: {
        'Authorization': \`Bearer \${this.apiKey}\`,
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({
        iau_id: this.iauId,
        session_id: this.sessionId,
        category,
        subcategory,
        data_value: dataValue
      })
    });
  }
  
  async endSession() {
    if (!this.sessionId) return;
    
    const result = await fetch(\`\${this.apiUrl}/sessions/end\`, {
      method: 'POST',
      headers: {
        'Authorization': \`Bearer \${this.apiKey}\`,
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({
        session_id: this.sessionId
      })
    });
    
    this.sessionId = null;
    this.iauId = null;
    return result;
  }
}

// Usage
const telemetry = new TelemetryClient(
  process.env.TELEMETRY_API_URL,
  process.env.TELEMETRY_API_KEY
);

await telemetry.startSession('device-123', '1.0.0', 'user-456');
await telemetry.logAction('Page View', 'Dashboard');
await telemetry.endSession();
\`\`\`

### Python
\`\`\`python
import requests
import os

class TelemetryClient:
    def __init__(self, api_url, api_key):
        self.api_url = api_url
        self.api_key = api_key
        self.session_id = None
        self.iau_id = None
        
    def _headers(self):
        return {
            'Authorization': f'Bearer {self.api_key}',
            'Content-Type': 'application/json'
        }
    
    def start_session(self, identity, app_version, user_id=None):
        response = requests.post(
            f'{self.api_url}/sessions/start',
            headers=self._headers(),
            json={
                'identity': identity,
                'app_name': '${appName}',
                'app_version': app_version,
                'user_id': user_id
            }
        )
        
        data = response.json()
        if data['success']:
            self.session_id = data['data']['session_id']
            self.iau_id = data['data']['iau_id']
            
        return data
    
    def log_action(self, category, subcategory=None, data_value=None):
        if not self.session_id:
            raise Exception('Session not started')
            
        return requests.post(
            f'{self.api_url}/actions',
            headers=self._headers(),
            json={
                'iau_id': self.iau_id,
                'session_id': self.session_id,
                'category': category,
                'subcategory': subcategory,
                'data_value': data_value
            }
        )

# Usage
telemetry = TelemetryClient(
    os.getenv('TELEMETRY_API_URL'),
    os.getenv('TELEMETRY_API_KEY')
)

telemetry.start_session('device-123', '1.0.0')
telemetry.log_action('User Action', 'Login Attempt')
\`\`\`

## 🔒 Enhanced Security Features

**NEW**: The telemetry system now includes advanced security features to prevent unauthorized access:

- **Session Tokens**: Each session gets a cryptographic token bound to device identity
- **Replay Attack Prevention**: Sessions cannot be transferred between devices
- **Automatic Token Renewal**: SDKs handle expired sessions transparently

### Recommended: Use Generated SDKs

For the best security and developer experience, generate official SDKs:

\`\`\`bash
# Generate SDKs with enhanced security features
node scripts/generate-sdk.js "${appName}" "${apiKey.substring(0, 16)}..."

# This creates JavaScript and Python SDKs with:
# - Automatic session token handling
# - Device identity binding  
# - Transparent error recovery
# - Enhanced security validation
\`\`\`

### Manual Integration Security Notes

If integrating manually (not recommended for production):

1. **Include Session Tokens**: All telemetry requests should include \`session_token\` and \`identity\` fields
2. **Handle Session Expiry**: Implement logic to handle \`SESSION_EXPIRED\` responses
3. **Device Identity Consistency**: Use the same identity string throughout the session
4. **API Key Security**: Store the API key in environment variables, never in code
5. **HTTPS**: Always use HTTPS in production
6. **Rate Limiting**: Be aware of 1000 requests/hour limit

## Support

- **Contact**: Generated for ${appName}
- **Documentation**: See main API documentation
- **Issues**: Report via GitHub issues

---
Generated: ${new Date().toISOString()}
API Key: ${apiKey}
`;

  const appsDir = path.join(process.cwd(), 'apps');
  const filename = `${sanitizeFilename(appName)}-integration.md`;
  const filepath = path.join(appsDir, filename);
  
  await fs.writeFile(filepath, guide);
}

// Run if called directly
if (require.main === module) {
  main().catch(console.error);
}

module.exports = { main, generateApiKey };