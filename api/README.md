# Telemetry Logger API

The Telemetry Logger API is an Express.js server that handles telemetry data ingestion with comprehensive security, validation, and the complex IAU (Identity-App-User) business logic.

## Features

### 🔐 Security & Authentication
- **API Key Authentication**: Bearer token validation for all endpoints
- **Rate Limiting**: 1000 requests/hour per IP address
- **Input Validation**: Comprehensive validation and sanitization
- **SQL Injection Prevention**: Parameterized queries via Prisma ORM
- **Security Headers**: Helmet.js for security headers
- **CORS Protection**: Configurable origins

### 🏗️ IAU Business Logic
- **Complex User Association**: Handles Identity × App × User scenarios
- **Version Tracking**: Latest version storage per IAU combination
- **User Scenarios**: Optional users, user updates, multiple users per device
- **Transaction Safety**: Database transactions for data integrity

### 📊 Telemetry Endpoints
- **Session Management**: Start/end session tracking
- **Action Logging**: Flexible action storage with categories and data
- **Error Reporting**: Application errors and user feedback
- **Analytics**: Data retrieval for dashboard visualization

### 🧪 Testing & Quality
- **Unit Tests**: Comprehensive test coverage with Jest
- **Integration Tests**: End-to-end API testing
- **Test Database**: Isolated testing environment
- **Security Testing**: Authentication and validation testing

## API Endpoints

### Authentication
All endpoints require `Authorization: Bearer <api-key>` header.

### Session Management
- `POST /api/v1/sessions/start` - Start new session
- `POST /api/v1/sessions/end` - End active session
- `GET /api/v1/sessions/:id` - Get session details
- `GET /api/v1/sessions` - List sessions with filtering

### Action Logging
- `POST /api/v1/actions` - Log single action
- `POST /api/v1/actions/batch` - Log multiple actions
- `GET /api/v1/actions/:id` - Get action details
- `GET /api/v1/actions` - List actions with filtering
- `GET /api/v1/actions/categories` - Get action categories

### Error Logging
- `POST /api/v1/errors/application` - Log application error
- `POST /api/v1/errors/user-feedback` - Log user feedback
- `GET /api/v1/errors/application` - List application errors
- `GET /api/v1/errors/user-feedback` - List user feedback

### Analytics
- `GET /api/v1/analytics/overview` - Dashboard overview
- `GET /api/v1/analytics/apps` - App statistics
- `GET /api/v1/analytics/apps/:id/sessions` - App session data
- `GET /api/v1/analytics/apps/:id/actions` - App action analytics
- `GET /api/v1/analytics/identities/:id` - Identity analytics
- `GET /api/v1/analytics/actions/flow/:session_id` - Action flow

### Health Check
- `GET /health` - Server health status (no auth required)

## Environment Variables

Required environment variables (see `.env.example`):

```env
# Server Configuration
API_PORT=3001
NODE_ENV=development

# Database
DATABASE_URL="postgresql://user:password@localhost:5432/telemetry_dev"

# Authentication
API_KEY="your-api-key-here"
JWT_SECRET="your-jwt-secret"

# CORS (comma-separated origins)
CORS_ORIGINS="http://localhost:5173,http://localhost:3000"
```

## Development Setup

### Prerequisites
- Node.js 18+
- PostgreSQL database running
- Prisma client generated

### Installation
```bash
# Install dependencies
npm install

# Generate Prisma client
npm run db:generate

# Run database migrations
npm run db:migrate

# Start development server
npm run dev
```

### Testing
```bash
# Run all tests
npm test

# Run tests in watch mode
npm run test:watch

# Generate coverage report
npm run test:coverage

# Run tests for CI
npm run test:ci
```

### Database Management
```bash
# Generate Prisma client
npm run db:generate

# Run migrations
npm run db:migrate

# Open Prisma Studio
npm run db:studio
```

## IAU Business Logic

The API implements complex Identity × App × User business logic:

### Core Concepts
- **Identity**: Hardware-based device signature
- **App**: Application name (creates unique app records)
- **User**: Optional user identifier from the application
- **IAU Combination**: Unique Identity + App + User combination

### Business Rules

1. **Version Tracking**: Only latest version stored per IAU combination

2. **User Association Scenarios**:
   - Identity + App (no user) → Create new IAU
   - Identity + App + User → Update existing or create new IAU
   - Multiple users on same Identity + App → Multiple IAU records

3. **Update Logic**:
   - Existing Identity + App without user + new user → UPDATE record
   - Existing Identity + App + User → UPDATE version
   - Existing Identity + App + different user → CREATE new IAU

### Example Scenarios

**Scenario 1**: First time app usage
```json
POST /api/v1/sessions/start
{
  "identity": "device-signature-123",
  "app_name": "MyApp",
  "app_version": "1.0.0",
  "user_id": null
}
```
→ Creates new Identity, App, and IAU combination

**Scenario 2**: User logs in later
```json
POST /api/v1/sessions/start
{
  "identity": "device-signature-123",
  "app_name": "MyApp", 
  "app_version": "1.1.0",
  "user_id": "john_doe"
}
```
→ Updates existing IAU with user and new version

**Scenario 3**: Different user on same device
```json
POST /api/v1/sessions/start
{
  "identity": "device-signature-123",
  "app_name": "MyApp",
  "app_version": "1.1.0", 
  "user_id": "jane_doe"
}
```
→ Creates new IAU combination for different user

## Request/Response Format

### Standard Response Format
```json
{
  "success": boolean,
  "data": object | array | null,
  "error": string | null,
  "code": string | null,
  "timestamp": ISO8601,
  "requestId": string
}
```

### Error Response Format
```json
{
  "success": false,
  "error": "Human-readable error message",
  "code": "ERROR_CODE",
  "details": object | null,
  "timestamp": ISO8601,
  "requestId": string
}
```

## Security Features

### Input Validation
- **Hardware Signature**: 10-500 characters, escaped
- **App Name**: 1-255 characters, escaped  
- **User Feedback**: Aggressive sanitization, length limits
- **Error Descriptions**: SQL injection pattern removal
- **Data Values**: Type validation (text, integer, boolean)

### Rate Limiting
- 1000 requests per hour per IP address
- Configurable limits via environment variables
- Headers include remaining quota

### Authentication
- Bearer token API key authentication
- Constant-time comparison prevents timing attacks
- API key hashing for security logging
- Multiple API key support

### Database Security
- Parameterized queries only (Prisma ORM)
- Foreign key constraints for data integrity
- UUID primary keys prevent enumeration
- Transaction isolation for complex operations

## Performance Considerations

### Database Optimization
- Proper indexing on frequently queried fields
- Transaction batching for complex operations
- Connection pooling via Prisma

### API Optimization
- Pagination support for large result sets
- Efficient query patterns for analytics
- Batch endpoints for bulk operations
- Caching headers for static responses

### Monitoring
- Request/response logging with timing
- Performance monitoring for slow requests
- Error rate tracking and alerting
- Database query performance monitoring

## Production Deployment

### Environment Setup
1. Set strong API keys and JWT secrets
2. Configure proper CORS origins
3. Use production database URL
4. Enable HTTPS termination
5. Set NODE_ENV=production

### Health Monitoring
- `/health` endpoint for load balancer checks
- Structured logging for monitoring tools  
- Error tracking with request context
- Performance metrics collection

### Security Checklist
- [ ] Strong API keys configured
- [ ] HTTPS everywhere
- [ ] Rate limiting enabled
- [ ] Input validation active
- [ ] Security headers configured
- [ ] Database permissions minimal
- [ ] Secrets not in version control

## Contributing

### Code Standards
- Comprehensive JSDoc comments
- Unit tests for all new features
- Integration tests for API endpoints
- Input validation for all endpoints
- Consistent error handling

### Testing Requirements
- Minimum 80% code coverage
- All endpoints tested
- Authentication scenarios covered
- IAU business logic tested
- Error conditions tested

### Development Workflow
1. Create feature branch
2. Write tests first (TDD)
3. Implement feature
4. Ensure tests pass
5. Update documentation
6. Submit pull request