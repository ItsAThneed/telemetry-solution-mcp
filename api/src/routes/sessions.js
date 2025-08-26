/**
 * Session Management Routes
 * 
 * Handles session start/end endpoints for telemetry tracking.
 * Implements the IAU business logic for session creation and tracking.
 */

const express = require('express');
const { PrismaClient } = require('@prisma/client');
const { asyncErrorHandler } = require('../middleware/errorHandler');
const { iauService } = require('../services/iauService');
const sessionService = require('../services/sessionService');
const { 
  validateSessionStart, 
  validateSessionEnd,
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
 * POST /api/v1/sessions/start
 * 
 * Starts a new telemetry session for an Identity-App-User combination.
 * Implements complex IAU business logic for user association scenarios.
 * 
 * Request Body:
 * - identity (required): Hardware signature string
 * - app_name (required): Application name
 * - app_version (optional): Application version
 * - user_id (optional): User identifier from app
 * 
 * Response:
 * - session_id: UUID of created session
 * - iau_id: UUID of IAU combination
 * - created: Timestamp of session creation
 */
router.post('/start', validateSessionStart, asyncErrorHandler(async (req, res) => {
  const { identity, app_name, app_version, user_id } = validateTelemetryData(req.body);
  
  console.log(`🚀 Starting session for: ${app_name} on ${identity.substring(0, 10)}...`);
  
  // Step 1: Process IAU combination using business logic service
  const iauResult = await iauService.findOrCreateIAU(
    identity,
    app_name,
    app_version,
    user_id
  );
  
  // Step 2: Create new session with 1-hour timeout and security tokens
  const session = await sessionService.createSession(
    iauResult.iauCombination.id,
    identity,
    app_version
  );
  
  console.log(`✅ Session started: ${session.id} for IAU: ${iauResult.iauCombination.id}`);
  
  // Step 3: Return session information with security token
  res.status(201).json({
    success: true,
    data: {
      session_id: session.id,
      session_token: session.session_token, // Security token for subsequent requests
      iau_id: iauResult.iauCombination.id,
      created: session.sessionStart,
      expires: session.sessionEnd,
      app_version: session.appVersion,
      identity_id: iauResult.identity.id,
      app_id: iauResult.app.id,
      user_id: iauResult.user?.id || null
    }
  });
}));

/**
 * POST /api/v1/sessions/end
 * 
 * Ends an active telemetry session by recording the end timestamp.
 * 
 * Request Body:
 * - session_id (required): UUID of session to end
 * 
 * Response:
 * - session_id: UUID of ended session
 * - ended: Timestamp when session ended
 * - duration: Session duration in milliseconds
 */
router.post('/end', validateSessionEnd, asyncErrorHandler(async (req, res) => {
  const { session_id } = req.params.session_id ? req.params : req.body;
  
  console.log(`🛑 Ending session: ${session_id}`);
  
  try {
    const result = await sessionService.closeSessionExplicitly(session_id);
    
    res.json({
      success: true,
      data: {
        session_id: result.session.id,
        started: result.session.sessionStart,
        ended: result.session.sessionEnd,
        duration_ms: result.duration_ms,
        duration_seconds: Math.round(result.duration_ms / 1000),
        app_version: result.session.appVersion,
        end_reason: result.session.endReason
      }
    });
  } catch (error) {
    if (error.message === 'Session not found') {
      return res.status(404).json({
        success: false,
        error: 'Session not found',
        code: 'SESSION_NOT_FOUND',
        session_id
      });
    }
    throw error; // Re-throw other errors
  }
}));

/**
 * GET /api/v1/sessions/:session_id
 * 
 * Gets session details including related IAU information.
 * Useful for debugging and analytics.
 */
router.get('/:session_id', asyncErrorHandler(async (req, res) => {
  const { session_id } = req.params;
  
  const session = await prisma.session.findUnique({
    where: { id: session_id },
    include: {
      iauCombination: {
        include: {
          identity: true,
          app: true,
          user: true
        }
      },
      _count: {
        select: {
          actions: true,
          applicationErrors: true,
          userFeedback: true
        }
      }
    }
  });
  
  if (!session) {
    return res.status(404).json({
      success: false,
      error: 'Session not found',
      code: 'SESSION_NOT_FOUND'
    });
  }
  
  // Calculate duration and determine if session is active
  const now = new Date();
  const isActive = sessionService.isSessionValid(session);
  let duration = null;
  
  if (session.endReason) {
    // Session was explicitly ended, use actual duration
    duration = session.sessionEnd.getTime() - session.sessionStart.getTime();
  } else if (!isActive) {
    // Session expired, calculate duration from start to expiry
    duration = session.sessionEnd.getTime() - session.sessionStart.getTime();
  }
  // If session is still active, duration is null (ongoing)
  
  res.json({
    success: true,
    data: {
      session: {
        id: session.id,
        started: session.sessionStart,
        ended: session.sessionEnd,
        duration_ms: duration,
        app_version: session.appVersion,
        last_activity: session.lastActivity,
        end_reason: session.endReason,
        is_active: isActive
      },
      iau_combination: {
        id: session.iauCombination.id,
        current_version: session.iauCombination.currentVersion,
        created: session.iauCombination.createdAt
      },
      identity: {
        id: session.iauCombination.identity.id,
        hardware_signature: session.iauCombination.identity.hardwareSignature.substring(0, 10) + '...'
      },
      app: {
        id: session.iauCombination.app.id,
        name: session.iauCombination.app.appName
      },
      user: session.iauCombination.user ? {
        id: session.iauCombination.user.id,
        external_id: session.iauCombination.user.externalId
      } : null,
      statistics: {
        actions_count: session._count.actions,
        errors_count: session._count.applicationErrors,
        feedback_count: session._count.userFeedback
      }
    }
  });
}));

/**
 * GET /api/v1/sessions
 * 
 * Lists recent sessions with optional filtering.
 * Used for analytics and monitoring.
 */
router.get('/', asyncErrorHandler(async (req, res) => {
  const { app_id, identity_id, limit = 50, offset = 0 } = req.query;
  
  const where = {};
  if (app_id) where.iauCombination = { appId: app_id };
  if (identity_id) where.iauCombination = { ...where.iauCombination, identityId: identity_id };
  
  const sessions = await prisma.session.findMany({
    where,
    include: {
      iauCombination: {
        include: {
          identity: {
            select: { id: true, hardwareSignature: false }
          },
          app: {
            select: { id: true, appName: true }
          },
          user: {
            select: { id: true, externalId: true }
          }
        }
      }
    },
    orderBy: { sessionStart: 'desc' },
    take: parseInt(limit),
    skip: parseInt(offset)
  });
  
  const totalCount = await prisma.session.count({ where });
  
  res.json({
    success: true,
    data: {
      sessions: sessions.map(session => ({
        id: session.id,
        started: session.sessionStart,
        ended: session.sessionEnd,
        duration_ms: session.sessionEnd ? 
          session.sessionEnd.getTime() - session.sessionStart.getTime() : null,
        app_version: session.appVersion,
        app_name: session.iauCombination.app.appName,
        user_id: session.iauCombination.user?.externalId || null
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

module.exports = router;