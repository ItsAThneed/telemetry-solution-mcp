# API Reference Guide

**© 2025 ItsAThneed. All Rights Reserved.**

*This document is part of the Telemetry Solution MCP system and is proprietary and confidential. Unauthorized distribution or copying is prohibited.*

---

## Overview

The Telemetry Solution MCP API provides comprehensive endpoints for telemetry data collection, session management, and analytics retrieval. All endpoints require API key authentication and follow RESTful conventions.

### Base URL

```
Production: https://api.your-domain.com
Development: http://localhost:3001
```

### Authentication

All API requests require authentication using a Bearer token in the Authorization header:

```http
Authorization: Bearer your-api-key-here
```

### Response Format

All API responses follow a consistent JSON structure:

```json
{
  "success": true,
  "data": { /* response data */ },
  "error": null,
  "timestamp": "2025-01-XX T00:00:00.000Z"
}
```

Error responses include additional details:

```json
{
  "success": false,
  "data": null,
  "error": "Error description",
  "details": "Detailed error information (development only)"
}
```

## Session Management

### Start Session

Create a new telemetry session for data collection.

**Endpoint:** `POST /api/v1/sessions/start`

**Request Body:**
```json
{
  "identity": "hardware-fingerprint-string",
  "app_version": "1.0.0",
  "user": {
    "id": "user123",
    "email": "user@example.com",
    "name": "John Doe"
  },
  "metadata": {
    "platform": "web",
    "browser": "Chrome 120.0",
    "screen_resolution": "1920x1080"
  }
}
```

**Response:**
```json
{
  "success": true,
  "data": {
    "session_id": "uuid-here",
    "session_token": "cryptographic-token",
    "expires_at": "2025-01-XX T01:00:00.000Z",
    "iau_combination_id": "uuid-here"
  }
}
```

### End Session

Properly close a telemetry session.

**Endpoint:** `POST /api/v1/sessions/end`

**Request Body:**
```json
{
  "session_id": "uuid-here",
  "session_token": "cryptographic-token"
}
```

**Response:**
```json
{
  "success": true,
  "data": {
    "session_id": "uuid-here",
    "duration_seconds": 1847,
    "actions_logged": 23,
    "errors_logged": 1
  }
}
```

### Extend Session (Heartbeat)

Extend an active session to prevent automatic timeout.

**Endpoint:** `POST /api/v1/sessions/heartbeat`

**Request Body:**
```json
{
  "session_id": "uuid-here",
  "session_token": "cryptographic-token"
}
```

### Get Session Details

Retrieve detailed information about a specific session.

**Endpoint:** `GET /api/v1/sessions/{session_id}`

**Query Parameters:**
- `include_actions` (boolean): Include action logs in response
- `include_errors` (boolean): Include error logs in response

**Response:**
```json
{
  "success": true,
  "data": {
    "session_id": "uuid-here",
    "start_time": "2025-01-XX T00:00:00.000Z",
    "end_time": "2025-01-XX T00:30:00.000Z",
    "app_version": "1.0.0",
    "user": {
      "id": "user123",
      "email": "user@example.com"
    },
    "actions": [...],  // if include_actions=true
    "errors": [...]    // if include_errors=true
  }
}
```

## Action Logging

### Log Single Action

Record a user action or system event.

**Endpoint:** `POST /api/v1/actions`

**Request Body:**
```json
{
  "session_id": "uuid-here",
  "session_token": "cryptographic-token",
  "category": "user_interaction",
  "subcategory": "button_click",
  "data_type": "text",
  "data_value": "subscribe_button",
  "data_description": "User clicked the subscribe button"
}
```

**Response:**
```json
{
  "success": true,
  "data": {
    "action_id": "uuid-here",
    "logged_at": "2025-01-XX T00:00:00.000Z"
  }
}
```

### Log Batch Actions

Record multiple actions in a single request for performance.

**Endpoint:** `POST /api/v1/actions/batch`

**Request Body:**
```json
{
  "session_id": "uuid-here",
  "session_token": "cryptographic-token",
  "actions": [
    {
      "category": "navigation",
      "subcategory": "page_view",
      "data_type": "text",
      "data_value": "/dashboard"
    },
    {
      "category": "user_interaction",
      "subcategory": "button_click",
      "data_type": "text",
      "data_value": "export_data"
    }
  ]
}
```

### Get Session Actions

Retrieve all actions for a specific session.

**Endpoint:** `GET /api/v1/actions/session/{session_id}`

**Query Parameters:**
- `limit` (integer): Maximum number of actions to return (default: 100)
- `offset` (integer): Number of actions to skip
- `category` (string): Filter by action category

## Error Logging

### Log Application Error

Record application errors with stack traces.

**Endpoint:** `POST /api/v1/errors`

**Request Body:**
```json
{
  "session_id": "uuid-here",
  "session_token": "cryptographic-token",
  "error_type": "TypeError",
  "error_message": "Cannot read property 'name' of undefined",
  "stack_trace": "TypeError: Cannot read property...\n    at Component.render...",
  "severity": "medium",
  "resolved": false
}
```

### Log User Feedback

Record user-reported issues and feedback.

**Endpoint:** `POST /api/v1/errors/feedback`

**Request Body:**
```json
{
  "session_id": "uuid-here",
  "session_token": "cryptographic-token",
  "feedback_text": "The export feature is not working properly",
  "feedback_category": "bug_report",
  "user_email": "user@example.com",
  "priority": "medium"
}
```

### Get Application Errors

Retrieve errors for analysis and debugging.

**Endpoint:** `GET /api/v1/errors`

**Query Parameters:**
- `session_id` (string): Filter by session
- `error_type` (string): Filter by error type
- `severity` (string): Filter by severity level
- `resolved` (boolean): Filter by resolution status
- `limit`, `offset`: Pagination

### Get User Feedback

Retrieve user-submitted feedback and reports.

**Endpoint:** `GET /api/v1/errors/feedback`

**Query Parameters:**
- `session_id` (string): Filter by session
- `category` (string): Filter by feedback category
- `priority` (string): Filter by priority level
- `limit`, `offset`: Pagination

## Analytics Endpoints

### App Overview

Get high-level analytics for an application.

**Endpoint:** `GET /api/v1/analytics/overview`

**Query Parameters:**
- `from` (ISO date): Start date for analytics
- `to` (ISO date): End date for analytics
- `app_id` (string): Filter by specific app (optional)

**Response:**
```json
{
  "success": true,
  "data": {
    "total_sessions": 1250,
    "unique_identities": 750,
    "total_actions": 15600,
    "total_errors": 45,
    "avg_session_duration": 1247,
    "period": {
      "start": "2025-01-01T00:00:00.000Z",
      "end": "2025-01-07T23:59:59.999Z"
    }
  }
}
```

### Sessions Analytics

Detailed session analytics and trends.

**Endpoint:** `GET /api/v1/analytics/sessions`

**Query Parameters:**
- `from`, `to`: Date range
- `group_by`: `day`, `hour`, `week` (default: day)
- `app_id`: Filter by app

### Actions Analytics

Action logging analytics and patterns.

**Endpoint:** `GET /api/v1/analytics/actions`

**Query Parameters:**
- `from`, `to`: Date range
- `category`: Filter by action category
- `group_by`: Grouping method

### Errors Analytics

Error tracking and trend analysis.

**Endpoint:** `GET /api/v1/analytics/errors`

### User Behavior Analytics

Identity-based behavior analysis.

**Endpoint:** `GET /api/v1/analytics/users`

### Version Analytics

App version usage and adoption tracking.

**Endpoint:** `GET /api/v1/analytics/versions`

## Dashboard Analytics

### Dashboard Overview

Get comprehensive dashboard metrics.

**Endpoint:** `GET /api/v1/dashboard/analytics/overview`

### Dashboard Errors

Get paginated error data for dashboard display.

**Endpoint:** `GET /api/v1/dashboard/analytics/errors`

**Query Parameters:**
- `page` (integer): Page number (default: 1)
- `limit` (integer): Items per page (default: 50, max: 50)
- `from`, `to`: Date range filter
- `app_id`: App filter

### Dashboard Feedback

Get paginated user feedback for dashboard.

**Endpoint:** `GET /api/v1/dashboard/analytics/feedback`

**Query Parameters:**
- `page`, `limit`: Pagination
- `from`, `to`: Date range
- `category`: Feedback category filter

## Admin Endpoints

### Register App

Register a new application and generate API keys.

**Endpoint:** `POST /api/v1/admin/apps`

**Request Body:**
```json
{
  "app_name": "My Application",
  "description": "Description of the application",
  "admin_api_key": "your-admin-key"
}
```

**Response:**
```json
{
  "success": true,
  "data": {
    "app_id": "uuid-here",
    "app_name": "My Application",
    "api_key": "generated-api-key",
    "created_at": "2025-01-XX T00:00:00.000Z"
  }
}
```

### List Apps

Retrieve all registered applications.

**Endpoint:** `GET /api/v1/admin/apps`

### Get API Key

Retrieve the full API key for a specific application (admin only).

**Endpoint:** `GET /api/v1/admin/apps/{app_id}/api-key`

**Response:**
```json
{
  "success": true,
  "data": {
    "app_id": "uuid",
    "app_name": "string",
    "api_key": "full_api_key_string",
    "contact_email": "string",
    "permissions": ["write"],
    "rate_limit": 1000,
    "created_at": "2025-09-03T21:34:36.897Z",
    "last_used": null
  }
}
```

### Rotate API Key

Generate a new API key for an application.

**Endpoint:** `POST /api/v1/admin/apps/{app_id}/rotate-key`

### Revoke API Key

Revoke an API key and disable access.

**Endpoint:** `POST /api/v1/admin/apps/{app_id}/revoke`

## Rate Limiting

### Default Limits
- **Standard API Keys**: 1,000 requests per hour
- **Admin API Keys**: 10,000 requests per hour
- **Burst allowance**: 100 requests per minute

### Rate Limit Headers

```http
X-RateLimit-Limit: 1000
X-RateLimit-Remaining: 847
X-RateLimit-Reset: 1610000000
X-RateLimit-Retry-After: 3600
```

### Rate Limit Exceeded

```json
{
  "success": false,
  "error": "Rate limit exceeded. Maximum 1000 requests per hour.",
  "retry_after": 3600
}
```

## Error Codes

### Common HTTP Status Codes

- **200 OK**: Request successful
- **201 Created**: Resource created successfully
- **400 Bad Request**: Invalid request parameters
- **401 Unauthorized**: Invalid or missing API key
- **403 Forbidden**: Insufficient permissions
- **404 Not Found**: Resource not found
- **429 Too Many Requests**: Rate limit exceeded
- **500 Internal Server Error**: Server error

### Application Error Codes

- **INVALID_SESSION**: Session ID invalid or expired
- **INVALID_TOKEN**: Session token invalid or expired
- **VALIDATION_ERROR**: Request data validation failed
- **RATE_LIMIT_EXCEEDED**: API rate limit exceeded
- **APP_NOT_FOUND**: Application not found
- **SESSION_EXPIRED**: Session has expired (1-hour timeout)

## SDK Integration

### JavaScript/Node.js

```bash
npm install @itsathneed/telemetry-sdk
```

```javascript
import { TelemetryClient } from '@itsathneed/telemetry-sdk';

const client = new TelemetryClient({
  apiKey: 'your-api-key',
  baseUrl: 'https://api.your-domain.com',
  timeout: 5000
});
```

### Python

```bash
pip install telemetry-sdk
```

```python
from telemetry_sdk import TelemetryClient

client = TelemetryClient('your-api-key')
```

## Testing & Development

### Test Environment

```
Base URL: http://localhost:3001
Test API Key: development-test-key-12345
```

### Sample Data

The system includes comprehensive sample data for testing:
- 10+ sample applications
- 1000+ sample sessions
- Realistic user interaction patterns
- Various error types and scenarios

### Health Check

**Endpoint:** `GET /api/v1/health`

```json
{
  "status": "healthy",
  "database": "connected",
  "timestamp": "2025-01-XX T00:00:00.000Z"
}
```

---

*For additional support and advanced integration patterns, see our [Integration Guide](./INTEGRATION-GUIDE.md) and [Security Guide](./SECURITY-GUIDE.md).*