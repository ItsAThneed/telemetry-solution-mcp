# MCP Server Guide

**© 2025 ItsAThneed. All Rights Reserved.**

*This document is part of the Telemetry Solution MCP system and is proprietary and confidential. Unauthorized distribution or copying is prohibited.*

---

## Overview

The Model Context Protocol (MCP) server provides AI agents like Claude with secure, read-only access to telemetry analytics data. This enables natural language querying, automated insights generation, and AI-powered analytics conversations.

## Features

### 🤖 AI Analytics Tools
- **`query_app_analytics`**: Comprehensive app analytics with flexible metrics
- **`query_user_behavior`**: Identity-based behavior analysis and patterns  
- **`generate_session_flow`**: Chronological session event timeline analysis
- **`analyze_error_patterns`**: Error frequency, trends, and impact analysis
- **`list_apps`**: Available applications for analysis
- **`get_recent_sessions`**: Recent session data with user context
- **`get_session_actions`**: Detailed action logs for specific sessions
- **`get_session_feedback`**: User feedback and reports for sessions

### 🔒 Enterprise Security
- Bearer token authentication with rate limiting
- Read-only access to aggregated data
- Input validation and sanitization
- Comprehensive audit logging

### ⚡ Production Ready
- Efficient database queries with connection pooling
- Comprehensive error handling and logging
- Stateless design for horizontal scaling
- Performance monitoring and health checks

## Quick Start

### 1. Prerequisites

- Node.js 18+
- PostgreSQL database with telemetry data
- Valid API key or development token

### 2. Installation

```bash
cd mcp-server
npm install
```

### 3. Environment Configuration

Create a `.env` file in the mcp-server directory:

```bash
# Database connection
DATABASE_URL="postgresql://user:password@localhost:5432/telemetry"

# Authentication
MCP_DEV_TOKEN="your-development-token-here"
MCP_API_KEYS="prod-key-1,prod-key-2"
MCP_ADMIN_API_KEYS="admin-key-1"

# Rate limiting
MCP_RATE_LIMIT_PER_HOUR=1000

# Logging
LOG_LEVEL="info"
NODE_ENV="development"
```

### 4. Start the Server

```bash
npm start
```

The server will start and listen for MCP connections via stdio.

## Claude Desktop Integration

### 1. Configuration

Add the MCP server to your Claude Desktop configuration:

**Location**: `~/Library/Application Support/Claude/claude_desktop_config.json` (macOS)

```json
{
  "mcpServers": {
    "telemetry-analytics": {
      "command": "node",
      "args": ["/absolute/path/to/mcp-server/src/server.js"],
      "env": {
        "MCP_DEV_TOKEN": "your-development-token",
        "DATABASE_URL": "postgresql://user:pass@localhost:5432/telemetry",
        "LOG_LEVEL": "info"
      }
    }
  }
}
```

### 2. Verification

1. Restart Claude Desktop
2. Look for "telemetry-analytics" in the MCP servers list
3. Test with a simple query: "What apps are available for analysis?"

### 3. Example Conversations

**Basic Analytics Query:**
```
Human: Show me analytics for our mobile app over the last 7 days

Claude: I'll query the analytics for your mobile app. Let me first see what apps are available...

[Uses list_apps tool to find mobile app ID]
[Uses query_app_analytics with date range]

Based on the data, your mobile app had:
- 1,250 sessions from 847 unique users
- Average session duration of 8.5 minutes
- 15,600 user actions logged
- 12 errors reported (0.96% error rate)
```

**User Behavior Analysis:**
```
Human: Can you analyze the behavior of user ID "user_abc123"?

Claude: I'll analyze the behavior patterns for user_abc123...

[Uses query_user_behavior tool]

This user shows consistent engagement patterns:
- 23 sessions over the past month
- Most active during weekday evenings (6-9 PM)
- Primary usage: dashboard views and report generation
- High feature adoption rate (uses 8/10 available features)
```

## Available Tools

### 1. list_apps

Get all available applications for analysis.

**Usage**: "What apps can I analyze?" or "List all available applications"

**Returns**:
- App ID and name
- Registration date
- Total sessions count
- Last activity timestamp

### 2. query_app_analytics

Comprehensive application analytics with flexible metrics.

**Parameters**:
- `app_id`: UUID of the application
- `date_range`: Start and end dates (ISO 8601)
- `metrics` (optional): Specific metrics to include

**Usage**: "Show me analytics for app X from January 1 to January 7"

**Returns**:
- Session statistics (count, duration, trends)
- User engagement metrics
- Action patterns and popular features
- Error rates and trends
- Version adoption data

### 3. query_user_behavior

Identity-based behavior analysis and usage patterns.

**Parameters**:
- `identity_id`: User identity (UUID or hardware signature)
- `date_range`: Analysis time period

**Usage**: "Analyze behavior for user identity abc123"

**Returns**:
- Session patterns and frequency
- Feature usage preferences
- Time-based activity patterns
- Cross-app usage (if applicable)
- Engagement trends over time

### 4. generate_session_flow

Chronological analysis of events within a specific session.

**Parameters**:
- `session_id`: UUID of the session to analyze

**Usage**: "Show me the flow of events in session xyz789"

**Returns**:
- Chronological action timeline
- Session duration and key milestones
- User journey through the application
- Error occurrences and context
- Feature interaction sequences

### 5. analyze_error_patterns

Error frequency analysis, trends, and impact assessment.

**Parameters**:
- `app_id`: Application to analyze
- `date_range`: Time period for analysis

**Usage**: "What error patterns do you see in our app this week?"

**Returns**:
- Error frequency and trends
- Most common error types
- Error impact on user experience
- Resolution status tracking
- Recommendations for improvements

### 6. get_recent_sessions

Get recent sessions with user context for deeper analysis.

**Parameters**:
- `app_id`: Application to query
- `limit` (optional): Number of sessions (default: 10, max: 50)

**Usage**: "Show me the 20 most recent sessions for the mobile app"

**Returns**:
- Session IDs and timestamps
- User information (when available)
- Session duration and status
- App version used
- Basic activity metrics

### 7. get_session_actions

Detailed action logs for a specific session.

**Parameters**:
- `session_id`: Session to analyze

**Usage**: "What actions were logged in session abc123?"

**Returns**:
- Complete action log with timestamps
- Action categories and details
- Data values and descriptions
- User interaction patterns within session

### 8. get_session_feedback

User feedback and reports for a specific session.

**Parameters**:
- `session_id`: Session to query

**Usage**: "What feedback did users provide in session xyz789?"

**Returns**:
- User feedback text
- Feedback categories and priority
- Associated error reports
- Context and timestamps

## Advanced Usage Patterns

### 1. Multi-Step Analysis

```
Human: I want to understand why our app's error rate increased last week

Claude: I'll help you analyze the error rate increase. Let me gather data systematically:

1. First, let me get overall app analytics for last week...
[Uses query_app_analytics]

2. Now let me analyze the specific error patterns...
[Uses analyze_error_patterns]

3. Let me look at some recent sessions to understand user impact...
[Uses get_recent_sessions, then get_session_actions for problematic sessions]

Based on this analysis, the error rate increase appears to be caused by:
- New feature rollout on January 3rd causing validation errors
- Specific user actions triggering unhandled edge cases
- Mobile app version 2.1.0 having compatibility issues

Recommendations:
- Rollback version 2.1.0 or hotfix the validation logic
- Add error handling for the identified edge cases
- Implement better testing for mobile compatibility
```

### 2. User Journey Analysis

```
Human: Can you trace a user's complete journey through our app?

Claude: I'll trace a complete user journey. Let me find a recent active user...

1. Getting recent sessions...
[Uses get_recent_sessions]

2. Let me analyze this user's behavior over time...
[Uses query_user_behavior for selected identity]

3. Now let me examine their most recent session in detail...
[Uses generate_session_flow and get_session_actions]

This user's journey shows:
- Initial onboarding completed successfully
- Regular usage pattern: login → dashboard → reports → export
- High engagement with analytics features
- No errors or feedback submitted
- Session duration increasing over time (learning curve)
```

## Authentication & Security

### 1. API Key Management

**Development**: Use `MCP_DEV_TOKEN` for local testing
**Production**: Use `MCP_API_KEYS` for production deployment
**Admin**: Use `MCP_ADMIN_API_KEYS` for enhanced access

### 2. Rate Limiting

- Default: 1,000 requests per hour
- Configurable via `MCP_RATE_LIMIT_PER_HOUR`
- Burst protection: 100 requests per minute
- Rate limit headers included in responses

### 3. Data Access Controls

- **Read-only**: No data modification capabilities
- **Aggregated data**: No access to raw sensitive information
- **Privacy-preserving**: User identities are anonymized where possible
- **Audit logging**: All queries are logged for security monitoring

## Performance & Scaling

### 1. Database Optimization

- Efficient queries with proper indexing
- Connection pooling and management
- Query result caching for repeated requests
- Automatic query timeout protection

### 2. Response Optimization

- JSON response streaming for large datasets
- Pagination for large result sets
- Compressed responses when possible
- Response time monitoring

### 3. Error Handling

- Comprehensive error catching and logging
- Graceful degradation for database issues
- Detailed error messages for debugging
- Automatic retry logic for transient failures

## Testing & Development

### 1. MCP Inspector Testing

The MCP Inspector is a valuable tool for testing the server:

```bash
# Install MCP Inspector
npm install -g @modelcontextprotocol/inspector

# Test the server
npx @modelcontextprotocol/inspector node src/server.js
```

This provides a web interface for testing all MCP tools interactively.

### 2. Sample Data

The system includes comprehensive sample data for testing:

```bash
# Generate sample data
cd database
npm run seed

# Verify data
npx prisma studio
```

### 3. Unit Testing

```bash
# Run all tests
npm test

# Run specific test suites
npm test -- auth
npm test -- validation
npm test -- analytics
```

### 4. Integration Testing

```bash
# Test with real database
npm run test:integration

# Test MCP protocol compliance
npm run test:mcp
```

## Deployment

### 1. Production Environment

```bash
# Production environment variables
DATABASE_URL="postgresql://prod-user:pass@prod-host/telemetry"
MCP_API_KEYS="prod-key-1,prod-key-2,prod-key-3"
MCP_RATE_LIMIT_PER_HOUR=10000
LOG_LEVEL="warn"
NODE_ENV="production"
```

### 2. Process Management

```bash
# Using PM2 for production
pm2 start src/server.js --name "telemetry-mcp"

# With environment file
pm2 start ecosystem.config.js
```

**ecosystem.config.js**:
```javascript
module.exports = {
  apps: [{
    name: 'telemetry-mcp',
    script: 'src/server.js',
    env: {
      NODE_ENV: 'production',
      LOG_LEVEL: 'info'
    },
    env_file: '.env.production'
  }]
};
```

### 3. Health Monitoring

```bash
# Health check endpoint (if running HTTP wrapper)
curl http://localhost:3000/health

# Log monitoring
tail -f logs/mcp-server.log

# Performance monitoring
pm2 monit
```

### 4. Docker Deployment

```dockerfile
FROM node:18-alpine
WORKDIR /app
COPY package*.json ./
RUN npm ci --only=production
COPY src/ ./src/
USER node
CMD ["node", "src/server.js"]
```

## Troubleshooting

### Common Issues

**1. "Authentication required" errors**
- Verify `MCP_DEV_TOKEN` is set correctly
- Check API key format (minimum 32 characters)
- Ensure environment variables are loaded

**2. "Database connection failed"**
- Verify `DATABASE_URL` is correct
- Check database server is running
- Test connection with `psql` or database client

**3. "Rate limit exceeded"**
- Increase `MCP_RATE_LIMIT_PER_HOUR`
- Implement request batching in client
- Check for infinite loops in queries

**4. "JSON parsing errors" in Claude Desktop**
- Check that logs are going to stderr (not stdout)
- Disable verbose logging in production
- Verify JSON response format

### Debug Mode

Enable detailed logging for troubleshooting:

```bash
LOG_LEVEL="debug" node src/server.js
```

### Log Analysis

```bash
# Follow logs in real-time
tail -f logs/mcp-server.log

# Filter for errors
grep "ERROR" logs/mcp-server.log

# Analyze query performance
grep "Query completed" logs/mcp-server.log | sort -k3 -n
```

## API Integration Examples

### 1. Claude Desktop Queries

**Simple Analytics:**
```
"Show me a summary of our app usage this week"
```

**Comparative Analysis:**
```
"Compare user engagement between our web and mobile apps"
```

**Error Investigation:**
```
"What errors are users reporting and how can we prioritize fixes?"
```

**User Behavior:**
```
"Analyze the behavior of our most active users"
```

### 2. Cursor IDE Integration

Add to Cursor's configuration for code-aware analytics queries:

```json
{
  "mcp": {
    "servers": {
      "telemetry": {
        "command": "node",
        "args": ["./mcp-server/src/server.js"]
      }
    }
  }
}
```

### 3. Custom MCP Clients

```javascript
import { Client } from '@modelcontextprotocol/sdk/client/index.js';
import { StdioClientTransport } from '@modelcontextprotocol/sdk/client/stdio.js';

const transport = new StdioClientTransport({
  command: 'node',
  args: ['./mcp-server/src/server.js'],
  env: {
    MCP_DEV_TOKEN: 'your-token',
    DATABASE_URL: 'your-db-url'
  }
});

const client = new Client(
  { name: 'analytics-client', version: '1.0.0' },
  { capabilities: {} }
);

await client.connect(transport);

// Query analytics
const result = await client.request({
  method: 'tools/call',
  params: {
    name: 'query_app_analytics',
    arguments: {
      app_id: 'your-app-id',
      date_range: {
        start_date: '2025-01-01T00:00:00.000Z',
        end_date: '2025-01-07T23:59:59.999Z'
      }
    }
  }
});

console.log(JSON.parse(result.content[0].text));
```

## Security Best Practices

### 1. Token Management

- Use strong, unique tokens for each environment
- Rotate tokens periodically
- Never commit tokens to version control
- Use environment-specific token scopes

### 2. Network Security

- Deploy behind firewall/VPN for production
- Use HTTPS for any HTTP-wrapped deployments
- Implement IP allowlisting if needed
- Monitor for unusual access patterns

### 3. Data Privacy

- Review query results for sensitive information
- Implement data retention policies
- Ensure compliance with privacy regulations
- Log and monitor all data access

## Support

### Documentation
- [API Reference](./API-REFERENCE.md)
- [Integration Guide](./INTEGRATION-GUIDE.md)
- [Security Guide](./SECURITY-GUIDE.md)

### Community
- GitHub Issues: Report bugs and feature requests
- Discussions: Community Q&A and best practices

### Enterprise Support
- Priority technical support
- Custom integration assistance
- Performance optimization consulting
- Security and compliance guidance

---

*The MCP server enables powerful AI-driven analytics conversations. For advanced use cases and custom integrations, contact our technical team at support@itsathneed.com*