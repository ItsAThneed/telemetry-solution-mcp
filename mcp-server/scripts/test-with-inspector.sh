#!/bin/bash

# MCP Inspector Testing Script for Telemetry Solution MCP Server
# This script sets up and runs the MCP server with MCP Inspector for comprehensive testing

set -e

echo "🚀 Starting MCP Server Testing with Inspector"
echo "=============================================="

# Navigate to MCP server directory
cd "$(dirname "$0")/.."

# Check if required files exist
if [ ! -f ".env.test" ]; then
    echo "❌ Error: .env.test file not found"
    echo "Please create .env.test with proper configuration"
    exit 1
fi

if [ ! -f "src/server.js" ]; then
    echo "❌ Error: MCP server not found at src/server.js"
    exit 1
fi

# Load test environment
export $(cat .env.test | grep -v '^#' | xargs)

# Generate secure proxy auth token for 2025 security
export MCP_PROXY_AUTH_TOKEN=$(openssl rand -hex 32)

echo "🔧 Configuration:"
echo "  - NODE_ENV: $NODE_ENV"
echo "  - LOG_LEVEL: $LOG_LEVEL"
echo "  - Database: ${DATABASE_URL%@*}@***"
echo "  - API Keys: ${#MCP_API_KEYS} characters configured"
echo "  - Rate Limit: $MCP_RATE_LIMIT_PER_HOUR requests/hour"
echo "  - Proxy Token: Generated securely"
echo ""

# Install dependencies if needed
if [ ! -d "node_modules" ]; then
    echo "📦 Installing dependencies..."
    npm install
fi

echo "🧪 Starting MCP Inspector with our server..."
echo ""
echo "Inspector will be available at: http://localhost:6274"
echo "MCP Proxy running on: http://localhost:6277"
echo ""
echo "Available test tools:"
echo "  1. query_app_analytics"
echo "  2. query_user_behavior" 
echo "  3. generate_session_flow"
echo "  4. analyze_error_patterns"
echo ""
echo "Test API Keys:"
echo "  Regular: test-mcp-key-12345678901234567890123456789012"
echo "  Admin: admin-test-key-12345678901234567890123456789012"
echo "  Dev Token: inspector-dev-token-12345678901234567890123456789012"
echo ""
echo "Press Ctrl+C to stop the inspector"
echo ""

# Run MCP Inspector with our test server (uses mock data, no database required)
# Note: Using NODE_ENV=test to load test configuration
exec npx @modelcontextprotocol/inspector node src/test-server.js