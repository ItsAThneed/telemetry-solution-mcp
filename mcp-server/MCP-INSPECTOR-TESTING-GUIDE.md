# MCP Inspector Testing Guide

This guide provides step-by-step instructions for testing the Telemetry Solution MCP Server with MCP Inspector.

## 🚀 Quick Start

### Prerequisites
- Node.js 18+
- npm or yarn
- Internet connection (for MCP Inspector download)

### 1. Setup and Run
```bash
cd mcp-server
./scripts/test-with-inspector.sh
```

### 2. Access Inspector
1. **Open Browser**: Navigate to the URL shown in console output
   - Typically: `http://localhost:6274/?MCP_PROXY_AUTH_TOKEN=<token>`
2. **Use Session Token**: Token is automatically included in the URL
3. **Start Testing**: Inspector UI will load with our server connected

## 🔧 Manual Setup (Alternative)

If the script doesn't work in your environment:

```bash
# Install dependencies
cd mcp-server
npm install

# Set environment variables
export NODE_ENV=test
export MCP_API_KEYS="test-mcp-key-12345678901234567890123456789012"

# Run MCP Inspector manually
npx @modelcontextprotocol/inspector node src/test-server.js
```

## 🧪 Test Cases

### Authentication Testing

#### Valid Authentication
In MCP Inspector, set request headers:
```json
{
  "Authorization": "Bearer test-mcp-key-12345678901234567890123456789012"
}
```

#### Admin Authentication
```json
{
  "Authorization": "Bearer admin-test-key-12345678901234567890123456789012"
}
```

#### Expected: Authentication Success
- Request should be accepted
- Tool should execute successfully
- Response should include analytics data

### Tool Testing

#### 1. query_app_analytics

**Basic Test**:
```json
{
  "app_id": "123e4567-e89b-12d3-a456-426614174000",
  "date_range": {
    "start_date": "2024-01-01T00:00:00.000Z",
    "end_date": "2024-01-31T23:59:59.999Z"
  }
}
```

**Expected Response Structure**:
```json
{
  "success": true,
  "data": {
    "app": { "id": "...", "appName": "Demo Mobile App" },
    "sessions": { "totalSessions": 15420, "averageDurationMs": 324000 },
    "actions": { "totalActions": 89342, "categories": {...} },
    "errors": { "totalErrors": 234, "uniqueErrors": 45 },
    "users": { "totalIdentities": 8934, "activeIdentities": 6712 },
    "versions": { "versions": {...}, "totalVersions": 3 },
    "performance": { "averageSessionDuration": 324000 }
  },
  "timestamp": "2024-01-26T..."
}
```

**With Specific Metrics**:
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

#### 2. query_user_behavior

**Test Parameters**:
```json
{
  "identity_id": "987fcdeb-51a2-43d7-8f92-123456789abc",
  "date_range": {
    "start_date": "2024-01-01T00:00:00.000Z",
    "end_date": "2024-01-31T23:59:59.999Z"
  }
}
```

**Expected**: Detailed user behavior analysis with session patterns, action sequences, and usage trends.

#### 3. generate_session_flow

**Test Parameters**:
```json
{
  "session_id": "456def78-90ab-cdef-1234-567890abcdef"
}
```

**Expected**: Chronological timeline with session start/end, actions, errors, and feedback events.

#### 4. analyze_error_patterns

**Test Parameters**:
```json
{
  "app_id": "123e4567-e89b-12d3-a456-426614174000",
  "date_range": {
    "start_date": "2024-01-01T00:00:00.000Z",
    "end_date": "2024-01-31T23:59:59.999Z"
  }
}
```

**Expected**: Comprehensive error analysis with frequency, categorization, and trends.

### Error Testing

#### Invalid UUID
```json
{
  "app_id": "invalid-uuid-format",
  "date_range": {
    "start_date": "2024-01-01T00:00:00.000Z",
    "end_date": "2024-01-31T23:59:59.999Z"
  }
}
```

**Expected Error**:
```json
{
  "success": false,
  "error": "app_id must be a valid UUID format"
}
```

#### Invalid Date Range
```json
{
  "app_id": "123e4567-e89b-12d3-a456-426614174000",
  "date_range": {
    "start_date": "2024-01-31T23:59:59.999Z",
    "end_date": "2024-01-01T00:00:00.000Z"
  }
}
```

**Expected Error**:
```json
{
  "success": false,
  "error": "start_date must be before end_date"
}
```

#### Missing Required Fields
```json
{
  "date_range": {
    "start_date": "2024-01-01T00:00:00.000Z",
    "end_date": "2024-01-31T23:59:59.999Z"
  }
}
```

**Expected Error**:
```json
{
  "success": false,
  "error": "app_id is required"
}
```

#### Invalid Authentication
Remove Authorization header or use invalid token.

**Expected Error**:
```json
{
  "success": false,
  "error": "Invalid API key"
}
```

## 📊 Understanding Test Results

### Success Indicators
- ✅ **HTTP 200** status codes
- ✅ **"success": true** in response body
- ✅ **Structured data** matching expected schema
- ✅ **Realistic values** in analytics responses
- ✅ **Proper timestamps** in ISO 8601 format

### Error Indicators  
- ❌ **HTTP 4xx/5xx** status codes
- ❌ **"success": false** in response body
- ❌ **Clear error messages** explaining the issue
- ❌ **No sensitive data** leaked in error responses

### Performance Expectations
- **Response Times**: < 100ms for mock data
- **Data Volume**: Handle large JSON responses (>50KB)
- **Concurrent Requests**: Support multiple simultaneous requests

## 🐛 Troubleshooting

### Inspector Won't Start
```bash
# Clear npm cache
npm cache clean --force

# Try with latest inspector
npx @modelcontextprotocol/inspector@latest node src/test-server.js
```

### Connection Refused
- Check that the server started successfully
- Verify no other process is using port 6274/6277
- Check firewall settings

### Authentication Failures
- Verify API keys are exactly as specified in test data
- Check Authorization header format: `Bearer <token>`
- Ensure no extra whitespace in tokens

### Tool Not Found
- Verify server startup logs show all 4 tools registered
- Check for JavaScript errors in console
- Restart the inspector and server

### Response Errors
- Check server logs for detailed error information
- Verify input parameters match expected schema exactly
- Ensure UUIDs are properly formatted
- Confirm dates are in ISO 8601 format

## 📝 Test Checklist

### Basic Functionality
- [ ] Inspector starts without errors
- [ ] All 4 tools are discovered and listed
- [ ] Authentication works with test API keys
- [ ] Each tool returns realistic mock data
- [ ] Response format matches expected schema

### Authentication & Security
- [ ] Valid API keys are accepted
- [ ] Invalid API keys are rejected
- [ ] Admin keys provide appropriate access
- [ ] No authentication allows no access
- [ ] Error messages don't leak sensitive info

### Input Validation
- [ ] Valid UUIDs are accepted
- [ ] Invalid UUIDs are rejected with clear errors
- [ ] Valid date ranges work properly
- [ ] Invalid date ranges are rejected
- [ ] Required fields are enforced
- [ ] Optional fields work correctly

### Error Handling
- [ ] Missing parameters trigger appropriate errors
- [ ] Invalid data types are handled gracefully
- [ ] Network errors are handled properly
- [ ] Server errors include helpful information
- [ ] Error response format is consistent

### Performance & Scale
- [ ] Responses are returned quickly (< 1s)
- [ ] Large datasets are handled properly
- [ ] Multiple concurrent requests work
- [ ] Memory usage remains stable
- [ ] No resource leaks detected

## 🎯 Expected Test Results

If everything is working correctly, you should see:

- **✅ 4 Tools Discovered**: All analytics tools properly registered
- **✅ Authentication Working**: Test API keys accepted
- **✅ Realistic Data**: Mock responses with comprehensive analytics
- **✅ Proper Validation**: Invalid inputs rejected with clear errors
- **✅ Fast Performance**: Sub-second response times
- **✅ Error Handling**: Graceful handling of all error conditions

## 📚 Additional Resources

- **Test Data Samples**: See `test-data-samples.md` for comprehensive test cases
- **Test Results**: See `MCP-INSPECTOR-TEST-RESULTS.md` for detailed test outcomes
- **Server Documentation**: See `README.md` for server setup and configuration
- **Integration Guide**: See `../docs/mcp-server-integration.md` for production usage

## 🚀 Next Steps

After successful testing:

1. **Production Database**: Replace mock data with actual database connections
2. **Real Authentication**: Configure production API keys  
3. **Monitoring**: Set up logging and metrics collection
4. **Deployment**: Deploy server to production environment
5. **Client Integration**: Connect with Claude Desktop, Cursor, or other MCP clients

---

**Happy Testing!** 🎉

For issues or questions, check the troubleshooting section above or create an issue in the project repository.