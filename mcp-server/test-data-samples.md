# MCP Inspector Test Data Samples

This document provides sample UUIDs and parameters for testing each MCP tool with the Inspector.

## Sample Data Requirements

Before testing with MCP Inspector, ensure your database has sample data. If not, run the sample data generation script from the main API directory:

```bash
cd ../api
npm run generate-sample-data  # If this script exists
```

## Test Cases for MCP Inspector

### 1. query_app_analytics

**Basic Test:**
```json
{
  "app_id": "123e4567-e89b-12d3-a456-426614174000",
  "date_range": {
    "start_date": "2024-01-01T00:00:00.000Z",
    "end_date": "2024-01-31T23:59:59.999Z"
  }
}
```

**With Specific Metrics:**
```json
{
  "app_id": "123e4567-e89b-12d3-a456-426614174000",
  "date_range": {
    "start_date": "2024-01-01T00:00:00.000Z",
    "end_date": "2024-01-07T23:59:59.999Z"
  },
  "metrics": ["sessions", "actions", "errors"]
}
```

### 2. query_user_behavior

**Basic Test:**
```json
{
  "identity_id": "987fcdeb-51a2-43d7-8f92-123456789abc",
  "date_range": {
    "start_date": "2024-01-01T00:00:00.000Z",
    "end_date": "2024-01-31T23:59:59.999Z"
  }
}
```

### 3. generate_session_flow

**Basic Test:**
```json
{
  "session_id": "456def78-90ab-cdef-1234-567890abcdef"
}
```

### 4. analyze_error_patterns

**Basic Test:**
```json
{
  "app_id": "123e4567-e89b-12d3-a456-426614174000",
  "date_range": {
    "start_date": "2024-01-01T00:00:00.000Z",
    "end_date": "2024-01-31T23:59:59.999Z"
  }
}
```

## Error Test Cases

### Invalid UUID Format
```json
{
  "app_id": "invalid-uuid-format",
  "date_range": {
    "start_date": "2024-01-01T00:00:00.000Z",
    "end_date": "2024-01-31T23:59:59.999Z"
  }
}
```

### Invalid Date Range
```json
{
  "app_id": "123e4567-e89b-12d3-a456-426614174000",
  "date_range": {
    "start_date": "2024-01-31T23:59:59.999Z",
    "end_date": "2024-01-01T00:00:00.000Z"
  }
}
```

### Invalid Metrics
```json
{
  "app_id": "123e4567-e89b-12d3-a456-426614174000",
  "date_range": {
    "start_date": "2024-01-01T00:00:00.000Z",
    "end_date": "2024-01-31T23:59:59.999Z"
  },
  "metrics": ["invalid_metric", "sessions"]
}
```

### Missing Required Fields
```json
{
  "date_range": {
    "start_date": "2024-01-01T00:00:00.000Z",
    "end_date": "2024-01-31T23:59:59.999Z"
  }
}
```

## Authentication Test Cases

### Valid Authentication
Add to request headers in MCP Inspector:
```
Authorization: Bearer test-mcp-key-12345678901234567890123456789012
```

### Invalid Authentication
```
Authorization: Bearer invalid-key
```

### Admin Authentication
```
Authorization: Bearer admin-test-key-12345678901234567890123456789012
```

### No Authentication
(Don't include Authorization header)

## Rate Limiting Test

Send multiple rapid requests to test rate limiting:
- Rate limit is set to 100 requests/hour for testing
- Should receive "Rate limit exceeded" after 100 requests

## Expected Success Response Format

All successful responses should follow this format:
```json
{
  "success": true,
  "data": {
    // Tool-specific data structure
  },
  "timestamp": "2024-01-15T10:30:00.000Z"
}
```

## Expected Error Response Format

All error responses should follow this format:
```json
{
  "success": false,
  "error": "User-friendly error message",
  "details": "Development details (only in development mode)"
}
```