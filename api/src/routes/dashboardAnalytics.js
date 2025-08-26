/**
 * Dashboard Analytics Routes
 * 
 * Separate routes for dashboard viewing that use Supabase authentication.
 * These routes provide read-only access to analytics data for the web dashboard.
 * 
 * Routes are mounted at /api/v1/dashboard/analytics/*
 * 
 * These routes proxy to the existing analytics routes to avoid code duplication,
 * but with Supabase authentication instead of API key authentication.
 */

const express = require('express');

const router = express.Router();

// Import the existing analytics router and wrap its handlers
const analyticsRouter = require('./analytics');

/**
 * Helper function to extract route handler from existing analytics router
 * This avoids duplicating the complex analytics logic
 */
const getAnalyticsHandler = (path, method = 'get') => {
  // Find the route in the analytics router stack
  const layer = analyticsRouter.stack.find(layer => {
    return layer.route && 
           layer.route.path === path && 
           layer.route.methods[method];
  });
  
  if (!layer) {
    throw new Error(`Analytics route not found: ${method.toUpperCase()} ${path}`);
  }
  
  // Return the handler function (skip middleware, get the actual handler)
  const handlers = layer.route.stack.map(layer => layer.handle);
  return handlers[handlers.length - 1]; // Get the last handler (actual route handler)
};

/**
 * GET /api/v1/dashboard/analytics/overview
 * 
 * Get overview analytics for dashboard display
 */
router.get('/overview', (req, res, next) => {
  if (process.env.NODE_ENV === 'development') {
    console.log(`📊 Dashboard overview requested by: ${req.user?.email}`);
  }
  
  // Call the original analytics handler
  const handler = getAnalyticsHandler('/overview');
  handler(req, res, next);
});

/**
 * GET /api/v1/dashboard/analytics/apps
 * 
 * Get apps analytics for dashboard display
 */
router.get('/apps', (req, res, next) => {
  if (process.env.NODE_ENV === 'development') {
    console.log(`📊 Dashboard apps analytics requested by: ${req.user?.email}`);
  }
  
  const handler = getAnalyticsHandler('/apps');
  handler(req, res, next);
});

/**
 * GET /api/v1/dashboard/analytics/apps/:appId
 * 
 * Get app-specific analytics
 */
router.get('/apps/:appId', (req, res, next) => {
  if (process.env.NODE_ENV === 'development') {
    console.log(`📊 Dashboard app analytics requested by: ${req.user?.email}, appId: ${req.params.appId}`);
  }
  
  const handler = getAnalyticsHandler('/apps/:appId');
  handler(req, res, next);
});

/**
 * GET /api/v1/dashboard/analytics/apps/:appId/sessions
 * 
 * Get app-specific session analytics
 */
router.get('/apps/:appId/sessions', (req, res, next) => {
  if (process.env.NODE_ENV === 'development') {
    console.log(`📊 Dashboard app sessions requested by: ${req.user?.email}, appId: ${req.params.appId}`);
  }
  
  const handler = getAnalyticsHandler('/apps/:appId/sessions');
  handler(req, res, next);
});

/**
 * GET /api/v1/dashboard/analytics/apps/:appId/actions
 * 
 * Get app-specific action analytics
 */
router.get('/apps/:appId/actions', (req, res, next) => {
  if (process.env.NODE_ENV === 'development') {
    console.log(`📊 Dashboard app actions requested by: ${req.user?.email}, appId: ${req.params.appId}`);
  }
  
  const handler = getAnalyticsHandler('/apps/:appId/actions');
  handler(req, res, next);
});

/**
 * GET /api/v1/dashboard/analytics/identities/:identityId
 * 
 * Get identity-specific analytics
 */
router.get('/identities/:identityId', (req, res, next) => {
  if (process.env.NODE_ENV === 'development') {
    console.log(`📊 Dashboard identity analytics requested by: ${req.user?.email}, identityId: ${req.params.identityId}`);
  }
  
  const handler = getAnalyticsHandler('/identities/:identityId');
  handler(req, res, next);
});

/**
 * GET /api/v1/dashboard/analytics/actions/flow/:sessionId
 * 
 * Get session action flow for dashboard visualization
 */
router.get('/actions/flow/:sessionId', (req, res, next) => {
  if (process.env.NODE_ENV === 'development') {
    console.log(`📊 Dashboard action flow requested by: ${req.user?.email}, sessionId: ${req.params.sessionId}`);
  }
  
  const handler = getAnalyticsHandler('/actions/flow/:sessionId');
  handler(req, res, next);
});

module.exports = router;