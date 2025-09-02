# Claude Desktop Integration Guide

This guide walks you through setting up the Telemetry Solution MCP Server with Claude Desktop for AI-powered telemetry analytics.

## 🚀 Quick Setup

### Prerequisites
- Claude Desktop app installed
- Node.js 18+
- PostgreSQL database running (Docker Compose from `/database`)
- All telemetry services running (API + Web App)

### 1. Locate Claude Desktop Configuration

**macOS**:
```
~/Library/Application Support/Claude/claude_desktop_config.json
```

**Windows**:
```
%APPDATA%/Claude/claude_desktop_config.json
```

### 2. Add MCP Server Configuration

Edit your Claude Desktop config file and add this MCP server configuration:

```json
{
  "mcpServers": {
    "telemetry-analytics": {
      "command": "node",
      "args": [
        "/Users/jonathangrover/Documents/ItsAThneed/telemetry-solution-mcp/mcp-server/src/server.js"
      ],
      "env": {
        "NODE_ENV": "production",
        "DATABASE_URL": "postgresql://telemetry_user:telemetry_password@localhost:5432/telemetry_dev",
        "MCP_API_KEYS": "mcp_7852837e9690d08d74f38cf4e9b3ee7b3778db45,mcp_832a40a850f32cd24eea5dfb2f4600807fc6e5ba",
        "MCP_ADMIN_API_KEYS": "mcp_6a9d725a617b81e040e335bcbcb5386b4a405e91",
        "MCP_DEV_TOKEN": "mcp_3c2f0b77967e5c9a49a7992c71855559ef888837",
        "MCP_RATE_LIMIT_PER_HOUR": "1000",
        "LOG_LEVEL": "error",
        "STRUCTURED_LOGS": "false",
        "API_KEY": "dev_7f25692b4364fc4e7c32945ff614242b",
        "API_BASE_URL": "http://localhost:3001/api/v1"
      }
    }
  }
}
```

**⚠️ Important**: Update the path in `args` to match your actual project location.

### 3. Restart Claude Desktop

Close and restart Claude Desktop completely for the configuration to take effect.

### 4. Verify Integration

In Claude Desktop, you should now see the MCP server available. Try asking:

> "What telemetry analytics tools are available?"

Claude should respond with information about the 4 available tools.

## 🛠️ Available Analytics Tools

Once integrated, you can ask Claude to analyze your telemetry data using these tools:

### 1. App Analytics (`query_app_analytics`)
```
"Analyze the analytics for app ID [your-app-id] from the last 30 days"
```

### 2. User Behavior (`query_user_behavior`) 
```
"Show me the behavior patterns for user identity [identity-id] this month"
```

### 3. Session Flow (`generate_session_flow`)
```
"Generate a detailed flow analysis for session [session-id]"
```

### 4. Error Patterns (`analyze_error_patterns`)
```
"What are the error patterns for app [app-id] over the last week?"
```

## 📋 Sample Queries to Test

### Getting App IDs
First, you'll need actual app IDs from your database:

```
"Can you help me find the available apps in the telemetry system?"
```

### Basic Analytics
```
"Show me comprehensive analytics for my top app from the last 7 days"
```

### User Journey Analysis
```
"Analyze user behavior patterns and identify the most active users"
```

### Error Analysis
```
"What are the most common errors occurring in my applications?"
```

## 🔍 Troubleshooting

### JSON Parsing Errors ("Expected ',' or ']'...")
This indicates stdout interference from logs. **Fixed in latest version**, but if you still see issues:

1. **Update your config** to use `LOG_LEVEL`: `"error"` and `NODE_ENV`: `"production"`
2. **Restart Claude Desktop** completely after config changes
3. **Check the logs** aren't mixing with MCP protocol messages

### MCP Server Not Available
1. Check Claude Desktop config file syntax (valid JSON)
2. Verify the path to `server.js` is correct
3. Ensure all environment variables are set
4. Check Claude Desktop logs

### Database Connection Issues
1. Ensure PostgreSQL is running:
   ```bash
   cd /path/to/telemetry-solution-mcp/database
   docker-compose up -d
   ```

2. Test database connection:
   ```bash
   cd mcp-server
   npm test
   ```

### Authentication Errors
**Important**: The MCP server connects directly to your database, not through API calls. If you see authentication errors:

1. **Verify database connection**: Ensure `DATABASE_URL` is correct and PostgreSQL is running
2. **Check MCP authentication**: Verify MCP API keys are configured in Claude Desktop config
3. **Database permissions**: Ensure the database user has proper read permissions
4. **API server running**: While MCP doesn't use the API directly, ensure the main telemetry API server is running on port 3001 for context

### No Data Returned
1. Ensure your database has sample data
2. Check that the telemetry API server is running and has populated data
3. Verify date ranges in queries are reasonable

## 🐛 Debug Mode

For detailed logging, modify your Claude Desktop config:

```json
{
  "mcpServers": {
    "telemetry-analytics": {
      "command": "node",
      "args": [
        "/path/to/your/mcp-server/src/server.js"
      ],
      "env": {
        "LOG_LEVEL": "debug",
        "STRUCTURED_LOGS": "true",
        // ... other env vars
      }
    }
  }
}
```

## 📊 Example Analytics Session

Here's what a typical analytics session might look like:

**You**: "What telemetry tools do you have access to?"

**Claude**: "I have access to 4 telemetry analytics tools:
1. query_app_analytics - Comprehensive app analytics
2. query_user_behavior - User behavior patterns  
3. generate_session_flow - Session flow analysis
4. analyze_error_patterns - Error pattern analysis"

**You**: "Show me analytics for my most active app from the last week"

**Claude**: [Uses tools to query data and provides detailed analytics insights]

## 🔐 Security Notes

- The MCP server runs locally and connects directly to your database
- API keys are only used for local authentication
- No data is sent to external services
- All analytics queries are read-only

## 💡 Advanced Usage Tips

1. **Combine Multiple Tools**: Ask Claude to use multiple tools together for comprehensive analysis
2. **Time-based Analysis**: Specify different date ranges for trend analysis
3. **Comparative Analysis**: Ask Claude to compare metrics across different time periods
4. **Error Correlation**: Request analysis of errors in relation to user behavior patterns

## 🎯 Next Steps

Once you have the integration working:

1. Explore different types of analytics queries
2. Ask Claude to identify trends and patterns in your data
3. Use Claude's insights to inform product decisions
4. Set up regular analytics reviews with Claude's help

Happy analyzing! 🚀