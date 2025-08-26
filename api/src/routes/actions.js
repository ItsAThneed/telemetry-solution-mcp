/**
 * Action Logging Routes
 * 
 * Handles flexible action logging with category/subcategory structure
 * and flexible data storage as specified in REQUIREMENTS.md.
 * 
 * Supports:
 * - Mandatory category (short name)
 * - Optional subcategory (longer differentiation)
 * - Flexible data fields (text, integer, boolean)
 * - Server-side timestamping
 */

const express = require('express');
const { PrismaClient } = require('@prisma/client');
const { asyncErrorHandler } = require('../middleware/errorHandler');
const { iauService } = require('../services/iauService');
const sessionService = require('../services/sessionService');
const { 
  validateActionLogging,
  validateTelemetryData 
} = require('../utils/validation');

const router = express.Router();

// Use existing Prisma instance or create new one
const prisma = global.prisma || new PrismaClient({
  log: process.env.NODE_ENV === 'development' ? ['query', 'info', 'warn', 'error'] : ['warn', 'error'],
});

if (process.env.NODE_ENV !== 'production') {
  global.prisma = prisma;
}

/**
 * POST /api/v1/actions
 * 
 * Logs a new action with flexible data storage.
 * 
 * Request Body:
 * - iau_id (required): IAU combination UUID
 * - session_id (required): Session UUID
 * - category (required): Action category (e.g., "Button Press", "Error", "Search")
 * - subcategory (optional): Additional differentiation
 * - data_type (optional): "text", "integer", "boolean"
 * - data_value (optional): Flexible data storage
 * - data_description (optional): Description of what the data represents
 * 
 * Response:
 * - action_id: UUID of created action
 * - timestamp: Server-side timestamp
 */
router.post('/', validateActionLogging, asyncErrorHandler(async (req, res) => {
  const {
    iau_id,
    session_id,
    session_token,
    identity,
    category,
    subcategory,
    data_type,
    data_value,
    data_description
  } = validateTelemetryData(req.body);
  
  console.log(`📝 Logging action: ${category}${subcategory ? `/${subcategory}` : ''} for session ${session_id}`);
  
  // Step 1: Validate IAU combination exists
  await iauService.validateIAUExists(iau_id);
  
  // Step 2: Validate session with security token and extend if valid (heartbeat system)
  const sessionValidation = await sessionService.validateAndExtendSession(session_id, iau_id, session_token, identity);
  
  if (!sessionValidation.valid) {
    const error = sessionValidation.error;
    
    // Handle expired session with automatic replacement
    if (error.code === 'SESSION_EXPIRED') {
      // Try to get IAU info for creating new session
      try {
        const iauCombination = await prisma.iauCombination.findUnique({
          where: { id: iau_id },
          include: { app: true }
        });
        
        if (iauCombination) {
          // Create new session automatically with security token
          const replacement = await sessionService.handleExpiredSessionWithReplacement(
            session_id,
            iau_id,
            identity,
            null // We don't have app version in action logging
          );
          
          return res.status(400).json({
            success: false,
            error: 'Session expired - new session created automatically',
            code: 'SESSION_EXPIRED_NEW_CREATED',
            old_session_id: replacement.old_session_id,
            new_session_id: replacement.new_session.id,
            new_session_token: replacement.new_session.session_token,
            new_session_expires: replacement.new_session.sessionEnd,
            message: 'Use the new session ID and token for subsequent requests',
            suggested_action: 'Retry this request with the new session ID and token'
          });
        }
      } catch (replacementError) {
        console.error('Failed to create replacement session:', replacementError);
        // Fall through to return original error
      }
    }
    
    // Return the validation error (not found, mismatch, or expired without replacement)
    const statusCode = error.code === 'SESSION_NOT_FOUND' ? 404 : 400;
    return res.status(statusCode).json({
      success: false,
      error: error.message,
      code: error.code,
      ...error
    });
  }
  
  // Session is valid and has been extended via heartbeat
  const session = sessionValidation.session;
  
  // Step 3: Process and validate data value based on data type
  let processedDataValue = data_value;
  
  if (data_value !== null && data_value !== undefined && data_type) {
    switch (data_type) {
      case 'integer':
        processedDataValue = String(parseInt(data_value, 10));
        break;
      case 'boolean':
        processedDataValue = String(Boolean(data_value));
        break;
      case 'text':
      default:
        processedDataValue = String(data_value);
        break;
    }
  }
  
  // Step 4: Create action record
  const action = await prisma.action.create({
    data: {
      iauId: iau_id,
      sessionId: session_id,
      category: category,
      subcategory: subcategory || null,
      dataType: data_type || null,
      dataValue: processedDataValue || null,
      dataDescription: data_description || null
      // timestamp is automatically set by Prisma default
    }
  });
  
  console.log(`✅ Action logged: ${action.id} (${category})`);
  
  // Step 5: Return action information
  res.status(201).json({
    success: true,
    data: {
      action_id: action.id,
      category: action.category,
      subcategory: action.subcategory,
      data_type: action.dataType,
      data_value: action.dataValue,
      data_description: action.dataDescription,
      timestamp: action.timestamp,
      session_id: action.sessionId,
      iau_id: action.iauId
    }
  });
}));

/**
 * GET /api/v1/actions/:action_id
 * 
 * Gets details of a specific action.
 */
router.get('/:action_id', asyncErrorHandler(async (req, res) => {
  const { action_id } = req.params;
  
  const action = await prisma.action.findUnique({
    where: { id: action_id },
    include: {
      session: {
        select: {
          id: true,
          sessionStart: true,
          sessionEnd: true,
          appVersion: true
        }
      },
      iauCombination: {
        include: {
          identity: {
            select: { id: true }
          },
          app: {
            select: { id: true, appName: true }
          },
          user: {
            select: { id: true, externalId: true }
          }
        }
      }
    }
  });
  
  if (!action) {
    return res.status(404).json({
      success: false,
      error: 'Action not found',
      code: 'ACTION_NOT_FOUND'
    });
  }
  
  res.json({
    success: true,
    data: {
      action: {
        id: action.id,
        category: action.category,
        subcategory: action.subcategory,
        data_type: action.dataType,
        data_value: action.dataValue,
        data_description: action.dataDescription,
        timestamp: action.timestamp
      },
      session: {
        id: action.session.id,
        started: action.session.sessionStart,
        ended: action.session.sessionEnd,
        app_version: action.session.appVersion
      },
      context: {
        app_name: action.iauCombination.app.appName,
        user_id: action.iauCombination.user?.externalId || null,
        identity_id: action.iauCombination.identity.id
      }
    }
  });
}));

/**
 * GET /api/v1/actions
 * 
 * Lists actions with optional filtering for analytics.
 * Supports filtering by:
 * - session_id: Actions for specific session
 * - iau_id: Actions for specific IAU combination
 * - category: Actions of specific category
 * - date range: Actions within time period
 */
router.get('/', asyncErrorHandler(async (req, res) => {
  const {
    session_id,
    iau_id,
    category,
    subcategory,
    data_type,
    date_from,
    date_to,
    limit = 100,
    offset = 0
  } = req.query;
  
  // Build where clause
  const where = {};
  
  if (session_id) where.sessionId = session_id;
  if (iau_id) where.iauId = iau_id;
  if (category) where.category = category;
  if (subcategory) where.subcategory = subcategory;
  if (data_type) where.dataType = data_type;
  
  // Date filtering
  if (date_from || date_to) {
    where.timestamp = {};
    if (date_from) where.timestamp.gte = new Date(date_from);
    if (date_to) where.timestamp.lte = new Date(date_to);
  }
  
  const actions = await prisma.action.findMany({
    where,
    include: {
      session: {
        select: {
          id: true,
          sessionStart: true,
          appVersion: true
        }
      },
      iauCombination: {
        select: {
          id: true,
          app: {
            select: { appName: true }
          },
          user: {
            select: { externalId: true }
          }
        }
      }
    },
    orderBy: { timestamp: 'desc' },
    take: parseInt(limit),
    skip: parseInt(offset)
  });
  
  const totalCount = await prisma.action.count({ where });
  
  res.json({
    success: true,
    data: {
      actions: actions.map(action => ({
        id: action.id,
        category: action.category,
        subcategory: action.subcategory,
        data_type: action.dataType,
        data_value: action.dataValue,
        data_description: action.dataDescription,
        timestamp: action.timestamp,
        session_id: action.sessionId,
        app_name: action.iauCombination.app.appName,
        user_id: action.iauCombination.user?.externalId || null
      })),
      pagination: {
        total: totalCount,
        limit: parseInt(limit),
        offset: parseInt(offset),
        has_more: (parseInt(offset) + parseInt(limit)) < totalCount
      }
    }
  });
}));

/**
 * GET /api/v1/actions/categories
 * 
 * Gets list of action categories for analytics and filtering.
 */
router.get('/categories', asyncErrorHandler(async (req, res) => {
  const { app_id, date_from, date_to } = req.query;
  
  // Build where clause for filtering
  const where = {};
  if (app_id) {
    where.iauCombination = { appId: app_id };
  }
  if (date_from || date_to) {
    where.timestamp = {};
    if (date_from) where.timestamp.gte = new Date(date_from);
    if (date_to) where.timestamp.lte = new Date(date_to);
  }
  
  // Get category statistics
  const categories = await prisma.action.groupBy({
    by: ['category', 'subcategory'],
    where,
    _count: {
      id: true
    },
    orderBy: {
      _count: {
        id: 'desc'
      }
    }
  });
  
  // Get data type statistics
  const dataTypes = await prisma.action.groupBy({
    by: ['dataType'],
    where,
    _count: {
      id: true
    },
    orderBy: {
      _count: {
        id: 'desc'
      }
    }
  });
  
  res.json({
    success: true,
    data: {
      categories: categories.map(cat => ({
        category: cat.category,
        subcategory: cat.subcategory,
        count: cat._count.id
      })),
      data_types: dataTypes.map(type => ({
        data_type: type.dataType,
        count: type._count.id
      })),
      total_actions: categories.reduce((sum, cat) => sum + cat._count.id, 0)
    }
  });
}));

/**
 * POST /api/v1/actions/batch
 * 
 * Logs multiple actions in a single request for performance.
 * Useful for offline sync or bulk action logging.
 */
router.post('/batch', asyncErrorHandler(async (req, res) => {
  const { actions } = req.body;
  
  if (!Array.isArray(actions) || actions.length === 0) {
    return res.status(400).json({
      success: false,
      error: 'Actions array is required and must not be empty',
      code: 'INVALID_BATCH_REQUEST'
    });
  }
  
  if (actions.length > 100) {
    return res.status(400).json({
      success: false,
      error: 'Maximum 100 actions allowed per batch request',
      code: 'BATCH_SIZE_EXCEEDED'
    });
  }
  
  console.log(`📦 Processing batch action logging: ${actions.length} actions`);
  
  const results = [];
  const errors = [];
  
  // Process actions in transaction
  await prisma.$transaction(async (tx) => {
    for (let i = 0; i < actions.length; i++) {
      try {
        const actionData = validateTelemetryData(actions[i]);
        
        // Validate required fields
        if (!actionData.iau_id || !actionData.session_id || !actionData.category) {
          errors.push({
            index: i,
            error: 'Missing required fields: iau_id, session_id, category',
            action: actionData
          });
          continue;
        }
        
        // Process data value
        let processedDataValue = actionData.data_value;
        if (actionData.data_value !== null && actionData.data_value !== undefined && actionData.data_type) {
          switch (actionData.data_type) {
            case 'integer':
              processedDataValue = String(parseInt(actionData.data_value, 10));
              break;
            case 'boolean':
              processedDataValue = String(Boolean(actionData.data_value));
              break;
            case 'text':
            default:
              processedDataValue = String(actionData.data_value);
              break;
          }
        }
        
        const action = await tx.action.create({
          data: {
            iauId: actionData.iau_id,
            sessionId: actionData.session_id,
            category: actionData.category,
            subcategory: actionData.subcategory || null,
            dataType: actionData.data_type || null,
            dataValue: processedDataValue || null,
            dataDescription: actionData.data_description || null
          }
        });
        
        results.push({
          index: i,
          action_id: action.id,
          timestamp: action.timestamp
        });
        
      } catch (error) {
        errors.push({
          index: i,
          error: error.message,
          action: actions[i]
        });
      }
    }
  });
  
  console.log(`✅ Batch action logging complete: ${results.length} success, ${errors.length} errors`);
  
  res.status(errors.length > 0 ? 207 : 201).json({
    success: errors.length === 0,
    data: {
      processed: results.length,
      failed: errors.length,
      total: actions.length,
      results,
      errors
    }
  });
}));

module.exports = router;