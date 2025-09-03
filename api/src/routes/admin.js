/**
 * Administrative Routes
 * 
 * Handles app registration, API key management, and system administration.
 * Requires special admin authentication.
 */

const express = require('express');
const crypto = require('crypto');
const { asyncErrorHandler, createError } = require('../middleware/errorHandler');
const { body, validationResult } = require('express-validator');

const router = express.Router();

// Dynamic import of fresh Prisma client to avoid cache issues
let prisma;

/**
 * Admin Authentication Middleware
 * 
 * Requires special admin API key for administrative operations.
 */
const adminAuth = (req, res, next) => {
  const authHeader = req.headers.authorization;
  
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    return res.status(401).json({
      success: false,
      error: 'Admin authorization required',
      code: 'ADMIN_AUTH_REQUIRED'
    });
  }
  
  const token = authHeader.substring(7);
  
  // Check against admin API key
  if (token !== process.env.ADMIN_API_KEY) {
    if (process.env.NODE_ENV === 'development') {
      console.warn(`🔒 Invalid admin API key attempt from IP: ${req.ip}`);
    }
    return res.status(401).json({
      success: false,
      error: 'Invalid admin credentials',
      code: 'INVALID_ADMIN_CREDENTIALS'
    });
  }
  
  next();
};

/**
 * POST /api/v1/admin/apps/register
 * 
 * Register a new application and generate API key.
 * 
 * Request Body:
 * - app_name (required): Application name
 * - app_description (optional): App description
 * - contact_email (required): Contact email for the app
 * - permissions (optional): Array of permissions ['read', 'write', 'analytics']
 * - rate_limit (optional): Custom rate limit (default: 1000/hour)
 * - ip_whitelist (optional): Array of allowed IP addresses/ranges
 */
router.post('/apps/register', [
  adminAuth,
  body('app_name')
    .isString()
    .isLength({ min: 1, max: 255 })
    .matches(/^[a-zA-Z0-9-_\s]+$/)
    .withMessage('App name must contain only letters, numbers, spaces, hyphens, and underscores'),
  body('contact_email')
    .isEmail()
    .withMessage('Valid contact email required'),
  body('app_description')
    .optional()
    .isString()
    .isLength({ max: 1000 })
    .withMessage('Description must be under 1000 characters'),
  body('permissions')
    .optional()
    .isArray()
    .custom(permissions => {
      const validPermissions = ['read', 'write', 'analytics'];
      return permissions.every(p => validPermissions.includes(p));
    })
    .withMessage('Invalid permissions. Allowed: read, write, analytics'),
  body('rate_limit')
    .optional()
    .isInt({ min: 100, max: 10000 })
    .withMessage('Rate limit must be between 100 and 10000 per hour'),
  body('ip_whitelist')
    .optional()
    .isArray()
    .withMessage('IP whitelist must be an array')
], asyncErrorHandler(async (req, res) => {
  
  const errors = validationResult(req);
  if (!errors.isEmpty()) {
    return res.status(400).json({
      success: false,
      error: 'Validation failed',
      details: errors.array()
    });
  }
  
  const {
    app_name,
    app_description,
    contact_email,
    permissions = ['write'],
    rate_limit = 1000,
    ip_whitelist = []
  } = req.body;
  
  if (process.env.NODE_ENV === 'development') {
    console.log(`📝 Registering new app: ${app_name} (${contact_email})`);
  }
  
  // Ensure fresh Prisma client
  if (!prisma) {
    const { PrismaClient } = require('@prisma/client');
    prisma = new PrismaClient();
  }
  
  // Check if app already exists
  const existingApp = await prisma.app.findFirst({
    where: { appName: app_name }
  });
  
  if (existingApp) {
    return res.status(400).json({
      success: false,
      error: 'Application already registered',
      code: 'APP_ALREADY_EXISTS',
      app_id: existingApp.id
    });
  }
  
  // Generate secure API key
  const apiKey = generateApiKey(app_name);
  
  // Create app record
  const app = await prisma.app.create({
    data: {
      appName: app_name
    }
  });
  
  // Create API key record (you'll need to add this table)
  const apiKeyRecord = await createApiKeyRecord({
    app_id: app.id,
    api_key: apiKey,
    contact_email,
    description: app_description,
    permissions,
    rate_limit,
    ip_whitelist
  });
  
  if (process.env.NODE_ENV === 'development') {
    console.log(`✅ App registered: ${app_name} (ID: ${app.id})`);
  }
  
  res.status(201).json({
    success: true,
    data: {
      app_id: app.id,
      app_name: app.appName,
      api_key: apiKey,
      permissions: permissions,
      rate_limit: rate_limit,
      contact_email: contact_email,
      created_at: app.createdAt,
      setup_instructions: {
        environment_variable: `TELEMETRY_API_KEY="${apiKey}"`,
        base_url: process.env.API_BASE_URL || 'http://localhost:3001/api/v1',
        documentation: 'See API documentation for integration guide'
      }
    }
  });
}));

/**
 * GET /api/v1/admin/apps
 * 
 * List all registered applications.
 */
router.get('/apps', adminAuth, asyncErrorHandler(async (req, res) => {
  // Ensure fresh Prisma client
  if (!prisma) {
    const { PrismaClient } = require('@prisma/client');
    prisma = new PrismaClient();
  }
  
  const apps = await prisma.app.findMany({
    include: {
      _count: {
        select: {
          iauCombinations: true
        }
      }
    },
    orderBy: { createdAt: 'desc' }
  });
  
  // Get API key info (you'd need to implement this)
  const appsWithKeys = await Promise.all(apps.map(async (app) => {
    const keyInfo = await getApiKeyInfo(app.id);
    return {
      id: app.id,
      name: app.appName,
      created: app.createdAt,
      active_identities: app._count.iauCombinations,
      api_key_masked: keyInfo ? maskApiKey(keyInfo.api_key) : null,
      contact_email: keyInfo?.contact_email || null,
      permissions: keyInfo?.permissions || ['write'],
      rate_limit: keyInfo?.rate_limit || 1000,
      last_used: keyInfo?.last_used || null
    };
  }));
  
  res.json({
    success: true,
    data: {
      apps: appsWithKeys,
      total: apps.length
    }
  });
}));

/**
 * GET /api/v1/admin/apps/:app_id/api-key
 * 
 * Retrieve the full API key for an application (admin only).
 */
router.get('/apps/:app_id/api-key', adminAuth, asyncErrorHandler(async (req, res) => {
  const { app_id } = req.params;
  
  // Ensure fresh Prisma client
  if (!prisma) {
    const { PrismaClient } = require('@prisma/client');
    prisma = new PrismaClient();
  }
  
  const app = await prisma.app.findUnique({
    where: { id: app_id }
  });
  
  if (!app) {
    return res.status(404).json({
      success: false,
      error: 'Application not found',
      code: 'APP_NOT_FOUND'
    });
  }
  
  const keyInfo = await getApiKeyInfo(app_id);
  
  if (!keyInfo) {
    return res.status(404).json({
      success: false,
      error: 'API key not found for this application',
      code: 'API_KEY_NOT_FOUND'
    });
  }
  
  if (process.env.NODE_ENV === 'development') {
    console.log(`🔍 Admin retrieved API key for app: ${app.appName}`);
  }
  
  res.json({
    success: true,
    data: {
      app_id: app_id,
      app_name: app.appName,
      api_key: keyInfo.api_key,
      contact_email: keyInfo.contact_email,
      permissions: keyInfo.permissions,
      rate_limit: keyInfo.rate_limit,
      created_at: keyInfo.created_at,
      last_used: keyInfo.last_used
    }
  });
}));

/**
 * POST /api/v1/admin/apps/:app_id/rotate-key
 * 
 * Rotate API key for an application.
 */
router.post('/apps/:app_id/rotate-key', adminAuth, asyncErrorHandler(async (req, res) => {
  const { app_id } = req.params;
  
  const app = await prisma.app.findUnique({
    where: { id: app_id }
  });
  
  if (!app) {
    return res.status(404).json({
      success: false,
      error: 'Application not found',
      code: 'APP_NOT_FOUND'
    });
  }
  
  // Generate new API key
  const newApiKey = generateApiKey(app.appName);
  
  // Update API key record
  await updateApiKey(app_id, newApiKey);
  
  if (process.env.NODE_ENV === 'development') {
    console.log(`🔄 API key rotated for app: ${app.appName}`);
  }
  
  res.json({
    success: true,
    data: {
      app_id: app_id,
      app_name: app.appName,
      new_api_key: newApiKey,
      rotated_at: new Date().toISOString(),
      warning: 'Update all app instances with the new API key'
    }
  });
}));

/**
 * DELETE /api/v1/admin/apps/:app_id/revoke
 * 
 * Revoke access for an application.
 */
router.delete('/apps/:app_id/revoke', adminAuth, asyncErrorHandler(async (req, res) => {
  const { app_id } = req.params;
  
  const app = await prisma.app.findUnique({
    where: { id: app_id }
  });
  
  if (!app) {
    return res.status(404).json({
      success: false,
      error: 'Application not found'
    });
  }
  
  // Revoke API key
  await revokeApiKey(app_id);
  
  if (process.env.NODE_ENV === 'development') {
    console.log(`❌ Access revoked for app: ${app.appName}`);
  }
  
  res.json({
    success: true,
    data: {
      app_id: app_id,
      app_name: app.appName,
      revoked_at: new Date().toISOString(),
      message: 'API key revoked - app can no longer access telemetry endpoints'
    }
  });
}));

/**
 * Generate secure API key
 */
function generateApiKey(appName) {
  const prefix = appName.toLowerCase().replace(/[^a-z0-9]/g, '').substring(0, 8);
  const random = crypto.randomBytes(32).toString('hex');
  return `${prefix}_${random}`;
}

/**
 * Mask API key for display
 */
function maskApiKey(apiKey) {
  if (!apiKey || apiKey.length < 8) return '***';
  return `${apiKey.substring(0, 8)}...${apiKey.substring(apiKey.length - 4)}`;
}

/**
 * API Key management functions
 * Proper database storage using Prisma
 */
async function createApiKeyRecord(keyData) {
  try {
    // Ensure fresh Prisma client
    if (!prisma) {
      const { PrismaClient } = require('@prisma/client');
      prisma = new PrismaClient();
    }
    
    // Use raw SQL since Prisma client isn't recognizing ApiKey model
    const result = await prisma.$executeRaw`
      INSERT INTO api_keys (id, app_id, api_key, contact_email, description, permissions, rate_limit, ip_whitelist, created_at, updated_at)
      VALUES (gen_random_uuid(), ${keyData.app_id}::uuid, ${keyData.api_key}, ${keyData.contact_email}, ${keyData.description}, ${JSON.stringify(keyData.permissions)}::jsonb, ${keyData.rate_limit}, ${JSON.stringify(keyData.ip_whitelist)}::jsonb, NOW(), NOW())
    `;
    
    if (process.env.NODE_ENV === 'development') {
      console.log(`🔑 Created API key record for app ${keyData.app_id}`);
    }
    return { id: 'generated', ...keyData };
  } catch (error) {
    console.error('Failed to create API key record:', error);
    throw error;
  }
}

async function getApiKeyInfo(appId) {
  try {
    // Ensure fresh Prisma client
    if (!prisma) {
      const { PrismaClient } = require('@prisma/client');
      prisma = new PrismaClient();
    }
    
    // Use raw SQL query
    const apiKeyRecord = await prisma.$queryRaw`
      SELECT id, api_key, contact_email, description, permissions, rate_limit, last_used, created_at
      FROM api_keys 
      WHERE app_id = ${appId}::uuid AND is_active = true
      LIMIT 1
    `;
    
    if (!apiKeyRecord || apiKeyRecord.length === 0) {
      return null;
    }

    const record = apiKeyRecord[0];
    return {
      api_key: record.api_key,
      contact_email: record.contact_email,
      description: record.description,
      permissions: record.permissions,
      rate_limit: record.rate_limit,
      last_used: record.last_used,
      created_at: record.created_at
    };
  } catch (error) {
    console.error('Failed to get API key info:', error);
    return null;
  }
}

async function updateApiKey(appId, newKey) {
  try {
    // Ensure fresh Prisma client
    if (!prisma) {
      const { PrismaClient } = require('@prisma/client');
      prisma = new PrismaClient();
    }
    
    await prisma.$executeRaw`
      UPDATE api_keys 
      SET api_key = ${newKey}, updated_at = NOW()
      WHERE app_id = ${appId}::uuid AND is_active = true
    `;
    
    if (process.env.NODE_ENV === 'development') {
      console.log(`🔄 Updated API key for app ${appId}`);
    }
  } catch (error) {
    console.error('Failed to update API key:', error);
    throw error;
  }
}

async function revokeApiKey(appId) {
  try {
    // Ensure fresh Prisma client
    if (!prisma) {
      const { PrismaClient } = require('@prisma/client');
      prisma = new PrismaClient();
    }
    
    await prisma.$executeRaw`
      UPDATE api_keys 
      SET is_active = false, updated_at = NOW()
      WHERE app_id = ${appId}::uuid AND is_active = true
    `;
    
    if (process.env.NODE_ENV === 'development') {
      console.log(`❌ Revoked API key for app ${appId}`);
    }
  } catch (error) {
    console.error('Failed to revoke API key:', error);
    throw error;
  }
}

module.exports = router;