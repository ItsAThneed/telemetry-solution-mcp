#!/usr/bin/env node

/**
 * SDK Generator
 * 
 * Generates client SDKs for different programming languages
 * to make integration easier for app developers.
 */

const fs = require('fs').promises;
const path = require('path');

async function generateJavaScriptSDK(appName, apiKey) {
  const sdk = `/**
 * ${appName} Telemetry SDK
 * 
 * Official JavaScript/TypeScript SDK for telemetry logging with enhanced security
 * Auto-generated on ${new Date().toISOString()}
 * 
 * Features:
 * - Automatic session token management for security
 * - Device identity binding to prevent replay attacks  
 * - Automatic session renewal on expiry
 * - Seamless error handling and retry logic
 * 
 * Basic Usage:
 * 
 * const telemetry = new TelemetrySDK({
 *   apiUrl: 'https://your-telemetry-server.com/api/v1',
 *   apiKey: 'your-api-key',
 *   appName: 'MyApp',
 *   appVersion: '1.0.0'
 * });
 * 
 * // Start session (gets device identity and session token automatically)
 * await telemetry.startSession('user123');
 * 
 * // Log actions (tokens handled automatically)
 * await telemetry.logAction('Button Press', { subcategory: 'Login' });
 * await telemetry.logAction('Page View', { dataValue: '/dashboard' });
 * 
 * // Session tokens are automatically renewed if expired
 * await telemetry.logError('Connection failed', 'Network timeout');
 * 
 * // End session when done
 * await telemetry.endSession();
 */

class TelemetrySDK {
  constructor(options = {}) {
    this.apiUrl = options.apiUrl || process.env.TELEMETRY_API_URL || 'http://localhost:3001/api/v1';
    this.apiKey = options.apiKey || process.env.TELEMETRY_API_KEY || '${apiKey}';
    this.appName = options.appName || '${appName}';
    this.appVersion = options.appVersion || '1.0.0';
    
    this.sessionId = null;
    this.sessionToken = null;
    this.iauId = null;
    this.identity = null;
    
    // Auto-detect environment
    this.isNode = typeof window === 'undefined';
    this.isBrowser = typeof window !== 'undefined';
  }
  
  /**
   * Generate or retrieve device identity
   */
  async getDeviceIdentity() {
    if (this.identity) return this.identity;
    
    if (this.isBrowser) {
      // Browser fingerprinting
      const canvas = document.createElement('canvas');
      const ctx = canvas.getContext('2d');
      ctx.textBaseline = 'top';
      ctx.font = '14px Arial';
      ctx.fillText('Device fingerprint', 2, 2);
      
      const fingerprint = [
        navigator.userAgent,
        navigator.language,
        screen.width + 'x' + screen.height,
        new Date().getTimezoneOffset(),
        canvas.toDataURL()
      ].join('|');
      
      this.identity = 'browser_' + btoa(fingerprint).substring(0, 32);
    } else {
      // Node.js environment
      const os = require('os');
      const crypto = require('crypto');
      
      const systemInfo = [
        os.hostname(),
        os.platform(),
        os.arch(),
        os.cpus()[0]?.model || 'unknown'
      ].join('|');
      
      this.identity = 'node_' + crypto.createHash('sha256').update(systemInfo).digest('hex').substring(0, 32);
    }
    
    return this.identity;
  }
  
  /**
   * Start telemetry session
   */
  async startSession(userId = null) {
    try {
      const identity = await this.getDeviceIdentity();
      
      const response = await this._makeRequest('/sessions/start', {
        method: 'POST',
        body: JSON.stringify({
          identity: identity,
          app_name: this.appName,
          app_version: this.appVersion,
          user_id: userId
        })
      });
      
      if (response.success) {
        this.sessionId = response.data.session_id;
        this.sessionToken = response.data.session_token;
        this.iauId = response.data.iau_id;
        console.log('📊 Telemetry session started:', this.sessionId);
        console.log('🔒 Session security token received');
        return response.data;
      } else {
        console.error('❌ Failed to start telemetry session:', response.error);
        return null;
      }
    } catch (error) {
      console.error('❌ Telemetry session start error:', error);
      return null;
    }
  }
  
  /**
   * Log an action with automatic session renewal
   */
  async logAction(category, options = {}) {
    if (!this.sessionId || !this.iauId || !this.identity) {
      console.warn('⚠️  Telemetry session not started - call startSession() first');
      return null;
    }
    
    return await this._makeSecureRequest('/actions', {
      iau_id: this.iauId,
      session_id: this.sessionId,
      session_token: this.sessionToken,
      identity: this.identity,
      category: category,
      subcategory: options.subcategory || null,
      data_type: options.dataType || 'text',
      data_value: options.dataValue || null,
      data_description: options.description || null
    });
  }
  
  /**
   * Log application error with automatic session renewal
   */
  async logError(errorDescription, supportingData = null) {
    if (!this.sessionId || !this.iauId || !this.identity) {
      console.warn('⚠️  Telemetry session not started');
      return null;
    }
    
    return await this._makeSecureRequest('/errors/application', {
      iau_id: this.iauId,
      session_id: this.sessionId,
      session_token: this.sessionToken,
      identity: this.identity,
      error_description: errorDescription,
      supporting_data: supportingData
    });
  }
  
  /**
   * Log user feedback with automatic session renewal
   */
  async logFeedback(category, description) {
    if (!this.sessionId || !this.iauId || !this.identity) {
      console.warn('⚠️  Telemetry session not started');
      return null;
    }
    
    return await this._makeSecureRequest('/errors/user-feedback', {
      iau_id: this.iauId,
      session_id: this.sessionId,
      session_token: this.sessionToken,
      identity: this.identity,
      category: category, // 'Feedback' or 'Error'
      description: description
    });
  }
  
  /**
   * End telemetry session
   */
  async endSession() {
    if (!this.sessionId) {
      return null;
    }
    
    try {
      const response = await this._makeRequest('/sessions/end', {
        method: 'POST',
        body: JSON.stringify({
          session_id: this.sessionId
        })
      });
      
      if (response.success) {
        console.log('📊 Telemetry session ended');
        this.sessionId = null;
        this.sessionToken = null;
        this.iauId = null;
        return response.data;
      } else {
        console.error('❌ Failed to end session:', response.error);
        return null;
      }
    } catch (error) {
      console.error('❌ Session end error:', error);
      return null;
    }
  }
  
  /**
   * Batch log multiple actions
   */
  async logActionsBatch(actions) {
    if (!this.sessionId || !this.iauId) {
      console.warn('⚠️  Telemetry session not started');
      return null;
    }
    
    try {
      const batchData = actions.map(action => ({
        iau_id: this.iauId,
        session_id: this.sessionId,
        category: action.category,
        subcategory: action.subcategory || null,
        data_type: action.dataType || 'text',
        data_value: action.dataValue || null,
        data_description: action.description || null
      }));
      
      const response = await this._makeRequest('/actions/batch', {
        method: 'POST',
        body: JSON.stringify({ actions: batchData })
      });
      
      return response;
    } catch (error) {
      console.error('❌ Batch action logging error:', error);
      return null;
    }
  }
  
  /**
   * Make secure request with session token validation and auto-retry
   * @private
   */
  async _makeSecureRequest(endpoint, data, retryCount = 0) {
    const MAX_RETRIES = 1;
    
    try {
      const response = await this._makeRequest(endpoint, {
        method: 'POST',
        body: JSON.stringify(data)
      });
      
      if (response.success) {
        return response.data;
      }
      
      // Handle session security errors with automatic renewal
      if (response.code === 'SESSION_EXPIRED' || 
          response.code === 'SESSION_EXPIRED_NEW_CREATED' ||
          response.code === 'INVALID_SESSION_TOKEN' ||
          response.code === 'IDENTITY_MISMATCH' ||
          response.code === 'SESSION_MISSING_SECURITY_DATA') {
        
        console.warn(\`🔒 Session security issue: \${response.code}\`);
        
        if (retryCount < MAX_RETRIES) {
          // Try to handle new session response
          if (response.code === 'SESSION_EXPIRED_NEW_CREATED') {
            console.log('🔄 Using provided replacement session');
            this.sessionId = response.new_session_id;
            this.sessionToken = response.new_session_token;
            
            // Update the data with new session info
            data.session_id = this.sessionId;
            data.session_token = this.sessionToken;
            
            // Retry the request
            return await this._makeSecureRequest(endpoint, data, retryCount + 1);
          } else {
            // Create entirely new session
            console.log('🔄 Creating new session due to security issue');
            const newSession = await this.startSession();
            
            if (newSession) {
              // Update the data with new session info
              data.session_id = this.sessionId;
              data.session_token = this.sessionToken;
              data.iau_id = this.iauId;
              
              // Retry the request
              return await this._makeSecureRequest(endpoint, data, retryCount + 1);
            }
          }
        }
        
        console.error('❌ Session renewal failed, cannot proceed');
        return null;
      }
      
      // Other errors
      console.error(\`❌ Request failed: \${response.error}\`);
      return null;
      
    } catch (error) {
      console.error(\`❌ Secure request error: \${error}\`);
      return null;
    }
  }

  /**
   * Make HTTP request with proper headers
   * @private
   */
  async _makeRequest(endpoint, options = {}) {
    const url = this.apiUrl + endpoint;
    
    const requestOptions = {
      headers: {
        'Authorization': \`Bearer \${this.apiKey}\`,
        'Content-Type': 'application/json',
        'User-Agent': \`\${this.appName}-SDK/1.0.0\`,
        ...options.headers
      },
      ...options
    };
    
    let response;
    
    if (this.isBrowser) {
      response = await fetch(url, requestOptions);
    } else {
      // Node.js
      const https = require(url.startsWith('https') ? 'https' : 'http');
      const { URL } = require('url');
      
      response = await new Promise((resolve, reject) => {
        const parsedUrl = new URL(url);
        const req = https.request({
          hostname: parsedUrl.hostname,
          port: parsedUrl.port,
          path: parsedUrl.pathname + parsedUrl.search,
          method: requestOptions.method || 'GET',
          headers: requestOptions.headers
        }, (res) => {
          let data = '';
          res.on('data', chunk => data += chunk);
          res.on('end', () => {
            resolve({
              ok: res.statusCode >= 200 && res.statusCode < 300,
              status: res.statusCode,
              json: () => Promise.resolve(JSON.parse(data))
            });
          });
        });
        
        req.on('error', reject);
        
        if (requestOptions.body) {
          req.write(requestOptions.body);
        }
        
        req.end();
      });
    }
    
    if (!response.ok) {
      throw new Error(\`HTTP \${response.status}\`);
    }
    
    return await response.json();
  }
}

// Auto-initialize in browser
if (typeof window !== 'undefined') {
  window.TelemetrySDK = TelemetrySDK;
}

// Export for Node.js
if (typeof module !== 'undefined' && module.exports) {
  module.exports = TelemetrySDK;
}

// Export for ES modules
if (typeof globalThis !== 'undefined') {
  globalThis.TelemetrySDK = TelemetrySDK;
}
`;

  return sdk;
}

async function generatePythonSDK(appName, apiKey) {
  return `"""
${appName} Telemetry SDK for Python

Official Python SDK for telemetry logging with enhanced security
Auto-generated on ${new Date().toISOString()}

Features:
- Automatic session token management for security
- Device identity binding to prevent replay attacks  
- Automatic session renewal on expiry
- Context manager support for easy session handling

Basic Usage:

# Simple usage
telemetry = TelemetrySDK(
    api_url='https://your-telemetry-server.com/api/v1',
    api_key='your-api-key',
    app_name='MyApp',
    app_version='1.0.0'
)

# Start session (gets device identity and session token automatically)
telemetry.start_session('user123')

# Log actions (tokens handled automatically)  
telemetry.log_action('Button Press', subcategory='Login')
telemetry.log_action('Page View', data_value='/dashboard')

# Session tokens are automatically renewed if expired
telemetry.log_error('Connection failed', 'Network timeout')

telemetry.end_session()

# Context manager usage (recommended)
with TelemetrySession(user_id="user123") as telemetry:
    telemetry.log_action("Page View", "Dashboard")
    telemetry.log_action("Button Click", "Export Data")
    # Session automatically ended, errors logged if exceptions occur
"""

import json
import hashlib
import platform
import socket
import os
import requests
from typing import Optional, Dict, Any, List
import uuid

class TelemetrySDK:
    def __init__(self, api_url: Optional[str] = None, api_key: Optional[str] = None, 
                 app_name: Optional[str] = None, app_version: str = "1.0.0"):
        self.api_url = api_url or os.getenv('TELEMETRY_API_URL', 'http://localhost:3001/api/v1')
        self.api_key = api_key or os.getenv('TELEMETRY_API_KEY', '${apiKey}')
        self.app_name = app_name or '${appName}'
        self.app_version = app_version
        
        self.session_id: Optional[str] = None
        self.session_token: Optional[str] = None
        self.iau_id: Optional[str] = None
        self.identity: Optional[str] = None
    
    def get_device_identity(self) -> str:
        """Generate or retrieve device identity"""
        if self.identity:
            return self.identity
            
        # Python environment fingerprinting
        system_info = [
            platform.node(),  # hostname
            platform.system(),  # OS
            platform.machine(),  # architecture
            platform.processor()  # processor
        ]
        
        system_string = '|'.join(filter(None, system_info))
        identity_hash = hashlib.sha256(system_string.encode()).hexdigest()[:32]
        self.identity = f'python_{identity_hash}'
        
        return self.identity
    
    def _make_secure_request(self, endpoint: str, data: Dict[str, Any], retry_count: int = 0) -> Optional[Dict[str, Any]]:
        """Make secure request with session token validation and auto-retry"""
        MAX_RETRIES = 1
        
        try:
            response = self._make_request(endpoint, 'POST', data)
            
            if response.get('success'):
                return response['data']
            
            # Handle session security errors with automatic renewal
            if response.get('code') in ['SESSION_EXPIRED', 'SESSION_EXPIRED_NEW_CREATED', 
                                       'INVALID_SESSION_TOKEN', 'IDENTITY_MISMATCH', 
                                       'SESSION_MISSING_SECURITY_DATA']:
                
                print(f"🔒 Session security issue: {response.get('code')}")
                
                if retry_count < MAX_RETRIES:
                    # Try to handle new session response
                    if response.get('code') == 'SESSION_EXPIRED_NEW_CREATED':
                        print('🔄 Using provided replacement session')
                        self.session_id = response.get('new_session_id')
                        self.session_token = response.get('new_session_token')
                        
                        # Update the data with new session info
                        data['session_id'] = self.session_id
                        data['session_token'] = self.session_token
                        
                        # Retry the request
                        return self._make_secure_request(endpoint, data, retry_count + 1)
                    else:
                        # Create entirely new session
                        print('🔄 Creating new session due to security issue')
                        new_session = self.start_session()
                        
                        if new_session:
                            # Update the data with new session info
                            data['session_id'] = self.session_id
                            data['session_token'] = self.session_token
                            data['iau_id'] = self.iau_id
                            
                            # Retry the request
                            return self._make_secure_request(endpoint, data, retry_count + 1)
                
                print('❌ Session renewal failed, cannot proceed')
                return None
            
            # Other errors
            print(f"❌ Request failed: {response.get('error')}")
            return None
            
        except Exception as e:
            print(f"❌ Secure request error: {e}")
            return None

    def _make_request(self, endpoint: str, method: str = 'GET', 
                      data: Optional[Dict] = None) -> Dict[str, Any]:
        """Make HTTP request with proper headers"""
        url = f"{self.api_url.rstrip('/')}/{endpoint.lstrip('/')}"
        
        headers = {
            'Authorization': f'Bearer {self.api_key}',
            'Content-Type': 'application/json',
            'User-Agent': f'{self.app_name}-SDK/1.0.0'
        }
        
        try:
            if method.upper() == 'POST':
                response = requests.post(url, json=data, headers=headers, timeout=30)
            else:
                response = requests.get(url, headers=headers, timeout=30)
            
            response.raise_for_status()
            return response.json()
            
        except requests.exceptions.RequestException as e:
            print(f"❌ Telemetry request failed: {e}")
            return {'success': False, 'error': str(e)}
    
    def start_session(self, user_id: Optional[str] = None) -> Optional[Dict[str, Any]]:
        """Start telemetry session"""
        try:
            identity = self.get_device_identity()
            
            response = self._make_request('/sessions/start', 'POST', {
                'identity': identity,
                'app_name': self.app_name,
                'app_version': self.app_version,
                'user_id': user_id
            })
            
            if response.get('success'):
                self.session_id = response['data']['session_id']
                self.session_token = response['data']['session_token']
                self.iau_id = response['data']['iau_id']
                print(f"📊 Telemetry session started: {self.session_id}")
                print("🔒 Session security token received")
                return response['data']
            else:
                print(f"❌ Failed to start telemetry session: {response.get('error')}")
                return None
                
        except Exception as e:
            print(f"❌ Telemetry session start error: {e}")
            return None
    
    def log_action(self, category: str, subcategory: Optional[str] = None,
                   data_type: str = 'text', data_value: Optional[str] = None,
                   description: Optional[str] = None) -> Optional[Dict[str, Any]]:
        """Log an action with automatic session renewal"""
        if not self.session_id or not self.iau_id or not self.identity:
            print("⚠️  Telemetry session not started - call start_session() first")
            return None
        
        return self._make_secure_request('/actions', {
            'iau_id': self.iau_id,
            'session_id': self.session_id,
            'session_token': self.session_token,
            'identity': self.identity,
            'category': category,
            'subcategory': subcategory,
            'data_type': data_type,
            'data_value': data_value,
            'data_description': description
        })
    
    def log_error(self, error_description: str, 
                  supporting_data: Optional[str] = None) -> Optional[Dict[str, Any]]:
        """Log application error with automatic session renewal"""
        if not self.session_id or not self.iau_id or not self.identity:
            print("⚠️  Telemetry session not started")
            return None
        
        return self._make_secure_request('/errors/application', {
            'iau_id': self.iau_id,
            'session_id': self.session_id,
            'session_token': self.session_token,
            'identity': self.identity,
            'error_description': error_description,
            'supporting_data': supporting_data
        })
    
    def log_feedback(self, category: str, description: str) -> Optional[Dict[str, Any]]:
        """Log user feedback with automatic session renewal"""
        if not self.session_id or not self.iau_id or not self.identity:
            print("⚠️  Telemetry session not started")
            return None
        
        return self._make_secure_request('/errors/user-feedback', {
            'iau_id': self.iau_id,
            'session_id': self.session_id,
            'session_token': self.session_token,
            'identity': self.identity,
            'category': category,  # 'Feedback' or 'Error'
            'description': description
        })
    
    def end_session(self) -> Optional[Dict[str, Any]]:
        """End telemetry session"""
        if not self.session_id:
            return None
        
        try:
            response = self._make_request('/sessions/end', 'POST', {
                'session_id': self.session_id
            })
            
            if response.get('success'):
                print("📊 Telemetry session ended")
                self.session_id = None
                self.session_token = None
                self.iau_id = None
                return response['data']
            else:
                print(f"❌ Failed to end session: {response.get('error')}")
                return None
                
        except Exception as e:
            print(f"❌ Session end error: {e}")
            return None
    
    def log_actions_batch(self, actions: List[Dict[str, Any]]) -> Optional[Dict[str, Any]]:
        """Batch log multiple actions"""
        if not self.session_id or not self.iau_id:
            print("⚠️  Telemetry session not started")
            return None
        
        try:
            batch_data = []
            for action in actions:
                batch_data.append({
                    'iau_id': self.iau_id,
                    'session_id': self.session_id,
                    'category': action['category'],
                    'subcategory': action.get('subcategory'),
                    'data_type': action.get('data_type', 'text'),
                    'data_value': action.get('data_value'),
                    'data_description': action.get('description')
                })
            
            response = self._make_request('/actions/batch', 'POST', {
                'actions': batch_data
            })
            
            return response
            
        except Exception as e:
            print(f"❌ Batch action logging error: {e}")
            return None

# Context manager for automatic session management
class TelemetrySession(TelemetrySDK):
    def __init__(self, *args, **kwargs):
        super().__init__(*args, **kwargs)
        self.user_id = kwargs.get('user_id')
    
    def __enter__(self):
        self.start_session(self.user_id)
        return self
    
    def __exit__(self, exc_type, exc_val, exc_tb):
        if exc_type:
            # Log the exception if one occurred
            self.log_error(f"{exc_type.__name__}: {exc_val}")
        self.end_session()

# Example usage:
# with TelemetrySession(user_id="user123") as telemetry:
#     telemetry.log_action("Page View", "Dashboard")
#     telemetry.log_action("Button Click", "Export Data")
`;
}

async function main() {
  const args = process.argv.slice(2);
  const appName = args[0] || 'MyApp';
  const apiKey = args[1] || 'your-api-key-here';
  
  console.log(`🔨 Generating SDKs for ${appName}...`);
  
  // Create SDK directory
  const sdkDir = path.join(process.cwd(), 'sdks', appName.toLowerCase().replace(/[^a-z0-9]/g, '-'));
  await fs.mkdir(sdkDir, { recursive: true });
  
  // Generate JavaScript SDK
  const jsSDK = await generateJavaScriptSDK(appName, apiKey);
  await fs.writeFile(path.join(sdkDir, 'telemetry-sdk.js'), jsSDK);
  
  // Generate Python SDK
  const pythonSDK = await generatePythonSDK(appName, apiKey);
  await fs.writeFile(path.join(sdkDir, 'telemetry_sdk.py'), pythonSDK);
  
  // Generate package.json for JavaScript
  const packageJson = {
    name: `@${appName.toLowerCase()}/telemetry-sdk`,
    version: '1.0.0',
    description: `Telemetry SDK for ${appName}`,
    main: 'telemetry-sdk.js',
    scripts: {
      test: 'node test.js'
    },
    keywords: ['telemetry', 'analytics', appName.toLowerCase()],
    author: 'Auto-generated',
    license: 'MIT'
  };
  
  await fs.writeFile(path.join(sdkDir, 'package.json'), JSON.stringify(packageJson, null, 2));
  
  // Generate Python setup.py
  const setupPy = `from setuptools import setup, find_packages

setup(
    name="${appName.toLowerCase()}-telemetry-sdk",
    version="1.0.0",
    description="Telemetry SDK for ${appName}",
    py_modules=["telemetry_sdk"],
    install_requires=[
        "requests>=2.25.0",
    ],
    python_requires=">=3.6",
    author="Auto-generated",
    classifiers=[
        "Development Status :: 4 - Beta",
        "Intended Audience :: Developers",
        "License :: OSI Approved :: MIT License",
        "Programming Language :: Python :: 3",
        "Programming Language :: Python :: 3.6",
        "Programming Language :: Python :: 3.7",
        "Programming Language :: Python :: 3.8",
        "Programming Language :: Python :: 3.9",
    ],
)`;
  
  await fs.writeFile(path.join(sdkDir, 'setup.py'), setupPy);
  
  // Generate README with security information
  const readme = `# ${appName} Telemetry SDK

Official SDKs for integrating with the ${appName} telemetry system.

## 🔒 Enhanced Security Features

These SDKs include advanced security features to prevent unauthorized telemetry injection:

- **Session Token Authentication**: Each session gets a cryptographic token bound to the device identity
- **Automatic Session Renewal**: Expired sessions are automatically renewed without data loss
- **Device Identity Binding**: Sessions are tied to specific devices to prevent replay attacks
- **Seamless Error Handling**: All security operations happen transparently to your application

## Installation

### JavaScript/Node.js
\`\`\`bash
npm install .
# or
yarn install
\`\`\`

### Python
\`\`\`bash
pip install .
# or
python setup.py install
\`\`\`

## Quick Start

### JavaScript
\`\`\`javascript
const TelemetrySDK = require('./telemetry-sdk');

const telemetry = new TelemetrySDK({
  apiUrl: 'https://your-server.com/api/v1',
  apiKey: '${apiKey}',
  appName: '${appName}',
  appVersion: '1.0.0'
});

// Start session - device identity and tokens handled automatically
await telemetry.startSession('user123');

// Log telemetry - automatic token validation and renewal
await telemetry.logAction('Button Press', { subcategory: 'Login' });
await telemetry.logError('Connection timeout', 'Network details...');

// End session
await telemetry.endSession();
\`\`\`

### Python
\`\`\`python
from telemetry_sdk import TelemetrySDK, TelemetrySession

# Basic usage
telemetry = TelemetrySDK(
    api_url='https://your-server.com/api/v1',
    api_key='${apiKey}',
    app_name='${appName}',
    app_version='1.0.0'
)

telemetry.start_session('user123')
telemetry.log_action('Button Press', subcategory='Login')
telemetry.end_session()

# Context manager (recommended - automatic cleanup)
with TelemetrySession(user_id="user123") as telemetry:
    telemetry.log_action("Page View", "Dashboard")
    # Session automatically ended, exceptions logged
\`\`\`

## Security Model

### How Session Tokens Work
1. **Session Creation**: Device identity is fingerprinted and a secure HMAC token is generated
2. **Request Validation**: Every telemetry request includes the session token and identity
3. **Automatic Renewal**: If a token expires, the SDK automatically creates a new session
4. **Replay Protection**: Tokens cannot be transferred between devices or replayed

### Error Handling
The SDKs automatically handle:
- \`SESSION_EXPIRED\` - Creates new session transparently
- \`INVALID_SESSION_TOKEN\` - Regenerates tokens
- \`IDENTITY_MISMATCH\` - Prevents cross-device session theft

## API Key Security

⚠️ **Important**: Keep your API key secure!

- Store in environment variables: \`TELEMETRY_API_KEY\`
- Never commit API keys to version control
- Use different keys for different environments
- Rotate keys regularly

## Troubleshooting

### Common Issues

**"Telemetry session not started"**
- Call \`startSession()\` before logging telemetry
- Check that your API key is valid

**"Failed to start telemetry session"**
- Verify API URL is correct and accessible
- Check API key permissions
- Ensure network connectivity

**Security-related errors**
- The SDK handles these automatically
- Check console logs for session renewal messages
- Ensure device identity remains consistent

## Support

Generated on: ${new Date().toISOString()}
API Key: ${apiKey.substring(0, 8)}...
`;
  
  await fs.writeFile(path.join(sdkDir, 'README.md'), readme);
  
  console.log(`✅ SDKs generated in ${sdkDir}`);
  console.log('📁 Files created:');
  console.log('   - telemetry-sdk.js (JavaScript/Node.js)');
  console.log('   - telemetry_sdk.py (Python)');
  console.log('   - package.json (JavaScript package)');
  console.log('   - setup.py (Python package)');
  console.log('   - README.md (Documentation & security info)');
}

if (require.main === module) {
  main().catch(console.error);
}

module.exports = { generateJavaScriptSDK, generatePythonSDK };`;

await fs.writeFile(path.join(process.cwd(), 'scripts', 'generate-sdk.js'), sdkGenerator);