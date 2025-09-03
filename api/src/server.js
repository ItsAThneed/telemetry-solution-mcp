/**
 * Telemetry Logger API Server
 * 
 * Main Express.js server for telemetry data ingestion with:
 * - API key authentication
 * - Rate limiting and security headers
 * - Comprehensive input validation
 * - Complex IAU business logic implementation
 * - Consistent error handling
 */

const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const rateLimit = require('express-rate-limit');
const path = require('path');

// Load environment variables from root directory
require('dotenv').config({ path: path.resolve(__dirname, '../../.env') });

const app = express();
const PORT = process.env.API_PORT || 3001;

// Import middleware
const { authMiddleware } = require('./middleware/auth');
const { supabaseAuthMiddleware } = require('./middleware/supabaseAuth');
const { errorHandler } = require('./middleware/errorHandler');
const { requestLogger } = require('./middleware/requestLogger');

// Import routes
const sessionRoutes = require('./routes/sessions');
const actionRoutes = require('./routes/actions');
const errorRoutes = require('./routes/errors');
const analyticsRoutes = require('./routes/analytics');
const dashboardAnalyticsRoutes = require('./routes/dashboardAnalytics');
const adminRoutes = require('./routes/admin');

/**
 * Security Middleware Configuration
 */

// Helmet for security headers
app.use(helmet({
  contentSecurityPolicy: {
    directives: {
      defaultSrc: ["'self'"],
      styleSrc: ["'self'", "'unsafe-inline'"],
      scriptSrc: ["'self'"],
      imgSrc: ["'self'", "data:", "https:"],
    },
  },
}));

// CORS configuration
app.use(cors({
  origin: process.env.CORS_ORIGINS?.split(',') || ['http://localhost:5173', 'http://localhost:3000'],
  methods: ['GET', 'POST', 'PUT', 'DELETE'],
  allowedHeaders: ['Content-Type', 'Authorization', 'x-user-id', 'x-user-role', 'x-user-email'],
  credentials: true
}));

// Rate limiting - 1000 requests per hour per IP
const limiter = rateLimit({
  windowMs: 60 * 60 * 1000, // 1 hour
  max: 1000, // limit each IP to 1000 requests per windowMs
  message: {
    success: false,
    error: 'Too many requests from this IP, please try again later',
    retryAfter: '1 hour'
  },
  standardHeaders: true,
  legacyHeaders: false,
});

app.use('/api/v1', limiter);

/**
 * Body Parsing and Request Processing
 */
app.use(express.json({ 
  limit: '10mb',
  verify: (req, res, buf) => {
    // Store raw body for signature verification if needed
    req.rawBody = buf;
  }
}));
app.use(express.urlencoded({ extended: true, limit: '10mb' }));

/**
 * Request Logging
 */
app.use(requestLogger);

/**
 * Health Check Endpoint (No auth required)
 */
app.get('/health', (req, res) => {
  res.json({
    success: true,
    data: {
      status: 'healthy',
      timestamp: new Date().toISOString(),
      version: process.env.npm_package_version || '1.0.0',
      environment: process.env.NODE_ENV || 'development'
    }
  });
});

/**
 * Dashboard Routes (Supabase authentication for UI)
 */
app.use('/api/v1/dashboard/analytics', supabaseAuthMiddleware, dashboardAnalyticsRoutes);

/**
 * Admin Routes (Admin API key authentication for app management)
 */
app.use('/api/v1/admin', adminRoutes);

/**
 * API Routes (API key authentication for telemetry collection)
 */
app.use('/api/v1', authMiddleware);
app.use('/api/v1/sessions', sessionRoutes);
app.use('/api/v1/actions', actionRoutes);
app.use('/api/v1/errors', errorRoutes);
app.use('/api/v1/analytics', analyticsRoutes);

/**
 * 404 Handler for undefined routes
 */
app.use('*', (req, res) => {
  res.status(404).json({
    success: false,
    error: 'Endpoint not found',
    path: req.originalUrl,
    method: req.method
  });
});

/**
 * Global Error Handler
 */
app.use(errorHandler);

/**
 * Server Startup
 */
const server = app.listen(PORT, () => {
  console.log(`🚀 Telemetry Logger API server running on port ${PORT}`);
  console.log(`📊 Environment: ${process.env.NODE_ENV || 'development'}`);
  console.log(`🔐 Authentication: ${process.env.API_KEY ? 'Enabled' : 'Disabled (WARNING!)'}`);
  console.log(`🗄️  Database: ${process.env.DATABASE_URL ? 'Connected' : 'Not configured'}`);
});

/**
 * Graceful shutdown handling
 */
process.on('SIGTERM', () => {
  console.log('📴 SIGTERM received, shutting down gracefully');
  server.close(() => {
    console.log('✅ Process terminated');
    process.exit(0);
  });
});

process.on('SIGINT', () => {
  console.log('📴 SIGINT received, shutting down gracefully');
  server.close(() => {
    console.log('✅ Process terminated');
    process.exit(0);
  });
});

module.exports = app;