# API Keys Reference - Local Development

## Generated Keys for Local Testing

### API Server Authentication
- **API_KEY**: `dev_7f25692b4364fc4e7c32945ff614242b`
  - Used for: Authenticating requests to the telemetry API
  - Usage: `Authorization: Bearer dev_7f25692b4364fc4e7c32945ff614242b`

### JWT Secret
- **JWT_SECRET**: `5a407949a2b836ebda2937e00f574da4373ee582a90621453c13d27ffd9a4d7a`
  - Used for: Signing JWT tokens for session management

### MCP Server Authentication
- **MCP_API_KEYS**: 
  - `mcp_7852837e9690d08d74f38cf4e9b3ee7b3778db45` (Standard access)
  - `mcp_832a40a850f32cd24eea5dfb2f4600807fc6e5ba` (Standard access)
- **MCP_ADMIN_API_KEYS**: `mcp_6a9d725a617b81e040e335bcbcb5386b4a405e91` (Admin access)
- **MCP_DEV_TOKEN**: `mcp_3c2f0b77967e5c9a49a7992c71855559ef888837` (Development token)

## Usage Examples

### API Server Requests
```bash
curl -H "Authorization: Bearer dev_7f25692b4364fc4e7c32945ff614242b" \
     http://localhost:3001/api/v1/analytics/apps
```

### MCP Server Access (Claude Desktop)
Use any of the MCP_API_KEYS in your claude_desktop_config.json:
```json
{
  "mcpServers": {
    "telemetry": {
      "command": "node",
      "args": ["path/to/mcp-server/src/server.js"],
      "env": {
        "MCP_AUTH_TOKEN": "mcp_7852837e9690d08d74f38cf4e9b3ee7b3778db45"
      }
    }
  }
}
```

## Security Notes
- These keys are for **LOCAL DEVELOPMENT ONLY**
- Generated with crypto.randomBytes() for security
- Never commit these keys to version control
- Regenerate for production environments