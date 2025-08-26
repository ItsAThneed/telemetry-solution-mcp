# Telemetry Solution MCP Server

A production-ready Model Context Protocol (MCP) server that provides secure, read-only access to telemetry analytics data for LLM agents. This server integrates with the existing telemetry database and provides four core analytics tools with comprehensive authentication, rate limiting, and security measures.

## 🚀 Features

- **MCP Protocol Compliance**: Full implementation of Model Context Protocol standards
- **4 Core Analytics Tools**: Comprehensive telemetry data analysis capabilities
- **Enterprise Security**: Bearer token authentication with rate limiting
- **Production Ready**: Comprehensive logging, error handling, and monitoring
- **Database Integration**: Seamless integration with existing Prisma models
- **Comprehensive Testing**: Full unit test coverage with Jest

## 📋 Requirements

- Node.js 18+ 
- PostgreSQL database (same as main telemetry system)
- Environment variables configured (see Configuration section)

## 🛠️ Installation

### 1. Install Dependencies

```bash
cd mcp-server
npm install
```

### 2. Environment Configuration

Copy the example environment file and configure your settings:

```bash
cp .env.example .env
```

Required environment variables:

```env
# Database Configuration (same as main system)
DATABASE_URL="postgresql://username:password@localhost:5432/telemetry_db"

# MCP Authentication - Comma-separated API keys
MCP_API_KEYS="your-api-key-1,your-api-key-2,your-api-key-3"

# Admin API keys (optional - provides enhanced access)
MCP_ADMIN_API_KEYS="admin-api-key-1,admin-api-key-2"

# Rate Limiting
MCP_RATE_LIMIT_PER_HOUR=1000

# Logging
LOG_LEVEL="info"  # error, warn, info, debug
STRUCTURED_LOGS="false"  # true for JSON logs

# Environment
NODE_ENV="development"  # development, production
```

### 3. Database Setup

The MCP server uses the same database as the main telemetry system. Ensure your Prisma schema is up to date:

```bash
# From the database directory
cd ../database
npx prisma generate
```

## 🏃 Running the Server

### Development Mode
```bash
npm run dev
```

### Production Mode
```bash
npm start
```

### Health Check
```bash
npm run health
```

## 🔧 Testing

### Run All Tests
```bash
npm test
```

### Watch Mode
```bash
npm run test:watch
```

### Coverage Report
```bash
npm run test:coverage
```

## 📊 Available MCP Tools

The server provides four core analytics tools:

### 1. `query_app_analytics`
Get comprehensive analytics for a specific app including sessions, actions, errors, and user behavior.

**Parameters:**
- `app_id` (string, required): App UUID
- `date_range` (object, required): Start and end dates in ISO 8601 format
- `metrics` (array, optional): Specific metrics to include (`sessions`, `actions`, `errors`, `users`, `versions`, `performance`)

**Example:**
```json
{
  "app_id": "123e4567-e89b-12d3-a456-426614174000",
  "date_range": {
    "start_date": "2024-01-01T00:00:00.000Z",
    "end_date": "2024-01-31T23:59:59.999Z"
  },
  "metrics": ["sessions", "actions", "errors"]
}
```

### 2. `query_user_behavior`
Analyze user behavior patterns for a specific identity.

**Parameters:**
- `identity_id` (string, required): Identity UUID
- `date_range` (object, required): Start and end dates in ISO 8601 format

### 3. `generate_session_flow`
Generate detailed flow analysis of actions and events within a session.

**Parameters:**
- `session_id` (string, required): Session UUID

### 4. `analyze_error_patterns`
Analyze error patterns for an app including frequency, types, and trends.

**Parameters:**
- `app_id` (string, required): App UUID  
- `date_range` (object, required): Start and end dates in ISO 8601 format

## 🔐 Authentication & Security

### API Key Authentication
The server uses Bearer token authentication. Include your API key in requests:

```
Authorization: Bearer your-api-key-here
```

### Rate Limiting
- **Default Limit**: 1000 requests per hour per API key
- **Configurable**: Set `MCP_RATE_LIMIT_PER_HOUR` environment variable
- **Automatic Cleanup**: Old rate limit data is automatically cleaned up

### Security Features
- **Constant-time API key comparison** to prevent timing attacks
- **Input validation and sanitization** for all parameters
- **SQL injection prevention** through Prisma ORM
- **Comprehensive logging** of all authentication attempts
- **Rate limit enforcement** with automatic key tracking

## 📝 Logging

The server provides structured logging with multiple levels:

- **ERROR**: System errors and failures
- **WARN**: Warnings and security events  
- **INFO**: General information and successful operations
- **DEBUG**: Detailed debugging information

### Log Configuration
- Set `LOG_LEVEL` to control verbosity
- Set `STRUCTURED_LOGS=true` for JSON output (recommended for production)
- Logs include context, timestamps, and metadata

## 🚀 Production Deployment

### 1. Environment Setup
```bash
export NODE_ENV=production
export LOG_LEVEL=info
export STRUCTURED_LOGS=true
```

### 2. Process Management
Use a process manager like PM2 for production:

```bash
npm install -g pm2
pm2 start src/server.js --name "telemetry-mcp-server"
```

### 3. Monitoring
Monitor the following metrics:
- Request rate and response times
- Authentication success/failure rates
- Database connection health
- Memory usage and error rates

### 4. Security Considerations
- Use strong, unique API keys (minimum 32 characters)
- Regularly rotate API keys
- Monitor authentication logs for suspicious activity
- Set appropriate rate limits for your use case
- Use HTTPS in production environments

## 🧪 Testing with MCP Inspector

To test the server with the MCP Inspector tool:

1. **Install MCP Inspector**: Follow the official MCP documentation
2. **Configure Connection**: Point inspector to your server
3. **Test Authentication**: Verify API key authentication works
4. **Test Tools**: Try each of the four analytics tools with valid parameters

## 🔄 Integration with Existing System

The MCP server integrates seamlessly with your existing telemetry system:

- **Same Database**: Uses identical Prisma models and database
- **Same Authentication**: Can use same API keys as main system
- **Compatible Logging**: Follows same logging patterns
- **Shared Configuration**: Environment variables align with main system

## 📈 Performance Optimization

### Database Queries
- All queries use proper indexing through Prisma
- Complex analytics queries are optimized with raw SQL where needed
- Connection pooling is handled by Prisma

### Caching
- Consider implementing Redis caching for frequently accessed data
- Use connection pooling for better database performance
- Monitor query performance and optimize as needed

### Scaling
- Server is stateless and can be horizontally scaled
- Rate limiting data is stored in memory (consider Redis for multi-instance)
- Database connection pooling supports multiple instances

## 🐛 Troubleshooting

### Common Issues

**Database Connection Errors**
- Verify `DATABASE_URL` is correct
- Ensure database is accessible
- Check Prisma schema is up to date

**Authentication Failures**
- Verify API keys are correctly configured
- Check Bearer token format in requests
- Monitor rate limiting status

**Performance Issues**
- Check database query performance
- Monitor memory usage
- Verify appropriate rate limits

### Debug Mode
Enable detailed logging:
```bash
export LOG_LEVEL=debug
npm run dev
```

### Health Checks
```bash
# Basic health check
npm run health

# Detailed system check (if implemented)
curl -H "Authorization: Bearer your-api-key" http://localhost:3000/health
```

## 📚 API Reference

For detailed API documentation, refer to the main system's API documentation which includes MCP-specific endpoints and examples.

## 🤝 Contributing

1. **Code Style**: Follow existing patterns and conventions
2. **Testing**: All new features must include unit tests
3. **Documentation**: Update README and code comments
4. **Security**: Follow security best practices
5. **Performance**: Consider performance implications of changes

## 📄 License

This project is part of the Telemetry Solution system. See the main project license for details.

## 🆘 Support

For support and questions:
1. Check this documentation first
2. Review the main system documentation
3. Check the test files for usage examples
4. Create an issue in the project repository

---

**Version**: 1.0.0  
**Last Updated**: January 2025  
**Compatibility**: MCP SDK ^0.4.0, Node.js 18+