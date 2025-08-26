/**
 * Error Logging Routes
 * 
 * Handles two types of error logging:
 * 1. Application Errors - System errors from applications
 * 2. User Feedback - User-submitted feedback and error reports
 * 
 * Implements comprehensive input validation and security screening
 * for user-submitted content to prevent SQL injection attacks.
 */

const express = require('express');
const { PrismaClient } = require('@prisma/client');
const { asyncErrorHandler } = require('../middleware/errorHandler');
const { iauService } = require('../services/iauService');
const sessionService = require('../services/sessionService');
const { 
  validateApplicationError,
  validateUserFeedbackRules,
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
 * POST /api/v1/errors/application
 * 
 * Logs system errors from applications.
 * 
 * Request Body:
 * - iau_id (required): IAU combination UUID
 * - session_id (required): Session UUID
 * - error_description (required): The specific error thrown by application
 * - supporting_data (optional): Trace logs, code location, etc.
 * 
 * Response:
 * - error_id: UUID of logged error
 * - timestamp: Server-side timestamp
 */
router.post('/application', validateApplicationError, asyncErrorHandler(async (req, res) => {
  const {
    iau_id,
    session_id,
    error_description,
    supporting_data
  } = validateTelemetryData(req.body);
  
  console.log(`❌ Logging application error for session ${session_id}: ${error_description.substring(0, 100)}...`);
  
  // Step 1: Validate IAU combination exists
  await iauService.validateIAUExists(iau_id);
  
  // Step 2: Validate session exists and belongs to the IAU
  const session = await prisma.session.findUnique({
    where: { id: session_id }
  });
  
  if (!session) {
    return res.status(404).json({
      success: false,
      error: 'Session not found',
      code: 'SESSION_NOT_FOUND',
      session_id
    });
  }
  
  if (session.iauId !== iau_id) {
    return res.status(400).json({
      success: false,
      error: 'Session does not belong to specified IAU combination',
      code: 'SESSION_IAU_MISMATCH',
      session_id,
      session_iau_id: session.iauId,
      provided_iau_id: iau_id
    });
  }
  
  // Step 3: Create application error record
  const applicationError = await prisma.applicationError.create({
    data: {
      iauId: iau_id,
      sessionId: session_id,
      errorDescription: error_description,
      supportingData: supporting_data || null
      // timestamp is automatically set by Prisma default
    }
  });
  
  console.log(`✅ Application error logged: ${applicationError.id}`);
  
  // Step 4: Return error information
  res.status(201).json({
    success: true,
    data: {
      error_id: applicationError.id,
      error_description: applicationError.errorDescription,
      supporting_data: applicationError.supportingData,
      timestamp: applicationError.timestamp,
      session_id: applicationError.sessionId,
      iau_id: applicationError.iauId
    }
  });
}));

/**
 * POST /api/v1/errors/user-feedback
 * 
 * Logs user-submitted feedback and error reports.
 * Implements comprehensive security screening for user input.
 * 
 * Request Body:
 * - iau_id (required): IAU combination UUID
 * - session_id (required): Session UUID
 * - category (required): "Feedback" or "Error"
 * - description (required): User-provided text description
 * 
 * Response:
 * - feedback_id: UUID of logged feedback
 * - timestamp: Server-side timestamp
 */
router.post('/user-feedback', validateUserFeedbackRules, asyncErrorHandler(async (req, res) => {
  const {
    iau_id,
    session_id,
    category,
    description
  } = validateTelemetryData(req.body);
  
  console.log(`💬 Logging user feedback (${category}) for session ${session_id}: ${description.substring(0, 50)}...`);
  
  // Step 1: Validate IAU combination exists
  await iauService.validateIAUExists(iau_id);
  
  // Step 2: Validate session exists and belongs to the IAU
  const session = await prisma.session.findUnique({
    where: { id: session_id }
  });
  
  if (!session) {
    return res.status(404).json({
      success: false,
      error: 'Session not found',
      code: 'SESSION_NOT_FOUND',
      session_id
    });
  }
  
  if (session.iauId !== iau_id) {
    return res.status(400).json({
      success: false,
      error: 'Session does not belong to specified IAU combination',
      code: 'SESSION_IAU_MISMATCH',
      session_id,
      session_iau_id: session.iauId,
      provided_iau_id: iau_id
    });
  }
  
  // Step 3: Additional security screening for user feedback
  const securityChecks = performSecurityScreening(description);
  if (!securityChecks.passed) {
    console.warn(`🔒 Security screening failed for user feedback: ${securityChecks.reason}`);
    return res.status(400).json({
      success: false,
      error: 'Feedback content violates security policy',
      code: 'SECURITY_SCREENING_FAILED',
      reason: securityChecks.reason
    });
  }
  
  // Step 4: Create user feedback record
  const userFeedback = await prisma.userFeedback.create({
    data: {
      iauId: iau_id,
      sessionId: session_id,
      category: category, // Enum: 'Feedback' or 'Error'
      description: description
      // timestamp is automatically set by Prisma default
    }
  });
  
  console.log(`✅ User feedback logged: ${userFeedback.id} (${category})`);
  
  // Step 5: Return feedback information
  res.status(201).json({
    success: true,
    data: {
      feedback_id: userFeedback.id,
      category: userFeedback.category,
      description: userFeedback.description,
      timestamp: userFeedback.timestamp,
      session_id: userFeedback.sessionId,
      iau_id: userFeedback.iauId
    }
  });
}));

/**
 * GET /api/v1/errors/application/:error_id
 * 
 * Gets details of a specific application error.
 */
router.get('/application/:error_id', asyncErrorHandler(async (req, res) => {
  const { error_id } = req.params;
  
  const error = await prisma.applicationError.findUnique({
    where: { id: error_id },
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
  
  if (!error) {
    return res.status(404).json({
      success: false,
      error: 'Application error not found',
      code: 'APPLICATION_ERROR_NOT_FOUND'
    });
  }
  
  res.json({
    success: true,
    data: {
      error: {
        id: error.id,
        description: error.errorDescription,
        supporting_data: error.supportingData,
        timestamp: error.timestamp
      },
      session: {
        id: error.session.id,
        started: error.session.sessionStart,
        ended: error.session.sessionEnd,
        app_version: error.session.appVersion
      },
      context: {
        app_name: error.iauCombination.app.appName,
        user_id: error.iauCombination.user?.externalId || null,
        identity_id: error.iauCombination.identity.id
      }
    }
  });
}));

/**
 * GET /api/v1/errors/user-feedback/:feedback_id
 * 
 * Gets details of specific user feedback.
 */
router.get('/user-feedback/:feedback_id', asyncErrorHandler(async (req, res) => {
  const { feedback_id } = req.params;
  
  const feedback = await prisma.userFeedback.findUnique({
    where: { id: feedback_id },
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
  
  if (!feedback) {
    return res.status(404).json({
      success: false,
      error: 'User feedback not found',
      code: 'USER_FEEDBACK_NOT_FOUND'
    });
  }
  
  res.json({
    success: true,
    data: {
      feedback: {
        id: feedback.id,
        category: feedback.category,
        description: feedback.description,
        timestamp: feedback.timestamp
      },
      session: {
        id: feedback.session.id,
        started: feedback.session.sessionStart,
        ended: feedback.session.sessionEnd,
        app_version: feedback.session.appVersion
      },
      context: {
        app_name: feedback.iauCombination.app.appName,
        user_id: feedback.iauCombination.user?.externalId || null,
        identity_id: feedback.iauCombination.identity.id
      }
    }
  });
}));

/**
 * GET /api/v1/errors/application
 * 
 * Lists application errors with filtering options.
 */
router.get('/application', asyncErrorHandler(async (req, res) => {
  const {
    session_id,
    iau_id,
    app_id,
    date_from,
    date_to,
    limit = 50,
    offset = 0
  } = req.query;
  
  // Build where clause
  const where = {};
  
  if (session_id) where.sessionId = session_id;
  if (iau_id) where.iauId = iau_id;
  if (app_id) where.iauCombination = { appId: app_id };
  
  // Date filtering
  if (date_from || date_to) {
    where.timestamp = {};
    if (date_from) where.timestamp.gte = new Date(date_from);
    if (date_to) where.timestamp.lte = new Date(date_to);
  }
  
  const errors = await prisma.applicationError.findMany({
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
  
  const totalCount = await prisma.applicationError.count({ where });
  
  res.json({
    success: true,
    data: {
      errors: errors.map(error => ({
        id: error.id,
        description: error.errorDescription.substring(0, 200) + (error.errorDescription.length > 200 ? '...' : ''),
        timestamp: error.timestamp,
        session_id: error.sessionId,
        app_name: error.iauCombination.app.appName,
        user_id: error.iauCombination.user?.externalId || null,
        has_supporting_data: !!error.supportingData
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
 * GET /api/v1/errors/user-feedback
 * 
 * Lists user feedback with filtering options.
 */
router.get('/user-feedback', asyncErrorHandler(async (req, res) => {
  const {
    session_id,
    iau_id,
    app_id,
    category,
    date_from,
    date_to,
    limit = 50,
    offset = 0
  } = req.query;
  
  // Build where clause
  const where = {};
  
  if (session_id) where.sessionId = session_id;
  if (iau_id) where.iauId = iau_id;
  if (app_id) where.iauCombination = { appId: app_id };
  if (category) where.category = category;
  
  // Date filtering
  if (date_from || date_to) {
    where.timestamp = {};
    if (date_from) where.timestamp.gte = new Date(date_from);
    if (date_to) where.timestamp.lte = new Date(date_to);
  }
  
  const feedback = await prisma.userFeedback.findMany({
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
  
  const totalCount = await prisma.userFeedback.count({ where });
  
  res.json({
    success: true,
    data: {
      feedback: feedback.map(fb => ({
        id: fb.id,
        category: fb.category,
        description: fb.description.substring(0, 200) + (fb.description.length > 200 ? '...' : ''),
        timestamp: fb.timestamp,
        session_id: fb.sessionId,
        app_name: fb.iauCombination.app.appName,
        user_id: fb.iauCombination.user?.externalId || null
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
 * Security screening function for user feedback
 * 
 * Performs additional security checks beyond standard validation
 * to prevent malicious content and potential attacks.
 * 
 * @param {string} content - User-provided content to screen
 * @returns {object} - { passed: boolean, reason?: string }
 */
function performSecurityScreening(content) {
  // Check for excessive length
  if (content.length > 5000) {
    return { passed: false, reason: 'Content exceeds maximum length' };
  }
  
  // Check for potential SQL injection patterns (additional layer)
  const sqlPatterns = [
    /(\b(SELECT|INSERT|UPDATE|DELETE|DROP|CREATE|ALTER|EXEC|UNION)\b)/i,
    /(;|\|\||&&|--|\*|\/\*|\*\/)/,
    /(\bOR\b.*=.*\bOR\b|\bAND\b.*=.*\bAND\b)/i
  ];
  
  for (const pattern of sqlPatterns) {
    if (pattern.test(content)) {
      return { passed: false, reason: 'Content contains potentially harmful patterns' };
    }
  }
  
  // Check for script injection patterns
  const scriptPatterns = [
    /<script/i,
    /javascript:/i,
    /on\w+\s*=/i, // event handlers like onclick=
    /<iframe/i
  ];
  
  for (const pattern of scriptPatterns) {
    if (pattern.test(content)) {
      return { passed: false, reason: 'Content contains script-like patterns' };
    }
  }
  
  // Check for excessive repeated characters (potential DoS)
  if (/(.)\1{50,}/.test(content)) {
    return { passed: false, reason: 'Content contains excessive repeated characters' };
  }
  
  return { passed: true };
}

module.exports = router;