/**
 * Analytics Routes
 * 
 * Provides data retrieval endpoints for the Data Viewer dashboard.
 * Implements the analytics features specified in REQUIREMENTS.md:
 * - App analytics (sessions, users, versions)
 * - Identity analytics (apps used, session history)
 * - Action analytics (distribution, flows)
 */

const express = require('express');
const { PrismaClient } = require('@prisma/client');
const { asyncErrorHandler } = require('../middleware/errorHandler');
const { validateAnalyticsQuery } = require('../utils/validation');

const router = express.Router();

// Use existing Prisma instance or create new one
const prisma = global.prisma || new PrismaClient({
  log: process.env.NODE_ENV === 'development' ? ['query', 'info', 'warn', 'error'] : ['warn', 'error'],
});

if (process.env.NODE_ENV !== 'production') {
  global.prisma = prisma;
}

/**
 * GET /api/v1/analytics/apps
 * 
 * Lists all apps with basic statistics.
 */
router.get('/apps', validateAnalyticsQuery, asyncErrorHandler(async (req, res) => {
  const { date_from, date_to, limit = 50, offset = 0 } = req.query;
  
  // Build date filter for sessions
  const sessionWhere = {};
  if (date_from || date_to) {
    sessionWhere.sessionStart = {};
    if (date_from) sessionWhere.sessionStart.gte = new Date(date_from);
    if (date_to) sessionWhere.sessionStart.lte = new Date(date_to);
  }
  
  const apps = await prisma.app.findMany({
    include: {
      _count: {
        select: {
          iauCombinations: true
        }
      },
      iauCombinations: {
        include: {
          sessions: {
            where: sessionWhere,
            select: {
              id: true,
              sessionStart: true,
              sessionEnd: true,
              appVersion: true
            }
          },
          _count: {
            select: {
              sessions: {
                where: sessionWhere
              },
              actions: true,
              applicationErrors: true,
              userFeedback: true
            }
          }
        }
      }
    },
    orderBy: { createdAt: 'desc' },
    take: parseInt(limit),
    skip: parseInt(offset)
  });
  
  const totalCount = await prisma.app.count();
  
  // Process app statistics
  const appStats = apps.map(app => {
    const allSessions = app.iauCombinations.flatMap(iau => iau.sessions);
    const totalActions = app.iauCombinations.reduce((sum, iau) => sum + iau._count.actions, 0);
    const totalErrors = app.iauCombinations.reduce((sum, iau) => sum + iau._count.applicationErrors, 0);
    const totalFeedback = app.iauCombinations.reduce((sum, iau) => sum + iau._count.userFeedback, 0);
    
    // Version distribution
    const versions = {};
    allSessions.forEach(session => {
      if (session.appVersion) {
        versions[session.appVersion] = (versions[session.appVersion] || 0) + 1;
      }
    });
    
    // Calculate session durations
    const completedSessions = allSessions.filter(s => s.sessionEnd);
    const avgDuration = completedSessions.length > 0 ? 
      completedSessions.reduce((sum, s) => sum + (s.sessionEnd.getTime() - s.sessionStart.getTime()), 0) / completedSessions.length : 0;
    
    return {
      id: app.id,
      name: app.appName,
      created: app.createdAt,
      statistics: {
        total_sessions: allSessions.length,
        unique_identities: app._count.iauCombinations,
        total_actions: totalActions,
        total_errors: totalErrors,
        total_feedback: totalFeedback,
        average_session_duration_ms: Math.round(avgDuration),
        version_distribution: versions,
        latest_session: allSessions.length > 0 ? Math.max(...allSessions.map(s => s.sessionStart.getTime())) : null
      }
    };
  });
  
  res.json({
    success: true,
    data: {
      apps: appStats,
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
 * GET /api/v1/analytics/apps/:app_id/sessions
 * 
 * Gets session data for a specific app with analytics.
 */
router.get('/apps/:app_id/sessions', validateAnalyticsQuery, asyncErrorHandler(async (req, res) => {
  const { app_id } = req.params;
  const { date_from, date_to, limit = 100, offset = 0 } = req.query;
  
  // Build where clause
  const where = {
    iauCombination: { appId: app_id }
  };
  
  if (date_from || date_to) {
    where.sessionStart = {};
    if (date_from) where.sessionStart.gte = new Date(date_from);
    if (date_to) where.sessionStart.lte = new Date(date_to);
  }
  
  const sessions = await prisma.session.findMany({
    where,
    include: {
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
      },
      _count: {
        select: {
          actions: true,
          applicationErrors: true,
          userFeedback: true
        }
      }
    },
    orderBy: { sessionStart: 'desc' },
    take: parseInt(limit),
    skip: parseInt(offset)
  });
  
  const totalCount = await prisma.session.count({ where });
  
  // Calculate session analytics
  const sessionData = sessions.map(session => {
    const duration = session.sessionEnd ? 
      session.sessionEnd.getTime() - session.sessionStart.getTime() : null;
    
    return {
      id: session.id,
      started: session.sessionStart,
      ended: session.sessionEnd,
      duration_ms: duration,
      app_version: session.appVersion,
      identity_id: session.iauCombination.identity.id,
      user_id: session.iauCombination.user?.externalId || null,
      statistics: {
        actions_count: session._count.actions,
        errors_count: session._count.applicationErrors,
        feedback_count: session._count.userFeedback
      }
    };
  });
  
  res.json({
    success: true,
    data: {
      sessions: sessionData,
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
 * GET /api/v1/analytics/apps/:app_id/actions
 * 
 * Gets action distribution and analytics for a specific app.
 */
router.get('/apps/:app_id/actions', validateAnalyticsQuery, asyncErrorHandler(async (req, res) => {
  const { app_id } = req.params;
  const { date_from, date_to } = req.query;
  
  // Build where clause
  const where = {
    iauCombination: { appId: app_id }
  };
  
  if (date_from || date_to) {
    where.timestamp = {};
    if (date_from) where.timestamp.gte = new Date(date_from);
    if (date_to) where.timestamp.lte = new Date(date_to);
  }
  
  // Get action category distribution
  const categoryDistribution = await prisma.action.groupBy({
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
  
  // Get data type distribution
  const dataTypeDistribution = await prisma.action.groupBy({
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
  
  // Get hourly distribution for time-based analysis
  const actions = await prisma.action.findMany({
    where,
    select: {
      timestamp: true,
      sessionId: true
    }
  });
  
  // Process hourly distribution
  const hourlyDistribution = {};
  actions.forEach(action => {
    const hour = action.timestamp.getHours();
    hourlyDistribution[hour] = (hourlyDistribution[hour] || 0) + 1;
  });
  
  // Session action distribution (actions per session)
  const sessionActions = {};
  actions.forEach(action => {
    sessionActions[action.sessionId] = (sessionActions[action.sessionId] || 0) + 1;
  });
  
  const sessionActionCounts = Object.values(sessionActions);
  const avgActionsPerSession = sessionActionCounts.length > 0 ? 
    sessionActionCounts.reduce((sum, count) => sum + count, 0) / sessionActionCounts.length : 0;
  
  res.json({
    success: true,
    data: {
      total_actions: actions.length,
      average_actions_per_session: Math.round(avgActionsPerSession * 100) / 100,
      category_distribution: categoryDistribution.map(cat => ({
        category: cat.category,
        subcategory: cat.subcategory,
        count: cat._count.id,
        percentage: Math.round((cat._count.id / actions.length) * 100 * 100) / 100
      })),
      data_type_distribution: dataTypeDistribution.map(type => ({
        data_type: type.dataType,
        count: type._count.id,
        percentage: Math.round((type._count.id / actions.length) * 100 * 100) / 100
      })),
      hourly_distribution: Object.keys(hourlyDistribution).map(hour => ({
        hour: parseInt(hour),
        count: hourlyDistribution[hour]
      })).sort((a, b) => a.hour - b.hour)
    }
  });
}));

/**
 * GET /api/v1/analytics/identities/:identity_id
 * 
 * Gets analytics for a specific identity (device).
 */
router.get('/identities/:identity_id', validateAnalyticsQuery, asyncErrorHandler(async (req, res) => {
  const { identity_id } = req.params;
  const { date_from, date_to } = req.query;
  
  // Get identity with all IAU combinations
  const identity = await prisma.identity.findUnique({
    where: { id: identity_id },
    include: {
      iauCombinations: {
        include: {
          app: true,
          user: true,
          sessions: {
            where: {
              ...(date_from || date_to ? {
                sessionStart: {
                  ...(date_from && { gte: new Date(date_from) }),
                  ...(date_to && { lte: new Date(date_to) })
                }
              } : {})
            },
            orderBy: { sessionStart: 'desc' }
          },
          _count: {
            select: {
              sessions: true,
              actions: true,
              applicationErrors: true,
              userFeedback: true
            }
          }
        }
      }
    }
  });
  
  if (!identity) {
    return res.status(404).json({
      success: false,
      error: 'Identity not found',
      code: 'IDENTITY_NOT_FOUND'
    });
  }
  
  // Process analytics
  const apps = identity.iauCombinations.map(iau => ({
    app_id: iau.app.id,
    app_name: iau.app.appName,
    user_id: iau.user?.externalId || null,
    current_version: iau.currentVersion,
    total_sessions: iau._count.sessions,
    total_actions: iau._count.actions,
    total_errors: iau._count.applicationErrors,
    total_feedback: iau._count.userFeedback,
    latest_session: iau.sessions.length > 0 ? iau.sessions[0].sessionStart : null,
    session_history: iau.sessions.map(session => ({
      id: session.id,
      started: session.sessionStart,
      ended: session.sessionEnd,
      app_version: session.appVersion
    }))
  }));
  
  const totalSessions = identity.iauCombinations.reduce((sum, iau) => sum + iau._count.sessions, 0);
  const totalActions = identity.iauCombinations.reduce((sum, iau) => sum + iau._count.actions, 0);
  const totalErrors = identity.iauCombinations.reduce((sum, iau) => sum + iau._count.applicationErrors, 0);
  
  res.json({
    success: true,
    data: {
      identity: {
        id: identity.id,
        hardware_signature: identity.hardwareSignature.substring(0, 20) + '...',
        created: identity.createdAt
      },
      statistics: {
        apps_used: identity.iauCombinations.length,
        total_sessions: totalSessions,
        total_actions: totalActions,
        total_errors: totalErrors,
        latest_activity: apps.length > 0 ? Math.max(...apps.map(app => 
          app.latest_session ? new Date(app.latest_session).getTime() : 0
        )) : null
      },
      apps: apps
    }
  });
}));

/**
 * GET /api/v1/analytics/actions/flow/:session_id
 * 
 * Gets action flow (sequence) for a specific session.
 */
router.get('/actions/flow/:session_id', asyncErrorHandler(async (req, res) => {
  const { session_id } = req.params;
  
  const session = await prisma.session.findUnique({
    where: { id: session_id },
    include: {
      actions: {
        orderBy: { timestamp: 'asc' }
      },
      applicationErrors: {
        orderBy: { timestamp: 'asc' }
      },
      userFeedback: {
        orderBy: { timestamp: 'asc' }
      },
      iauCombination: {
        include: {
          app: true,
          user: true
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
  
  // Combine all events in chronological order
  const events = [];
  
  session.actions.forEach(action => {
    events.push({
      type: 'action',
      timestamp: action.timestamp,
      category: action.category,
      subcategory: action.subcategory,
      data_type: action.dataType,
      data_value: action.dataValue,
      data_description: action.dataDescription
    });
  });
  
  session.applicationErrors.forEach(error => {
    events.push({
      type: 'error',
      timestamp: error.timestamp,
      description: error.errorDescription.substring(0, 100) + '...',
      has_supporting_data: !!error.supportingData
    });
  });
  
  session.userFeedback.forEach(feedback => {
    events.push({
      type: 'feedback',
      timestamp: feedback.timestamp,
      category: feedback.category,
      description: feedback.description.substring(0, 100) + '...'
    });
  });
  
  // Sort by timestamp
  events.sort((a, b) => a.timestamp.getTime() - b.timestamp.getTime());
  
  // Calculate time differences
  const flow = events.map((event, index) => ({
    ...event,
    sequence: index + 1,
    time_since_start_ms: event.timestamp.getTime() - session.sessionStart.getTime(),
    time_since_previous_ms: index > 0 ? 
      event.timestamp.getTime() - events[index - 1].timestamp.getTime() : 0
  }));
  
  res.json({
    success: true,
    data: {
      session: {
        id: session.id,
        started: session.sessionStart,
        ended: session.sessionEnd,
        duration_ms: session.sessionEnd ? 
          session.sessionEnd.getTime() - session.sessionStart.getTime() : null,
        app_name: session.iauCombination.app.appName,
        app_version: session.appVersion,
        user_id: session.iauCombination.user?.externalId || null
      },
      event_flow: flow,
      statistics: {
        total_events: flow.length,
        actions: session.actions.length,
        errors: session.applicationErrors.length,
        feedback: session.userFeedback.length
      }
    }
  });
}));

/**
 * GET /api/v1/analytics/overview
 * 
 * Gets high-level overview statistics for the dashboard.
 */
router.get('/overview', validateAnalyticsQuery, asyncErrorHandler(async (req, res) => {
  const { date_from, date_to } = req.query;
  
  // Build date filter
  const sessionWhere = {};
  if (date_from || date_to) {
    sessionWhere.sessionStart = {};
    if (date_from) sessionWhere.sessionStart.gte = new Date(date_from);
    if (date_to) sessionWhere.sessionStart.lte = new Date(date_to);
  }
  
  // Get basic counts
  const [
    totalApps,
    totalIdentities,
    totalUsers,
    totalSessions,
    totalActions,
    totalErrors,
    totalFeedback,
    recentSessions
  ] = await Promise.all([
    prisma.app.count(),
    prisma.identity.count(),
    prisma.user.count(),
    prisma.session.count({ where: sessionWhere }),
    prisma.action.count({
      where: date_from || date_to ? {
        timestamp: {
          ...(date_from && { gte: new Date(date_from) }),
          ...(date_to && { lte: new Date(date_to) })
        }
      } : {}
    }),
    prisma.applicationError.count({
      where: date_from || date_to ? {
        timestamp: {
          ...(date_from && { gte: new Date(date_from) }),
          ...(date_to && { lte: new Date(date_to) })
        }
      } : {}
    }),
    prisma.userFeedback.count({
      where: date_from || date_to ? {
        timestamp: {
          ...(date_from && { gte: new Date(date_from) }),
          ...(date_to && { lte: new Date(date_to) })
        }
      } : {}
    }),
    prisma.session.findMany({
      where: sessionWhere,
      orderBy: { sessionStart: 'desc' },
      take: 10,
      include: {
        iauCombination: {
          select: {
            app: {
              select: { appName: true }
            }
          }
        }
      }
    })
  ]);
  
  res.json({
    success: true,
    data: {
      overview: {
        total_apps: totalApps,
        total_identities: totalIdentities,
        total_users: totalUsers,
        total_sessions: totalSessions,
        total_actions: totalActions,
        total_errors: totalErrors,
        total_feedback: totalFeedback,
        error_rate: totalSessions > 0 ? Math.round((totalErrors / totalSessions) * 100 * 100) / 100 : 0
      },
      recent_activity: {
        latest_sessions: recentSessions.map(session => ({
          id: session.id,
          started: session.sessionStart,
          app_name: session.iauCombination.app.appName,
          app_version: session.appVersion
        }))
      },
      date_range: {
        from: date_from || null,
        to: date_to || null
      }
    }
  });
}));

module.exports = router;