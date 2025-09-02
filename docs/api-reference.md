# Telemetry Solution MCP - API Reference

## Overview

The Telemetry Logger API provides endpoints for telemetry data ingestion, session management, action logging, error reporting, and analytics. All endpoints require API key authentication except for the health check.

**Base URL**: `http://localhost:3001/api/v1` (development) / `https://your-domain.com/api/v1` (production)

## Authentication

All API endpoints (except `/health`) require Bearer token authentication:

```http
Authorization: Bearer your-api-key-here
```

### Error Responses

All endpoints return consistent error responses:

```json
{
  "success": false,
  "error": "Human-readable error message",
  "code": "ERROR_CODE",
  "details": {},
  "timestamp": "2025-01-01T00:00:00.000Z",
  "requestId": "uuid"
}
```

Common error codes:
- `AUTH_MISSING_HEADER` - Authorization header not provided
- `AUTH_INVALID_FORMAT` - Invalid authorization format
- `AUTH_INVALID_KEY` - Invalid API key
- `VALIDATION_ERROR` - Request validation failed
- `IAU_NOT_FOUND` - IAU combination not found
- `SESSION_NOT_FOUND` - Session not found
- `SESSION_EXPIRED` - Session has expired due to timeout
- `SESSION_IAU_MISMATCH` - Session does not belong to specified IAU combination
- `SESSION_MISSING_SECURITY_DATA` - Session created before security tokens (legacy session)
- `IDENTITY_MISMATCH` - Request identity doesn't match session identity (security violation)
- `INVALID_SESSION_TOKEN` - Session token validation failed (security violation)

---

## Health Check

### GET /health

Returns server health status. No authentication required.

**Response:**
```json
{
  "success": true,
  "data": {
    "status": "healthy",
    "timestamp": "2025-01-01T00:00:00.000Z",
    "version": "1.0.0",
    "environment": "development"
  }
}
```

---

## Session Management

Sessions track app usage periods and implement the IAU (Identity-App-User) business logic.

### Session Timeout & Heartbeat System

**Important**: Sessions automatically expire after **1 hour of inactivity**. When any telemetry endpoint (actions, errors) is called with a valid session, the session timeout is automatically extended by 1 hour (heartbeat).

**Session States:**
- **Active**: Session is within the 1-hour timeout window
- **Expired**: Session has passed its timeout and is automatically closed
- **Explicitly Closed**: Session was manually ended via `/sessions/end`

**Automatic Session Management:**
- All telemetry endpoints validate sessions before processing
- Expired sessions are automatically closed with `end_reason: "ACTIVITY_TIMEOUT"`
- Clients can handle expired sessions by creating new sessions
- Session health metrics are available for monitoring

### POST /api/v1/sessions/start

Starts a new telemetry session. Implements complex IAU business logic for user association.

**Request Body:**
```json
{
  "identity": "unique-hardware-signature-string",
  "app_name": "YourAppName",
  "app_version": "1.2.3",
  "user_id": "optional-user-identifier"
}
```

**Validation:**
- `identity`: 10-500 characters, required
- `app_name`: 1-255 characters, required
- `app_version`: up to 100 characters, optional
- `user_id`: 1-255 characters, optional

**Response (201 Created):**
```json
{
  "success": true,
  "data": {
    "session_id": "uuid",
    "session_token": "hex-string-64-chars",
    "iau_id": "uuid", 
    "created": "2025-01-01T00:00:00.000Z",
    "expires": "2025-01-01T01:00:00.000Z",
    "app_version": "1.2.3",
    "identity_id": "uuid",
    "app_id": "uuid",
    "user_id": "uuid"
  }
}
```

**Security Token:**
- `session_token` is a cryptographic HMAC-SHA256 token that binds the session to the device identity
- **CRITICAL**: Store this token securely - it must be provided with all subsequent telemetry requests
- Token prevents session replay attacks and ensures requests come from the original device
- Each session gets a unique token that cannot be transferred between devices

**IAU Business Logic:**
- Creates new Identity, App, User records as needed
- For Identity + App (no user): creates/updates IAU record
- For Identity + App + User: complex logic based on existing records
- Stores latest app version per IAU combination

### POST /api/v1/sessions/end

Ends an active session by recording the end timestamp.

**Request Body:**
```json
{
  "session_id": "uuid"
}
```

**Response (200 OK):**
```json
{
  "success": true,
  "data": {
    "session_id": "uuid",
    "started": "2025-01-01T00:00:00.000Z",
    "ended": "2025-01-01T00:10:00.000Z",
    "duration_ms": 600000,
    "duration_seconds": 600,
    "app_version": "1.2.3",
    "end_reason": "EXPLICIT_CLOSE"
  }
}
```

**Error Responses:**
- `404` - Session not found
- `400` - Session already ended

### GET /api/v1/sessions/:session_id

Gets detailed session information including IAU context and statistics.

**Response (200 OK):**
```json
{
  "success": true,
  "data": {
    "session": {
      "id": "uuid",
      "started": "2025-01-01T00:00:00.000Z",
      "ended": "2025-01-01T00:10:00.000Z",
      "duration_ms": 600000,
      "app_version": "1.2.3"
    },
    "iau_combination": {
      "id": "uuid",
      "current_version": "1.2.3",
      "created": "2025-01-01T00:00:00.000Z"
    },
    "identity": {
      "id": "uuid",
      "hardware_signature": "abcdef123..."
    },
    "app": {
      "id": "uuid",
      "name": "YourAppName"
    },
    "user": {
      "id": "uuid",
      "external_id": "user123"
    },
    "statistics": {
      "actions_count": 25,
      "errors_count": 2,
      "feedback_count": 1
    }
  }
}
```

### GET /api/v1/sessions

Lists sessions with optional filtering and pagination.

**Query Parameters:**
- `app_id` (optional): Filter by app UUID
- `identity_id` (optional): Filter by identity UUID
- `limit` (optional): Number of results (default: 50, max: 1000)
- `offset` (optional): Results offset (default: 0)

**Response (200 OK):**
```json
{
  "success": true,
  "data": {
    "sessions": [
      {
        "id": "uuid",
        "started": "2025-01-01T00:00:00.000Z",
        "ended": "2025-01-01T00:10:00.000Z",
        "duration_ms": 600000,
        "app_version": "1.2.3",
        "app_name": "YourAppName",
        "user_id": "user123"
      }
    ],
    "pagination": {
      "total": 100,
      "limit": 50,
      "offset": 0,
      "has_more": true
    }
  }
}
```

---

## Action Logging

Actions represent user interactions, system events, or any trackable activities within applications.

**Session Validation**: All action endpoints validate the provided `session_id` and automatically extend the session timeout by 1 hour (heartbeat). If the session has expired, the request will fail with `SESSION_EXPIRED` error.

### POST /api/v1/actions

Logs a single action with flexible data storage.

**Request Body:**
```json
{
  "iau_id": "uuid",
  "session_id": "uuid",
  "session_token": "hex-string-from-session-creation",
  "identity": "same-hardware-signature-from-session-creation",
  "category": "Button Press",
  "subcategory": "Login Button",
  "data_type": "text",
  "data_value": "user_clicked_login",
  "data_description": "User initiated login process"
}
```

**Validation:**
- `iau_id`: Valid UUID, required
- `session_id`: Valid UUID, required
- `session_token`: Hexadecimal string (32-128 chars), optional but recommended for security
- `identity`: Same hardware signature used in session creation (10-500 chars), optional but recommended
- `category`: 1-100 characters, required
- `subcategory`: up to 255 characters, optional
- `data_type`: "text", "integer", "boolean", optional
- `data_value`: validated based on data_type, up to 10,000 characters
- `data_description`: up to 1,000 characters, optional

**Response (201 Created):**
```json
{
  "success": true,
  "data": {
    "action_id": "uuid",
    "category": "Button Press",
    "subcategory": "Login Button",
    "data_type": "text",
    "data_value": "user_clicked_login",
    "data_description": "User initiated login process",
    "timestamp": "2025-01-01T00:00:00.000Z",
    "session_id": "uuid",
    "iau_id": "uuid"
  }
}
```

**Business Logic:**
- Validates IAU combination exists
- Validates session belongs to IAU
- Processes data_value based on data_type
- Server-side timestamping

### POST /api/v1/actions/batch

Logs multiple actions in a single request for performance.

**Request Body:**
```json
{
  "actions": [
    {
      "iau_id": "uuid",
      "session_id": "uuid",
      "category": "Page View",
      "subcategory": "Dashboard"
    },
    {
      "iau_id": "uuid",
      "session_id": "uuid",
      "category": "Button Press",
      "data_value": "export_csv"
    }
  ]
}
```

**Validation:**
- Maximum 100 actions per batch
- Each action follows same validation as single action

**Response (201 Created / 207 Multi-Status):**
```json
{
  "success": true,
  "data": {
    "processed": 2,
    "failed": 0,
    "total": 2,
    "results": [
      {
        "index": 0,
        "action_id": "uuid",
        "timestamp": "2025-01-01T00:00:00.000Z"
      },
      {
        "index": 1,
        "action_id": "uuid",
        "timestamp": "2025-01-01T00:00:01.000Z"
      }
    ],
    "errors": []
  }
}
```

### GET /api/v1/actions/:action_id

Gets details of a specific action.

**Response (200 OK):**
```json
{
  "success": true,
  "data": {
    "action": {
      "id": "uuid",
      "category": "Button Press",
      "subcategory": "Login Button",
      "data_type": "text",
      "data_value": "user_clicked_login",
      "data_description": "User initiated login process",
      "timestamp": "2025-01-01T00:00:00.000Z"
    },
    "session": {
      "id": "uuid",
      "started": "2025-01-01T00:00:00.000Z",
      "ended": null,
      "app_version": "1.2.3"
    },
    "context": {
      "app_name": "YourAppName",
      "user_id": "user123",
      "identity_id": "uuid"
    }
  }
}
```

### GET /api/v1/actions

Lists actions with filtering and pagination.

**Query Parameters:**
- `session_id` (optional): Filter by session UUID
- `iau_id` (optional): Filter by IAU UUID
- `category` (optional): Filter by category
- `subcategory` (optional): Filter by subcategory
- `data_type` (optional): Filter by data type
- `date_from` (optional): ISO 8601 date (inclusive)
- `date_to` (optional): ISO 8601 date (inclusive)
- `limit` (optional): Number of results (default: 100, max: 1000)
- `offset` (optional): Results offset (default: 0)

**Response (200 OK):**
```json
{
  "success": true,
  "data": {
    "actions": [
      {
        "id": "uuid",
        "category": "Button Press",
        "subcategory": "Login Button",
        "data_type": "text",
        "data_value": "user_clicked_login",
        "data_description": "User initiated login process",
        "timestamp": "2025-01-01T00:00:00.000Z",
        "session_id": "uuid",
        "app_name": "YourAppName",
        "user_id": "user123"
      }
    ],
    "pagination": {
      "total": 1000,
      "limit": 100,
      "offset": 0,
      "has_more": true
    }
  }
}
```

### GET /api/v1/actions/categories

Gets action categories and statistics for analytics.

**Query Parameters:**
- `app_id` (optional): Filter by app UUID
- `date_from` (optional): ISO 8601 date
- `date_to` (optional): ISO 8601 date

**Response (200 OK):**
```json
{
  "success": true,
  "data": {
    "categories": [
      {
        "category": "Button Press",
        "subcategory": "Login Button",
        "count": 1250
      },
      {
        "category": "Page View",
        "subcategory": null,
        "count": 890
      }
    ],
    "data_types": [
      {
        "data_type": "text",
        "count": 1800
      },
      {
        "data_type": null,
        "count": 340
      }
    ],
    "total_actions": 2140
  }
}
```

---

## Error Logging

Two types of error logging: application errors (system errors) and user feedback (user-submitted reports).

**Session Validation**: All error endpoints validate the provided `session_id` and automatically extend the session timeout by 1 hour (heartbeat). If the session has expired, the request will fail with `SESSION_EXPIRED` error.

### POST /api/v1/errors/application

Logs system errors from applications.

**Request Body:**
```json
{
  "iau_id": "uuid",
  "session_id": "uuid",
  "error_description": "NullPointerException at line 42 in UserService.java",
  "supporting_data": "Stack trace:\n  at com.example.UserService.getUser(UserService.java:42)\n  ..."
}
```

**Validation:**
- `iau_id`: Valid UUID, required
- `session_id`: Valid UUID, required
- `error_description`: 1-5,000 characters, required, sanitized
- `supporting_data`: up to 10,000 characters, optional, sanitized

**Response (201 Created):**
```json
{
  "success": true,
  "data": {
    "error_id": "uuid",
    "error_description": "NullPointerException at line 42 in UserService.java",
    "supporting_data": "Stack trace:\n  ...",
    "timestamp": "2025-01-01T00:00:00.000Z",
    "session_id": "uuid",
    "iau_id": "uuid"
  }
}
```

### POST /api/v1/errors/user-feedback

Logs user-submitted feedback and error reports with comprehensive security screening.

**Request Body:**
```json
{
  "iau_id": "uuid",
  "session_id": "uuid",
  "category": "Error",
  "description": "The app crashed when I clicked the save button"
}
```

**Validation:**
- `iau_id`: Valid UUID, required
- `session_id`: Valid UUID, required
- `category`: "Feedback" or "Error", required
- `description`: 1-5,000 characters, required, heavily sanitized

**Security Screening:**
- SQL injection pattern detection
- XSS prevention
- Script injection prevention
- Excessive character repetition detection
- Content length validation

**Response (201 Created):**
```json
{
  "success": true,
  "data": {
    "feedback_id": "uuid",
    "category": "Error",
    "description": "The app crashed when I clicked the save button",
    "timestamp": "2025-01-01T00:00:00.000Z",
    "session_id": "uuid",
    "iau_id": "uuid"
  }
}
```

**Error Response (400 Bad Request) - Security Screening Failed:**
```json
{
  "success": false,
  "error": "Feedback content violates security policy",
  "code": "SECURITY_SCREENING_FAILED",
  "reason": "Content contains potentially harmful patterns"
}
```

### GET /api/v1/errors/application/:error_id

Gets details of a specific application error.

**Response (200 OK):**
```json
{
  "success": true,
  "data": {
    "error": {
      "id": "uuid",
      "description": "NullPointerException at line 42 in UserService.java",
      "supporting_data": "Stack trace...",
      "timestamp": "2025-01-01T00:00:00.000Z"
    },
    "session": {
      "id": "uuid",
      "started": "2025-01-01T00:00:00.000Z",
      "ended": null,
      "app_version": "1.2.3"
    },
    "context": {
      "app_name": "YourAppName",
      "user_id": "user123",
      "identity_id": "uuid"
    }
  }
}
```

### GET /api/v1/errors/user-feedback/:feedback_id

Gets details of specific user feedback.

**Response (200 OK):**
```json
{
  "success": true,
  "data": {
    "feedback": {
      "id": "uuid",
      "category": "Error",
      "description": "The app crashed when I clicked the save button",
      "timestamp": "2025-01-01T00:00:00.000Z"
    },
    "session": {
      "id": "uuid",
      "started": "2025-01-01T00:00:00.000Z",
      "ended": null,
      "app_version": "1.2.3"
    },
    "context": {
      "app_name": "YourAppName",
      "user_id": "user123",
      "identity_id": "uuid"
    }
  }
}
```

### GET /api/v1/errors/application

Lists application errors with filtering.

**Query Parameters:**
- `session_id`, `iau_id`, `app_id` (optional): Filter by UUIDs
- `date_from`, `date_to` (optional): ISO 8601 dates
- `limit`, `offset` (optional): Pagination

**Response (200 OK):**
```json
{
  "success": true,
  "data": {
    "errors": [
      {
        "id": "uuid",
        "description": "NullPointerException at line 42...",
        "timestamp": "2025-01-01T00:00:00.000Z",
        "session_id": "uuid",
        "app_name": "YourAppName",
        "user_id": "user123",
        "has_supporting_data": true
      }
    ],
    "pagination": {
      "total": 50,
      "limit": 50,
      "offset": 0,
      "has_more": false
    }
  }
}
```

### GET /api/v1/errors/user-feedback

Lists user feedback with filtering. Same parameters and response format as application errors.

---

## Analytics

Provides data retrieval endpoints for dashboard visualization and reporting.

### GET /api/v1/analytics/overview

Gets high-level overview statistics for dashboard.

**Query Parameters:**
- `date_from` (optional): ISO 8601 date for filtering
- `date_to` (optional): ISO 8601 date for filtering

**Response (200 OK):**
```json
{
  "success": true,
  "data": {
    "overview": {
      "total_apps": 12,
      "total_identities": 1500,
      "total_users": 850,
      "total_sessions": 15000,
      "total_actions": 125000,
      "total_errors": 250,
      "total_feedback": 45,
      "error_rate": 1.67
    },
    "recent_activity": {
      "latest_sessions": [
        {
          "id": "uuid",
          "started": "2025-01-01T00:00:00.000Z",
          "app_name": "YourAppName",
          "app_version": "1.2.3"
        }
      ]
    },
    "date_range": {
      "from": "2025-01-01T00:00:00.000Z",
      "to": "2025-01-31T23:59:59.000Z"
    }
  }
}
```

### GET /api/v1/analytics/apps

Lists all apps with statistics.

**Query Parameters:**
- `date_from`, `date_to` (optional): Filter session data by date
- `limit`, `offset` (optional): Pagination

**Response (200 OK):**
```json
{
  "success": true,
  "data": {
    "apps": [
      {
        "id": "uuid",
        "name": "YourAppName",
        "created": "2025-01-01T00:00:00.000Z",
        "statistics": {
          "total_sessions": 5000,
          "unique_identities": 500,
          "total_actions": 45000,
          "total_errors": 25,
          "total_feedback": 8,
          "average_session_duration_ms": 300000,
          "version_distribution": {
            "1.2.3": 3000,
            "1.2.2": 1800,
            "1.2.1": 200
          },
          "latest_session": 1704067200000
        }
      }
    ],
    "pagination": {
      "total": 12,
      "limit": 50,
      "offset": 0,
      "has_more": false
    }
  }
}
```

### GET /api/v1/analytics/apps/:app_id/sessions

Gets session analytics for a specific app.

**Query Parameters:**
- `date_from`, `date_to` (optional): Filter by date range
- `limit`, `offset` (optional): Pagination

**Response (200 OK):**
```json
{
  "success": true,
  "data": {
    "sessions": [
      {
        "id": "uuid",
        "started": "2025-01-01T00:00:00.000Z",
        "ended": "2025-01-01T00:10:00.000Z",
        "duration_ms": 600000,
        "app_version": "1.2.3",
        "identity_id": "uuid",
        "user_id": "user123",
        "statistics": {
          "actions_count": 25,
          "errors_count": 1,
          "feedback_count": 0
        }
      }
    ],
    "pagination": {
      "total": 5000,
      "limit": 100,
      "offset": 0,
      "has_more": true
    }
  }
}
```

### GET /api/v1/analytics/apps/:app_id/actions

Gets action distribution and analytics for a specific app.

**Query Parameters:**
- `date_from`, `date_to` (optional): Filter by date range

**Response (200 OK):**
```json
{
  "success": true,
  "data": {
    "total_actions": 45000,
    "average_actions_per_session": 9.2,
    "category_distribution": [
      {
        "category": "Button Press",
        "subcategory": "Login Button",
        "count": 12500,
        "percentage": 27.78
      },
      {
        "category": "Page View",
        "subcategory": null,
        "count": 15000,
        "percentage": 33.33
      }
    ],
    "data_type_distribution": [
      {
        "data_type": "text",
        "count": 30000,
        "percentage": 66.67
      },
      {
        "data_type": null,
        "count": 15000,
        "percentage": 33.33
      }
    ],
    "hourly_distribution": [
      {
        "hour": 0,
        "count": 1200
      },
      {
        "hour": 1,
        "count": 800
      }
    ]
  }
}
```

### GET /api/v1/analytics/identities/:identity_id

Gets analytics for a specific identity (device).

**Query Parameters:**
- `date_from`, `date_to` (optional): Filter session data

**Response (200 OK):**
```json
{
  "success": true,
  "data": {
    "identity": {
      "id": "uuid",
      "hardware_signature": "abcdef123456789...",
      "created": "2025-01-01T00:00:00.000Z"
    },
    "statistics": {
      "apps_used": 3,
      "total_sessions": 150,
      "total_actions": 1200,
      "total_errors": 5,
      "latest_activity": 1704067200000
    },
    "apps": [
      {
        "app_id": "uuid",
        "app_name": "YourAppName",
        "user_id": "user123",
        "current_version": "1.2.3",
        "total_sessions": 100,
        "total_actions": 800,
        "total_errors": 3,
        "total_feedback": 1,
        "latest_session": "2025-01-01T00:00:00.000Z",
        "session_history": [
          {
            "id": "uuid",
            "started": "2025-01-01T00:00:00.000Z",
            "ended": "2025-01-01T00:10:00.000Z",
            "app_version": "1.2.3"
          }
        ]
      }
    ]
  }
}
```

### GET /api/v1/analytics/actions/flow/:session_id

Gets action flow (chronological sequence) for a specific session.

**Response (200 OK):**
```json
{
  "success": true,
  "data": {
    "session": {
      "id": "uuid",
      "started": "2025-01-01T00:00:00.000Z",
      "ended": "2025-01-01T00:10:00.000Z",
      "duration_ms": 600000,
      "app_name": "YourAppName",
      "app_version": "1.2.3",
      "user_id": "user123"
    },
    "event_flow": [
      {
        "type": "action",
        "timestamp": "2025-01-01T00:00:01.000Z",
        "category": "Page View",
        "subcategory": "Login",
        "sequence": 1,
        "time_since_start_ms": 1000,
        "time_since_previous_ms": 0
      },
      {
        "type": "action",
        "timestamp": "2025-01-01T00:00:05.000Z",
        "category": "Button Press",
        "subcategory": "Login Button",
        "sequence": 2,
        "time_since_start_ms": 5000,
        "time_since_previous_ms": 4000
      },
      {
        "type": "error",
        "timestamp": "2025-01-01T00:00:10.000Z",
        "description": "Network timeout during login...",
        "has_supporting_data": true,
        "sequence": 3,
        "time_since_start_ms": 10000,
        "time_since_previous_ms": 5000
      },
      {
        "type": "feedback",
        "timestamp": "2025-01-01T00:00:15.000Z",
        "category": "Error",
        "description": "Login keeps failing...",
        "sequence": 4,
        "time_since_start_ms": 15000,
        "time_since_previous_ms": 5000
      }
    ],
    "statistics": {
      "total_events": 4,
      "actions": 2,
      "errors": 1,
      "feedback": 1
    }
  }
}
```

---

## Admin Endpoints

Administrative endpoints for app registration and API key management. Require special admin authentication.

### Authentication

Admin endpoints require a separate admin API key:

```http
Authorization: Bearer admin-api-key
```

Set via environment variable:
```bash
ADMIN_API_KEY="secure-admin-key-for-management"
```

### POST /api/v1/admin/apps/register

Register a new application and generate API key.

**Request Body:**
```json
{
  "app_name": "MyNewApp",
  "app_description": "Description of the application",
  "contact_email": "developer@company.com",
  "permissions": ["read", "write", "analytics"],
  "rate_limit": 2000,
  "ip_whitelist": ["192.168.1.0/24"]
}
```

**Validation:**
- `app_name`: Letters, numbers, spaces, hyphens, underscores only
- `contact_email`: Valid email format
- `permissions`: Array containing "read", "write", "analytics"
- `rate_limit`: 100-10000 requests per hour
- `ip_whitelist`: Array of IP addresses/ranges

**Response (201 Created):**
```json
{
  "success": true,
  "data": {
    "app_id": "uuid",
    "app_name": "MyNewApp",
    "api_key": "mynewapp_a1b2c3d4e5f6g7h8i9j0k1l2m3n4o5p6",
    "permissions": ["read", "write", "analytics"],
    "rate_limit": 2000,
    "contact_email": "developer@company.com",
    "created_at": "2025-01-01T00:00:00.000Z",
    "setup_instructions": {
      "environment_variable": "TELEMETRY_API_KEY=\"mynewapp_a1b2c3d4e5f6g7h8i9j0k1l2m3n4o5p6\"",
      "base_url": "http://localhost:3001/api/v1",
      "documentation": "See API documentation for integration guide"
    }
  }
}
```

### GET /api/v1/admin/apps

List all registered applications.

**Response (200 OK):**
```json
{
  "success": true,
  "data": {
    "apps": [
      {
        "id": "uuid",
        "name": "MyNewApp",
        "created": "2025-01-01T00:00:00.000Z",
        "active_identities": 150,
        "api_key_masked": "mynewapp_...o5p6",
        "permissions": ["read", "write", "analytics"],
        "rate_limit": 2000,
        "last_used": "2025-01-01T00:00:00.000Z"
      }
    ],
    "total": 12
  }
}
```

### POST /api/v1/admin/apps/:app_id/rotate-key

Rotate API key for an application.

**Response (200 OK):**
```json
{
  "success": true,
  "data": {
    "app_id": "uuid",
    "app_name": "MyNewApp",
    "new_api_key": "mynewapp_z9y8x7w6v5u4t3s2r1q0p9o8n7m6l5k4",
    "rotated_at": "2025-01-01T00:00:00.000Z",
    "warning": "Update all app instances with the new API key"
  }
}
```

### DELETE /api/v1/admin/apps/:app_id/revoke

Revoke access for an application.

**Response (200 OK):**
```json
{
  "success": true,
  "data": {
    "app_id": "uuid",
    "app_name": "MyNewApp",
    "revoked_at": "2025-01-01T00:00:00.000Z",
    "message": "API key revoked - app can no longer access telemetry endpoints"
  }
}
```

---

## Rate Limiting

All API endpoints are rate limited to prevent abuse:

- **Default Limit**: 1000 requests per hour per IP address
- **Headers**: Rate limit information included in responses
  - `X-RateLimit-Limit`: Request limit per window
  - `X-RateLimit-Remaining`: Requests remaining in current window
  - `X-RateLimit-Reset`: Time when limit resets

**Rate Limit Exceeded (429 Too Many Requests):**
```json
{
  "success": false,
  "error": "Too many requests from this IP, please try again later",
  "retryAfter": "1 hour"
}
```

---

## Data Types and Validation

### UUID Format
All UUIDs follow RFC 4122 format:
```
12345678-1234-5678-9abc-123456789012
```

### Timestamp Format
All timestamps use ISO 8601 format:
```
2025-01-01T00:00:00.000Z
```

### String Lengths
- Identity: 10-500 characters
- App name: 1-255 characters
- User ID: 1-255 characters
- Category: 1-100 characters
- Subcategory: up to 255 characters
- Data description: up to 1,000 characters
- Error description: 1-5,000 characters
- Supporting data: up to 10,000 characters
- User feedback: 1-5,000 characters

### Data Types for Actions
- `text`: String data (default)
- `integer`: Numeric data (validated as integer)
- `boolean`: True/false data

---

## Security Features

### Input Sanitization
- SQL injection prevention via parameterized queries
- XSS prevention for user feedback
- Script injection pattern detection
- Content length validation
- Character repetition limits

### Authentication Security
- Constant-time API key comparison
- Bearer token format validation
- Failed attempt logging
- Request ID tracking

### Data Protection
- Hardware signatures partially masked in responses
- Supporting data truncated in list responses
- User feedback content sanitized
- Error details filtered by environment

---

## SDKs and Integration

Official SDKs are available for:
- JavaScript/Node.js
- Python
- Custom implementations for iOS, Android, etc.

See the integration guide and generated SDK documentation for implementation details.

---

## Dashboard Analytics Endpoints (Supabase Auth)

These endpoints are used by the web dashboard and require Supabase authentication instead of API keys.

### GET /api/v1/dashboard/analytics/overview

Get overview analytics for the dashboard with date filtering.

**Authentication**: Supabase Bearer Token

**Query Parameters**:
- `from` (optional): Start date in YYYY-MM-DD format
- `to` (optional): End date in YYYY-MM-DD format

**Response**:
```json
{
  "success": true,
  "data": {
    "overview": {
      "total_apps": 5,
      "total_identities": 100,
      "total_users": 50,
      "total_sessions": 1000,
      "total_actions": 5000,
      "total_errors": 25,
      "total_feedback": 10,
      "error_rate": 2.5
    }
  }
}
```

### GET /api/v1/dashboard/analytics/apps

Get all apps with statistics for the dashboard.

**Authentication**: Supabase Bearer Token

**Query Parameters**:
- `from` (optional): Start date in YYYY-MM-DD format
- `to` (optional): End date in YYYY-MM-DD format

**Response**:
```json
{
  "success": true,
  "data": {
    "apps": [
      {
        "id": "app-uuid",
        "name": "My App",
        "created": "2024-01-01T00:00:00Z",
        "statistics": {
          "total_sessions": 100,
          "unique_identities": 25,
          "total_actions": 500,
          "total_errors": 5,
          "average_session_duration_ms": 300000,
          "version_distribution": {
            "1.0.0": 60,
            "1.0.1": 40
          },
          "latest_session": "2024-03-01T12:00:00Z"
        }
      }
    ]
  }
}
```

### GET /api/v1/dashboard/analytics/apps/:appId

Get detailed analytics for a specific app.

**Authentication**: Supabase Bearer Token

**Path Parameters**:
- `appId`: The UUID of the app

**Query Parameters**:
- `from` (optional): Start date in YYYY-MM-DD format
- `to` (optional): End date in YYYY-MM-DD format

**Response**:
```json
{
  "success": true,
  "data": {
    "app": {
      "id": "app-uuid",
      "name": "My App"
    },
    "statistics": {
      "total_sessions": 100,
      "completed_sessions": 90,
      "sessions_with_errors": 5,
      "average_session_duration_ms": 300000,
      "average_actions_per_session": 5,
      "error_rate": 5.0
    },
    "sessions": [
      {
        "id": "session-uuid",
        "app_name": "My App",
        "app_version": "1.0.0",
        "identity_id": "hardware-id",
        "user_id": "user@example.com",
        "started": "2024-03-01T12:00:00Z",
        "ended": "2024-03-01T12:05:00Z",
        "duration_ms": 300000,
        "statistics": {
          "actions_count": 10,
          "errors_count": 0
        }
      }
    ]
  }
}
```

### GET /api/v1/dashboard/analytics/identities/:identityId

Get detailed analytics for a specific identity (hardware signature).

**Authentication**: Supabase Bearer Token

**Path Parameters**:
- `identityId`: The hardware signature of the identity

**Query Parameters**:
- `from` (optional): Start date in YYYY-MM-DD format
- `to` (optional): End date in YYYY-MM-DD format

**Response**:
```json
{
  "success": true,
  "data": {
    "identity": {
      "id": "hardware-signature",
      "createdAt": "2024-01-01T00:00:00Z"
    },
    "statistics": {
      "totalApps": 3,
      "totalSessions": 150,
      "lastSessionDate": "2024-03-01T12:00:00Z"
    },
    "apps": [
      {
        "id": "app-uuid",
        "name": "App Name",
        "totalSessions": 50,
        "lastSessionDate": "2024-03-01T12:00:00Z",
        "totalActions": 250,
        "lastSessionActions": 10
      }
    ]
  }
}
```

### GET /api/v1/dashboard/analytics/actions/flow/:sessionId

Get the chronological flow of events in a session.

**Authentication**: Supabase Bearer Token

**Path Parameters**:
- `sessionId`: The UUID of the session

**Response**:
```json
{
  "success": true,
  "data": {
    "session": {
      "id": "session-uuid",
      "app_id": "app-uuid",
      "app_name": "My App",
      "app_version": "1.0.0",
      "identity_id": "hardware-id",
      "user_id": "user@example.com",
      "started": "2024-03-01T12:00:00Z",
      "ended": "2024-03-01T12:05:00Z",
      "duration_ms": 300000
    },
    "event_flow": [
      {
        "type": "session_start",
        "timestamp": "2024-03-01T12:00:00Z",
        "relative_ms": 0
      },
      {
        "type": "action",
        "timestamp": "2024-03-01T12:00:05Z",
        "relative_ms": 5000,
        "details": {
          "category": "navigation",
          "subcategory": "page_view",
          "description": "Viewed home page"
        }
      },
      {
        "type": "error",
        "timestamp": "2024-03-01T12:00:10Z",
        "relative_ms": 10000,
        "details": {
          "description": "Network timeout"
        }
      },
      {
        "type": "session_end",
        "timestamp": "2024-03-01T12:05:00Z",
        "relative_ms": 300000
      }
    ],
    "summary": {
      "total_events": 4,
      "actions_count": 1,
      "errors_count": 1
    }
  }
}
```

---

## Additional Dashboard Analytics Endpoints

### Get All Identities

**GET** `/dashboard/analytics/identities`

Retrieve all identities with their session counts and activity data.

**Authentication**: Supabase Bearer Token

**Query Parameters**:
- `from` (optional): Start date (ISO format)
- `to` (optional): End date (ISO format)

**Response**:
```json
{
  "success": true,
  "data": {
    "identities": [
      {
        "identity_id": "hardware-signature-abc123",
        "session_count": 5,
        "total_actions": 150,
        "last_activity": "2024-03-01T14:30:00Z",
        "apps_used": ["App 1", "App 2"]
      }
    ]
  }
}
```

### Get App Sessions

**GET** `/dashboard/analytics/apps/{appId}/sessions`

Retrieve all sessions for a specific app.

**Authentication**: Supabase Bearer Token

**Path Parameters**:
- `appId`: The UUID of the app

**Query Parameters**:
- `from` (optional): Start date (ISO format)
- `to` (optional): End date (ISO format)

**Response**:
```json
{
  "success": true,
  "data": {
    "sessions": [
      {
        "id": "session-uuid",
        "identity_id": "hardware-signature",
        "user_id": "user@example.com",
        "session_start": "2024-03-01T12:00:00Z",
        "session_end": "2024-03-01T12:05:00Z",
        "duration_ms": 300000,
        "app_version": "1.0.0"
      }
    ]
  }
}
```

### Get App Actions

**GET** `/dashboard/analytics/apps/{appId}/actions`

Retrieve all actions for a specific app.

**Authentication**: Supabase Bearer Token

**Path Parameters**:
- `appId`: The UUID of the app

**Query Parameters**:
- `from` (optional): Start date (ISO format)
- `to` (optional): End date (ISO format)

**Response**:
```json
{
  "success": true,
  "data": {
    "actions": [
      {
        "id": "action-uuid",
        "session_id": "session-uuid",
        "category": "navigation",
        "subcategory": "page_view",
        "data_type": "text",
        "data_value": "home_page",
        "data_description": "User viewed home page",
        "timestamp": "2024-03-01T12:00:05Z",
        "identity_id": "hardware-signature",
        "user_id": "user@example.com"
      }
    ]
  }
}
```

### Get Application Errors (Paginated)

**GET** `/dashboard/analytics/errors`

Retrieve application errors with pagination support.

**Authentication**: Supabase Bearer Token

**Query Parameters**:
- `page` (optional): Page number (default: 1)
- `limit` (optional): Items per page (default: 50, max: 100)
- `from` (optional): Start date (ISO format)
- `to` (optional): End date (ISO format)
- `app_id` (optional): Filter by specific app UUID

**Response**:
```json
{
  "success": true,
  "data": {
    "errors": [
      {
        "id": "error-uuid",
        "description": "Network timeout occurred",
        "category": "Error",
        "timestamp": "2024-03-01T12:00:10Z",
        "has_supporting_data": true,
        "app_name": "My App",
        "user_id": "user@example.com",
        "session_id": "session-uuid",
        "session_start": "2024-03-01T12:00:00Z",
        "identity_signature": "hardware-signature-abc123..."
      }
    ],
    "pagination": {
      "current_page": 1,
      "total_pages": 25,
      "total": 1250,
      "limit": 50
    }
  }
}
```

### Get User Feedback (Paginated)

**GET** `/dashboard/analytics/feedback`

Retrieve user feedback with pagination support.

**Authentication**: Supabase Bearer Token

**Query Parameters**:
- `page` (optional): Page number (default: 1)
- `limit` (optional): Items per page (default: 50, max: 100)
- `from` (optional): Start date (ISO format)
- `to` (optional): End date (ISO format)
- `app_id` (optional): Filter by specific app UUID

**Response**:
```json
{
  "success": true,
  "data": {
    "feedback": [
      {
        "id": "feedback-uuid",
        "description": "The app is great but could use dark mode",
        "category": "Feedback",
        "timestamp": "2024-03-01T12:00:15Z",
        "app_name": "My App",
        "user_id": "user@example.com",
        "session_id": "session-uuid",
        "session_start": "2024-03-01T12:00:00Z",
        "identity_signature": "hardware-signature-abc123..."
      }
    ],
    "pagination": {
      "current_page": 1,
      "total_pages": 10,
      "total": 500,
      "limit": 50
    }
  }
}
```

**Error Response Format**:
All endpoints return errors in this format:
```json
{
  "success": false,
  "error": "Error message",
  "details": "Detailed error information (development only)"
}
```

---

## Support and Contact

- **API Issues**: Check server logs and error codes
- **Integration Help**: See app-specific integration guides
- **Rate Limits**: Contact admin for limit increases
- **Security Concerns**: Report via secure channels

Generated API documentation for Telemetry Solution MCP v1.0.0