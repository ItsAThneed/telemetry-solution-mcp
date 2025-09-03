# Integration Guide

**© 2025 ItsAThneed. All Rights Reserved.**

*This document is part of the Telemetry Solution MCP system and is proprietary and confidential. Unauthorized distribution or copying is prohibited.*

---

## Overview

This guide provides step-by-step instructions for integrating the Telemetry Solution MCP into your applications. The integration process typically takes 15-30 minutes and requires minimal code changes.

## Prerequisites

- Active API key (contact ItsAThneed for access)
- Node.js 16+ or Python 3.8+ (depending on SDK choice)
- Application with user interaction events to track
- Supabase project (for dashboard authentication)
- OAuth application credentials (Google/GitHub)

## Quick Integration Checklist

- [ ] Set up Supabase project and OAuth providers
- [ ] Configure dashboard authentication
- [ ] Install SDK package
- [ ] Configure API key and base URL
- [ ] Implement session management
- [ ] Add action logging to key user interactions
- [ ] Add error logging and user feedback
- [ ] Test integration with sample data
- [ ] Deploy to production with monitoring

## Dashboard Authentication Setup

### 1. Supabase Project Setup

**Create Supabase Project**:
1. Visit [supabase.com](https://supabase.com/dashboard)
2. Create a new project
3. Choose a region closest to your users
4. Wait for project initialization (2-3 minutes)

**Get Project Configuration**:
```bash
# From your Supabase dashboard > Settings > API
SUPABASE_URL="https://your-project-ref.supabase.co"
SUPABASE_ANON_KEY="eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9..."
```

### 2. OAuth Providers Configuration

**Google OAuth Setup**:
1. Go to [Google Cloud Console](https://console.cloud.google.com/)
2. Create a new project or select existing one
3. Enable the Google+ API
4. Go to "Credentials" → "Create Credentials" → "OAuth client ID"
5. Configure OAuth consent screen:
   - Application name: "Your App Name Dashboard"
   - Authorized domains: `yourdomain.com`, `supabase.co`
6. Create OAuth client ID (Web application):
   - Authorized redirect URIs: `https://your-project-ref.supabase.co/auth/v1/callback`
7. Copy Client ID and Client Secret

**GitHub OAuth Setup**:
1. Go to GitHub Settings → Developer settings → OAuth Apps
2. Click "New OAuth App"
3. Fill in application details:
   - Application name: "Your App Name Dashboard"
   - Homepage URL: `https://yourdomain.com`
   - Authorization callback URL: `https://your-project-ref.supabase.co/auth/v1/callback`
4. Copy Client ID and Client Secret

### 3. Configure Supabase Authentication

**Enable OAuth Providers**:
1. In Supabase Dashboard → Authentication → Providers
2. Enable Google:
   - Toggle "Enable sign in with Google"
   - Enter Google Client ID and Client Secret
   - Click Save
3. Enable GitHub:
   - Toggle "Enable sign in with GitHub" 
   - Enter GitHub Client ID and Client Secret
   - Click Save

**Configure Site URL**:
1. Go to Authentication → Settings
2. Set Site URL: `https://yourdomain.com`
3. Add Redirect URLs:
   - `https://yourdomain.com/auth/callback`
   - `http://localhost:5173/auth/callback` (for development)

### 4. User Roles and Permissions Setup

**Create User Roles Table**:
```sql
-- Run in Supabase SQL Editor
CREATE TABLE user_roles (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID REFERENCES auth.users(id) ON DELETE CASCADE,
  role TEXT NOT NULL CHECK (role IN ('admin', 'viewer')),
  approved_at TIMESTAMP WITH TIME ZONE,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  UNIQUE(user_id)
);

-- Enable Row Level Security
ALTER TABLE user_roles ENABLE ROW LEVEL SECURITY;

-- Policy: Users can read their own role
CREATE POLICY "Users can view own role" ON user_roles
  FOR SELECT USING (auth.uid() = user_id);

-- Policy: Only admins can manage roles
CREATE POLICY "Admins can manage roles" ON user_roles
  FOR ALL USING (
    EXISTS (
      SELECT 1 FROM user_roles 
      WHERE user_id = auth.uid() 
      AND role = 'admin' 
      AND approved_at IS NOT NULL
    )
  );
```

**Create Your First Admin User**:
```sql
-- After signing in with OAuth, get your user ID from auth.users table
-- Then manually create the first admin (run once):
INSERT INTO user_roles (user_id, role, approved_at)
VALUES ('your-user-id-here', 'admin', NOW());
```

### 5. Environment Configuration

**Web Application Environment**:
```bash
# In your web app .env file
VITE_SUPABASE_URL="https://your-project-ref.supabase.co"
VITE_SUPABASE_ANON_KEY="your_supabase_anon_key"
VITE_API_BASE_URL="http://localhost:3001/api/v1"  # Your telemetry API
VITE_ENABLE_ADMIN_FEATURES="true"  # Enable admin features
```

**Test Authentication**:
```bash
# Start your web application
cd web-app && npm run dev

# Visit http://localhost:5173
# Try signing in with Google/GitHub
# Check browser dev tools for any auth errors
```

### 6. Authentication Flow Integration

**Basic Auth Component** (React):
```jsx
import { useState, useEffect } from 'react';
import { supabase } from '../lib/supabase';

function AuthButton() {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    // Get initial session
    supabase.auth.getSession().then(({ data: { session } }) => {
      setUser(session?.user ?? null);
      setLoading(false);
    });

    // Listen for auth changes
    const { data: { subscription } } = supabase.auth.onAuthStateChange(
      (event, session) => {
        setUser(session?.user ?? null);
        setLoading(false);
      }
    );

    return () => subscription.unsubscribe();
  }, []);

  const signInWithGoogle = async () => {
    await supabase.auth.signInWithOAuth({
      provider: 'google',
      options: {
        redirectTo: `${window.location.origin}/auth/callback`
      }
    });
  };

  const signInWithGitHub = async () => {
    await supabase.auth.signInWithOAuth({
      provider: 'github',
      options: {
        redirectTo: `${window.location.origin}/auth/callback`
      }
    });
  };

  const signOut = async () => {
    await supabase.auth.signOut();
  };

  if (loading) return <div>Loading...</div>;

  if (user) {
    return (
      <div>
        <p>Signed in as: {user.email}</p>
        <button onClick={signOut}>Sign Out</button>
      </div>
    );
  }

  return (
    <div>
      <button onClick={signInWithGoogle}>Sign in with Google</button>
      <button onClick={signInWithGitHub}>Sign in with GitHub</button>
    </div>
  );
}
```

**Auth Callback Page**:
```jsx
// src/pages/AuthCallback.jsx
import { useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { supabase } from '../lib/supabase';

function AuthCallback() {
  const navigate = useNavigate();

  useEffect(() => {
    const handleAuthCallback = async () => {
      const { data, error } = await supabase.auth.getSession();
      
      if (error) {
        console.error('Auth callback error:', error);
        navigate('/login?error=auth_callback_failed');
      } else if (data.session) {
        navigate('/dashboard');
      } else {
        navigate('/login');
      }
    };

    handleAuthCallback();
  }, [navigate]);

  return <div>Processing authentication...</div>;
}

export default AuthCallback;
```

### 7. Troubleshooting Authentication

**Common Issues**:

1. **"Invalid redirect URL" error**:
   - Verify redirect URLs in Supabase Auth settings
   - Check OAuth provider callback URLs match exactly
   - Ensure `http://localhost:5173/auth/callback` is added for development

2. **"Site URL configuration" error**:
   - Set correct Site URL in Supabase Auth settings
   - For development: `http://localhost:5173`
   - For production: `https://yourdomain.com`

3. **OAuth provider errors**:
   - Verify Client ID and Secret are correct
   - Check OAuth consent screen configuration
   - Ensure authorized domains include your Supabase project domain

4. **User role not loading**:
   - Check if user_roles table exists
   - Verify RLS policies are correctly set up
   - Ensure first admin user is manually created

**Debug Authentication**:
```javascript
// Add to your app for debugging
supabase.auth.onAuthStateChange((event, session) => {
  console.log('Auth event:', event, session);
});

// Check current session
console.log('Current session:', await supabase.auth.getSession());
```

## JavaScript/Node.js Integration

### 1. Installation

```bash
npm install @itsathneed/telemetry-sdk
```

### 2. Basic Setup

```javascript
import { TelemetryClient } from '@itsathneed/telemetry-sdk';

// Initialize the client (do this once at app startup)
const telemetry = new TelemetryClient({
  apiKey: process.env.TELEMETRY_API_KEY,
  baseUrl: process.env.TELEMETRY_BASE_URL || 'https://api.your-domain.com',
  timeout: 5000,
  retryAttempts: 3
});

// Make client available globally
window.telemetry = telemetry; // Browser
global.telemetry = telemetry;  // Node.js
```

### 3. Session Management

**Starting a Session (App Launch/Login)**

```javascript
async function startTelemetrySession(user = null) {
  try {
    const session = await telemetry.startSession({
      identity: generateDeviceFingerprint(), // Your device ID logic
      app_version: '1.2.3',
      user: user ? {
        id: user.id,
        email: user.email,
        name: user.name
      } : null,
      metadata: {
        platform: 'web',
        browser: navigator.userAgent,
        screen_resolution: `${screen.width}x${screen.height}`,
        timezone: Intl.DateTimeFormat().resolvedOptions().timeZone
      }
    });
    
    // Store session info for subsequent requests
    localStorage.setItem('telemetry_session', JSON.stringify({
      session_id: session.session_id,
      session_token: session.session_token
    }));
    
    console.log('Telemetry session started:', session.session_id);
  } catch (error) {
    console.error('Failed to start telemetry session:', error);
  }
}
```

**Ending a Session (App Close/Logout)**

```javascript
async function endTelemetrySession() {
  try {
    const session = JSON.parse(localStorage.getItem('telemetry_session'));
    if (session) {
      await telemetry.endSession(session.session_id, session.session_token);
      localStorage.removeItem('telemetry_session');
      console.log('Telemetry session ended');
    }
  } catch (error) {
    console.error('Failed to end telemetry session:', error);
  }
}

// Auto-end session on page unload
window.addEventListener('beforeunload', endTelemetrySession);
```

### 4. Action Logging

**Basic Action Logging**

```javascript
async function logAction(category, subcategory, value, description = '') {
  try {
    const session = JSON.parse(localStorage.getItem('telemetry_session'));
    if (!session) return;
    
    await telemetry.logAction({
      session_id: session.session_id,
      session_token: session.session_token,
      category,
      subcategory,
      data_type: 'text',
      data_value: value,
      data_description: description
    });
  } catch (error) {
    console.error('Failed to log action:', error);
  }
}

// Example usage in your app
document.getElementById('subscribe-btn').addEventListener('click', () => {
  logAction('user_interaction', 'button_click', 'subscribe_button', 'User clicked subscribe');
});

// Page navigation
function navigateToPage(pageName) {
  logAction('navigation', 'page_view', pageName, `User navigated to ${pageName}`);
  // Your navigation logic here
}
```

**Batch Action Logging (for performance)**

```javascript
class ActionLogger {
  constructor() {
    this.actionQueue = [];
    this.flushInterval = 30000; // Flush every 30 seconds
    this.maxQueueSize = 50;     // Flush when queue gets large
    
    setInterval(() => this.flushActions(), this.flushInterval);
  }
  
  queueAction(category, subcategory, value, description = '') {
    this.actionQueue.push({
      category,
      subcategory,
      data_type: 'text',
      data_value: value,
      data_description: description,
      timestamp: new Date().toISOString()
    });
    
    if (this.actionQueue.length >= this.maxQueueSize) {
      this.flushActions();
    }
  }
  
  async flushActions() {
    if (this.actionQueue.length === 0) return;
    
    try {
      const session = JSON.parse(localStorage.getItem('telemetry_session'));
      if (!session) return;
      
      await telemetry.logBatchActions({
        session_id: session.session_id,
        session_token: session.session_token,
        actions: [...this.actionQueue]
      });
      
      this.actionQueue = [];
    } catch (error) {
      console.error('Failed to flush actions:', error);
    }
  }
}

const actionLogger = new ActionLogger();
```

### 5. Error Logging

**Application Error Tracking**

```javascript
// Global error handler
window.addEventListener('error', (event) => {
  logError({
    error_type: event.error?.name || 'Unknown',
    error_message: event.error?.message || event.message,
    stack_trace: event.error?.stack,
    severity: 'high',
    resolved: false,
    metadata: {
      filename: event.filename,
      lineno: event.lineno,
      colno: event.colno
    }
  });
});

// Promise rejection handler
window.addEventListener('unhandledrejection', (event) => {
  logError({
    error_type: 'UnhandledPromiseRejection',
    error_message: event.reason?.message || event.reason,
    stack_trace: event.reason?.stack,
    severity: 'medium',
    resolved: false
  });
});

async function logError(errorData) {
  try {
    const session = JSON.parse(localStorage.getItem('telemetry_session'));
    if (!session) return;
    
    await telemetry.logError({
      session_id: session.session_id,
      session_token: session.session_token,
      ...errorData
    });
  } catch (error) {
    console.error('Failed to log error:', error);
  }
}
```

**User Feedback Collection**

```javascript
// Add a feedback widget to your app
function showFeedbackModal() {
  const modal = document.createElement('div');
  modal.innerHTML = `
    <div class="feedback-modal">
      <h3>Report an Issue</h3>
      <textarea id="feedback-text" placeholder="Describe the issue you encountered"></textarea>
      <select id="feedback-category">
        <option value="bug_report">Bug Report</option>
        <option value="feature_request">Feature Request</option>
        <option value="general_feedback">General Feedback</option>
      </select>
      <button onclick="submitFeedback()">Submit</button>
      <button onclick="closeFeedbackModal()">Cancel</button>
    </div>
  `;
  document.body.appendChild(modal);
}

async function submitFeedback() {
  const text = document.getElementById('feedback-text').value;
  const category = document.getElementById('feedback-category').value;
  
  if (!text.trim()) return;
  
  try {
    const session = JSON.parse(localStorage.getItem('telemetry_session'));
    if (session) {
      await telemetry.logUserFeedback({
        session_id: session.session_id,
        session_token: session.session_token,
        feedback_text: text,
        feedback_category: category,
        priority: 'medium'
      });
    }
    
    closeFeedbackModal();
    alert('Thank you for your feedback!');
  } catch (error) {
    console.error('Failed to submit feedback:', error);
  }
}
```

## Python Integration

### 1. Installation

```bash
pip install telemetry-sdk
```

### 2. Basic Setup

```python
from telemetry_sdk import TelemetryClient
import os

# Initialize client
telemetry = TelemetryClient(
    api_key=os.getenv('TELEMETRY_API_KEY'),
    base_url=os.getenv('TELEMETRY_BASE_URL', 'https://api.your-domain.com'),
    timeout=5.0,
    retry_attempts=3
)
```

### 3. Session Management with Context Manager

```python
import uuid
import platform
from datetime import datetime

def get_device_fingerprint():
    """Generate a device fingerprint"""
    return f"{platform.node()}-{platform.machine()}-{platform.system()}"

# Using context manager (recommended)
def main():
    user_data = {'id': 'user123', 'email': 'user@example.com'}
    
    with telemetry.session_context(
        identity=get_device_fingerprint(),
        app_version='1.0.0',
        user=user_data
    ) as session:
        # All telemetry calls within this context are automatically
        # associated with the session
        
        # Log application startup
        session.log_action(
            category='application',
            subcategory='startup',
            data_type='text',
            data_value='application_launched'
        )
        
        # Simulate application work
        process_user_data(session)
        
        # Session automatically ends when context exits

def process_user_data(session):
    try:
        # Simulate some work that might fail
        result = perform_complex_operation()
        
        session.log_action(
            category='data_processing',
            subcategory='operation_complete',
            data_type='integer',
            data_value=str(result)
        )
        
    except Exception as e:
        # Log the error
        session.log_error(
            error_type=type(e).__name__,
            error_message=str(e),
            stack_trace=traceback.format_exc(),
            severity='high'
        )
        raise

if __name__ == '__main__':
    main()
```

### 4. Manual Session Management

```python
import atexit

class ApplicationTelemetry:
    def __init__(self):
        self.telemetry = TelemetryClient(os.getenv('TELEMETRY_API_KEY'))
        self.session = None
        
    def start_session(self, user_data=None):
        try:
            self.session = self.telemetry.start_session(
                identity=get_device_fingerprint(),
                app_version='1.0.0',
                user=user_data
            )
            
            # Register cleanup function
            atexit.register(self.end_session)
            
            print(f"Session started: {self.session.session_id}")
        except Exception as e:
            print(f"Failed to start telemetry session: {e}")
    
    def end_session(self):
        if self.session:
            try:
                self.telemetry.end_session(
                    self.session.session_id,
                    self.session.session_token
                )
                print("Session ended")
            except Exception as e:
                print(f"Failed to end session: {e}")
    
    def log_action(self, category, subcategory, value, description=''):
        if not self.session:
            return
            
        try:
            self.telemetry.log_action(
                session_id=self.session.session_id,
                session_token=self.session.session_token,
                category=category,
                subcategory=subcategory,
                data_type='text',
                data_value=value,
                data_description=description
            )
        except Exception as e:
            print(f"Failed to log action: {e}")

# Usage
app_telemetry = ApplicationTelemetry()
app_telemetry.start_session({'id': 'user123'})
```

## React Integration

### 1. Telemetry Hook

```jsx
import { createContext, useContext, useEffect, useState } from 'react';
import { TelemetryClient } from '@itsathneed/telemetry-sdk';

const TelemetryContext = createContext();

export const useTelemetry = () => {
  const context = useContext(TelemetryContext);
  if (!context) {
    throw new Error('useTelemetry must be used within TelemetryProvider');
  }
  return context;
};

export const TelemetryProvider = ({ children }) => {
  const [telemetry] = useState(() => new TelemetryClient({
    apiKey: process.env.REACT_APP_TELEMETRY_API_KEY,
    baseUrl: process.env.REACT_APP_TELEMETRY_BASE_URL
  }));
  
  const [session, setSession] = useState(null);

  const startSession = async (user = null) => {
    try {
      const newSession = await telemetry.startSession({
        identity: generateDeviceFingerprint(),
        app_version: process.env.REACT_APP_VERSION,
        user
      });
      setSession(newSession);
      return newSession;
    } catch (error) {
      console.error('Failed to start telemetry session:', error);
    }
  };

  const logAction = async (category, subcategory, value, description) => {
    if (!session) return;
    
    try {
      await telemetry.logAction({
        session_id: session.session_id,
        session_token: session.session_token,
        category,
        subcategory,
        data_type: 'text',
        data_value: value,
        data_description: description
      });
    } catch (error) {
      console.error('Failed to log action:', error);
    }
  };

  useEffect(() => {
    return () => {
      if (session) {
        telemetry.endSession(session.session_id, session.session_token);
      }
    };
  }, [session, telemetry]);

  return (
    <TelemetryContext.Provider value={{
      telemetry,
      session,
      startSession,
      logAction,
      isSessionActive: !!session
    }}>
      {children}
    </TelemetryContext.Provider>
  );
};
```

### 2. Component Integration

```jsx
import { useTelemetry } from '../hooks/useTelemetry';

const SubscribeButton = () => {
  const { logAction } = useTelemetry();

  const handleSubscribe = async () => {
    // Log the user interaction
    await logAction(
      'user_interaction',
      'button_click',
      'subscribe_button',
      'User clicked subscribe button'
    );

    // Your subscription logic here
    try {
      await subscribeUser();
      await logAction('subscription', 'success', 'user_subscribed');
    } catch (error) {
      await logAction('subscription', 'error', error.message);
    }
  };

  return (
    <button onClick={handleSubscribe}>
      Subscribe Now
    </button>
  );
};
```

## Advanced Integration Patterns

### 1. Middleware Pattern (Express.js)

```javascript
const telemetryMiddleware = (req, res, next) => {
  // Add telemetry session to request
  req.telemetrySession = JSON.parse(req.headers['x-telemetry-session'] || '{}');
  
  // Log API endpoint access
  if (req.telemetrySession.session_id) {
    telemetry.logAction({
      session_id: req.telemetrySession.session_id,
      session_token: req.telemetrySession.session_token,
      category: 'api_access',
      subcategory: 'endpoint_hit',
      data_type: 'text',
      data_value: `${req.method} ${req.path}`,
      data_description: `User accessed ${req.path} endpoint`
    });
  }
  
  next();
};

app.use(telemetryMiddleware);
```

### 2. Error Boundary Integration (React)

```jsx
class TelemetryErrorBoundary extends React.Component {
  constructor(props) {
    super(props);
    this.state = { hasError: false };
  }

  static getDerivedStateFromError(error) {
    return { hasError: true };
  }

  componentDidCatch(error, errorInfo) {
    // Log error to telemetry
    const session = JSON.parse(localStorage.getItem('telemetry_session'));
    if (session) {
      this.props.telemetry.logError({
        session_id: session.session_id,
        session_token: session.session_token,
        error_type: error.name,
        error_message: error.message,
        stack_trace: error.stack,
        severity: 'high',
        metadata: {
          componentStack: errorInfo.componentStack
        }
      });
    }
  }

  render() {
    if (this.state.hasError) {
      return <h1>Something went wrong.</h1>;
    }

    return this.props.children;
  }
}
```

## Performance Considerations

### 1. Batching Actions

```javascript
// Good: Batch related actions
const actions = [
  { category: 'form', subcategory: 'field_focus', data_value: 'email' },
  { category: 'form', subcategory: 'field_blur', data_value: 'email' },
  { category: 'form', subcategory: 'validation', data_value: 'email_valid' }
];

await telemetry.logBatchActions({
  session_id: session.session_id,
  session_token: session.session_token,
  actions
});

// Avoid: Individual action calls in tight loops
for (let i = 0; i < items.length; i++) {
  await telemetry.logAction(...); // This creates many HTTP requests
}
```

### 2. Async Logging

```javascript
// Fire-and-forget logging (recommended for performance)
const logActionAsync = (category, subcategory, value) => {
  // Don't await - let it run in background
  telemetry.logAction({
    session_id: session.session_id,
    session_token: session.session_token,
    category,
    subcategory,
    data_type: 'text',
    data_value: value
  }).catch(error => {
    console.error('Telemetry logging failed:', error);
  });
};
```

### 3. Session Heartbeat

```javascript
// Keep session alive during long-running operations
const keepSessionAlive = () => {
  const session = JSON.parse(localStorage.getItem('telemetry_session'));
  if (session) {
    telemetry.heartbeat(session.session_id, session.session_token);
  }
};

// Send heartbeat every 15 minutes
setInterval(keepSessionAlive, 15 * 60 * 1000);
```

## Testing Your Integration

### 1. Development Testing

```javascript
// Enable debug mode for development
const telemetry = new TelemetryClient({
  apiKey: 'development-test-key',
  baseUrl: 'http://localhost:3001',
  debug: true  // Enables detailed logging
});

// Test session lifecycle
async function testIntegration() {
  console.log('Testing telemetry integration...');
  
  const session = await telemetry.startSession({
    identity: 'test-device-123',
    app_version: '1.0.0-test'
  });
  console.log('✓ Session started');
  
  await telemetry.logAction({
    session_id: session.session_id,
    session_token: session.session_token,
    category: 'test',
    subcategory: 'integration_test',
    data_type: 'text',
    data_value: 'test_action'
  });
  console.log('✓ Action logged');
  
  await telemetry.endSession(session.session_id, session.session_token);
  console.log('✓ Session ended');
  
  console.log('Integration test completed successfully!');
}
```

### 2. Production Monitoring

```javascript
// Monitor telemetry health
const telemetryHealth = {
  sessionsStarted: 0,
  actionsLogged: 0,
  errorsLogged: 0,
  failures: 0
};

// Wrap telemetry calls with monitoring
const monitoredTelemetry = {
  async startSession(data) {
    try {
      const result = await telemetry.startSession(data);
      telemetryHealth.sessionsStarted++;
      return result;
    } catch (error) {
      telemetryHealth.failures++;
      throw error;
    }
  }
  // ... other methods
};

// Report health metrics
setInterval(() => {
  console.log('Telemetry Health:', telemetryHealth);
}, 60000);
```

## Deployment Checklist

- [ ] **Environment Variables**: Set production API keys and URLs
- [ ] **Error Handling**: Implement comprehensive error logging
- [ ] **Performance**: Use batching for high-frequency actions
- [ ] **Privacy**: Review data collection for compliance requirements
- [ ] **Testing**: Verify session lifecycle and action logging
- [ ] **Monitoring**: Set up alerts for telemetry failures
- [ ] **Documentation**: Update team documentation with telemetry patterns

## Troubleshooting

### Common Issues

**Session not starting:**
- Check API key validity
- Verify base URL is correct
- Check network connectivity
- Review browser console for CORS errors

**Actions not logging:**
- Ensure session is active
- Verify session token is included
- Check for rate limiting
- Review payload validation errors

**High latency:**
- Implement batching for frequent actions
- Use async logging patterns
- Consider local queuing with periodic flush

### Debug Mode

```javascript
const telemetry = new TelemetryClient({
  apiKey: 'your-api-key',
  debug: true,  // Enables detailed logging
  logLevel: 'verbose'
});
```

### Support

For integration support:
- Review API documentation
- Check sample applications
- Contact technical support: support@itsathneed.com

---

*This integration guide covers the most common patterns. For advanced use cases and custom integrations, consult the [API Reference](./API-REFERENCE.md) or contact our support team.*