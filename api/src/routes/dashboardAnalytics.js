/**
 * Dashboard Analytics Routes
 * 
 * Separate routes for dashboard viewing that use Supabase authentication.
 * These routes provide read-only access to analytics data for the web dashboard.
 * 
 * Routes are mounted at /api/v1/dashboard/analytics/*
 */

const express = require('express');
const router = express.Router();
const { PrismaClient } = require('@prisma/client');
const prisma = new PrismaClient();

// Note: Supabase authentication is already applied at the server level for all dashboard routes

/**
 * GET /api/v1/dashboard/analytics/overview
 * 
 * Get overview analytics for dashboard display with date filtering
 */
router.get('/overview', async (req, res, next) => {
  try {
    if (process.env.NODE_ENV === 'development') {
      console.log(`📊 Dashboard overview requested by: ${req.user?.email}`);
    }
    
    // Parse date parameters
    const { from, to } = req.query;
    
    // Date filter for tables with 'timestamp' field (actions, applicationErrors, userFeedback)
    const timestampDateFilter = {};
    if (from || to) {
      timestampDateFilter.timestamp = {};
      if (from) {
        const startDate = new Date(from);
        startDate.setUTCHours(0, 0, 0, 0);
        timestampDateFilter.timestamp.gte = startDate;
      }
      if (to) {
        const endDate = new Date(to);
        endDate.setUTCHours(23, 59, 59, 999);
        timestampDateFilter.timestamp.lte = endDate;
      }
    }
    
    // Date filter for tables with 'createdAt' field (identities, users)
    const createdAtDateFilter = {};
    if (from || to) {
      createdAtDateFilter.createdAt = {};
      if (from) {
        const startDate = new Date(from);
        startDate.setUTCHours(0, 0, 0, 0);
        createdAtDateFilter.createdAt.gte = startDate;
      }
      if (to) {
        const endDate = new Date(to);
        endDate.setUTCHours(23, 59, 59, 999);
        createdAtDateFilter.createdAt.lte = endDate;
      }
    }
    
    // Session date filter
    const sessionDateFilter = {};
    if (from || to) {
      sessionDateFilter.sessionStart = {};
      if (from) {
        const startDate = new Date(from);
        startDate.setUTCHours(0, 0, 0, 0);
        sessionDateFilter.sessionStart.gte = startDate;
      }
      if (to) {
        const endDate = new Date(to);
        endDate.setUTCHours(23, 59, 59, 999);
        sessionDateFilter.sessionStart.lte = endDate;
      }
    }
    
    // Get counts with date filtering
    const [totalApps, totalIdentities, totalUsers, totalSessions, totalActions, totalErrors, totalFeedback] = await Promise.all([
      prisma.app.count(),
      prisma.identity.count({ where: createdAtDateFilter }),
      prisma.user.count({ where: createdAtDateFilter }),
      prisma.session.count({ where: sessionDateFilter }),
      prisma.action.count({ where: timestampDateFilter }),
      prisma.applicationError.count({ where: timestampDateFilter }),
      prisma.userFeedback.count({ where: timestampDateFilter })
    ]);
    
    // Calculate error rate
    const sessionsWithErrors = await prisma.session.count({ 
      where: {
        ...sessionDateFilter,
        applicationErrors: { some: {} }
      }
    });
    
    const errorRate = totalSessions > 0 ? 
      (sessionsWithErrors / totalSessions * 100).toFixed(2) : 0;
    
    // Get active identities (identities with actions in the date range)
    const activeIdentities = await prisma.identity.count({
      where: {
        iauCombinations: {
          some: {
            actions: {
              some: timestampDateFilter
            }
          }
        }
      }
    });
    
    if (process.env.NODE_ENV === 'development') {
      console.log(`🔍 DEBUG Overview Calculation for date range ${from} to ${to}:`);
      console.log(`   - Total Sessions: ${totalSessions}`);
      console.log(`   - Sessions with Errors: ${sessionsWithErrors}`);
      console.log(`   - Total Errors (count): ${totalErrors}`);
      console.log(`   - Total Actions: ${totalActions}`);
      console.log(`   - Active Identities: ${activeIdentities}`);
      console.log(`   - Error Rate: ${errorRate}%`);
      console.log(`   - Session Date Filter: ${JSON.stringify(sessionDateFilter)}`);
      console.log(`   - Timestamp Date Filter: ${JSON.stringify(timestampDateFilter)}`);
    }
    
    // Get recent sessions
    const recentSessions = await prisma.session.findMany({
      where: sessionDateFilter,
      orderBy: { sessionStart: 'desc' },
      take: 10,
      include: {
        iauCombination: {
          include: {
            app: true
          }
        }
      }
    });
    
    // Generate daily trend data
    const trendData = [];
    const errorTrendData = [];
    
    if (from && to) {
      const startDate = new Date(from);
      const endDate = new Date(to);
      const dayMs = 24 * 60 * 60 * 1000;
      const days = Math.ceil((endDate - startDate) / dayMs) + 1;
      
      // Limit to reasonable number of days for performance
      // Use intelligent sampling for very long ranges
      let maxDays = 365; // Allow up to 1 year
      let sampleInterval = 1; // Sample every day by default
      
      if (days > 365) {
        maxDays = 365;
        sampleInterval = Math.ceil(days / 365); // Sample every N days
      } else if (days > 180) {
        maxDays = 180;
        sampleInterval = Math.ceil(days / 180); // Sample every N days
      }
      
      const daysToShow = Math.min(days, maxDays);
      const trendStartDate = daysToShow < days ? new Date(endDate.getTime() - (daysToShow - 1) * dayMs) : startDate;
      
      for (let i = 0; i < daysToShow; i += sampleInterval) {
        const dayStart = new Date(trendStartDate.getTime() + i * dayMs);
        const dayEnd = new Date(dayStart);
        dayEnd.setHours(23, 59, 59, 999);
        
        // For sampled intervals, aggregate data across the interval
        if (sampleInterval > 1) {
          dayEnd.setTime(dayEnd.getTime() + (sampleInterval - 1) * dayMs);
        }
        
        // Get session count for this day
        const daySessions = await prisma.session.count({
          where: {
            sessionStart: {
              gte: dayStart,
              lte: dayEnd
            }
          }
        });
        
        // Get sessions with errors for this day
        const daySessionsWithErrors = await prisma.session.count({
          where: {
            sessionStart: {
              gte: dayStart,
              lte: dayEnd
            },
            applicationErrors: { some: {} }
          }
        });
        
        const dayErrorRate = daySessions > 0 ? (daySessionsWithErrors / daySessions * 100) : 0;
        
        trendData.push({
          date: dayStart.toISOString().split('T')[0],
          sessions: daySessions
        });
        
        errorTrendData.push({
          date: dayStart.toISOString().split('T')[0],
          errorRate: parseFloat(dayErrorRate.toFixed(1))
        });
      }
    }
    
    const response = {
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
          error_rate: parseFloat(errorRate),
          active_identities: activeIdentities
        },
        recent_sessions: recentSessions.map(s => ({
          id: s.id,
          app_name: s.iauCombination?.app?.appName || 'Unknown',
          started: s.sessionStart,
          ended: s.sessionEnd,
          duration_ms: s.sessionEnd ? new Date(s.sessionEnd) - new Date(s.sessionStart) : null
        })),
        session_trend: trendData,
        error_trend: errorTrendData,
        date_range: { from, to }
      }
    };
    
    res.json(response);
  } catch (error) {
    next(error);
  }
});

/**
 * GET /api/v1/dashboard/analytics/apps
 * 
 * Get apps analytics for dashboard display with date filtering
 */
router.get('/apps', async (req, res, next) => {
  try {
    if (process.env.NODE_ENV === 'development') {
      console.log(`📊 Dashboard apps analytics requested by: ${req.user?.email}`);
    }
    
    // Parse date parameters
    const { from, to } = req.query;
    const sessionDateFilter = {};
    const generalDateFilter = {};
    
    if (from || to) {
      sessionDateFilter.sessionStart = {};
      generalDateFilter.timestamp = {};
      
      if (from) {
        const startDate = new Date(from);
        startDate.setUTCHours(0, 0, 0, 0);
        sessionDateFilter.sessionStart.gte = startDate;
        generalDateFilter.timestamp.gte = startDate;
      }
      if (to) {
        const endDate = new Date(to);
        endDate.setUTCHours(23, 59, 59, 999);
        sessionDateFilter.sessionStart.lte = endDate;
        generalDateFilter.timestamp.lte = endDate;
      }
    }
    
    // Get all apps
    const apps = await prisma.app.findMany({
      orderBy: { createdAt: 'desc' },
      include: {
        _count: {
          select: {
            iauCombinations: true
          }
        }
      }
    });
    
    // Get app statistics for the date range
    const appsWithStats = await Promise.all(apps.map(async (app) => {
      // Get IAU combinations for this app
      const iauCombinations = await prisma.iauCombination.findMany({
        where: { appId: app.id },
        select: { id: true, userId: true }
      });
      
      const iauIds = iauCombinations.map(iau => iau.id);
      
      const [sessionCount, actionCount, errorCount, activeIdentitiesCount, sessionsWithErrorsCount] = await Promise.all([
        prisma.session.count({
          where: {
            iauId: { in: iauIds },
            ...sessionDateFilter
          }
        }),
        prisma.action.count({
          where: {
            iauId: { in: iauIds },
            ...generalDateFilter
          }
        }),
        prisma.applicationError.count({
          where: {
            iauId: { in: iauIds },
            ...generalDateFilter
          }
        }),
        prisma.identity.count({
          where: {
            iauCombinations: {
              some: {
                appId: app.id,
                actions: {
                  some: generalDateFilter
                }
              }
            }
          }
        }),
        // Count sessions that have at least one error
        prisma.session.count({
          where: {
            iauId: { in: iauIds },
            ...sessionDateFilter,
            applicationErrors: {
              some: {
                ...generalDateFilter
              }
            }
          }
        })
      ]);
      
      // Debug logging for health calculation
      console.log(`\n🔍 App: ${app.appName} Health Calculation:`, {
        sessionCount,
        sessionsWithErrorsCount,
        errorCount,
        healthRate: sessionsWithErrorsCount > 0 && sessionCount > 0 
          ? ((sessionsWithErrorsCount / sessionCount) * 100).toFixed(2) + '%'
          : '0%'
      });
      
      const userCount = iauCombinations.filter(iau => iau.userId).length;
      
      // Get sessions for this app in date range
      const appSessions = await prisma.session.findMany({
        where: {
          iauId: { in: iauIds },
          ...sessionDateFilter
        },
        select: {
          sessionStart: true,
          sessionEnd: true,
          appVersion: true
        }
      });
      
      // Calculate statistics
      const totalSessions = appSessions.length;
      const completedSessions = appSessions.filter(s => s.sessionEnd).length;
      
      // Debug logging for duration calculation
      console.log(`\n🔍 App: ${app.appName} Duration Calculation:`, {
        totalSessions,
        completedSessions,
        sessionsCount: sessionCount,
        appSessionsLength: appSessions.length
      });
      
      if (completedSessions > 0) {
        const sessionDurations = appSessions
          .filter(s => s.sessionEnd)
          .map(s => {
            const duration = new Date(s.sessionEnd) - new Date(s.sessionStart);
            console.log(`   Session: ${s.sessionStart} -> ${s.sessionEnd} = ${duration}ms (${Math.floor(duration/1000)}s)`);
            return duration;
          });
        
        const totalDuration = sessionDurations.reduce((sum, d) => sum + d, 0);
        console.log(`   Total duration: ${totalDuration}ms, Average: ${Math.round(totalDuration / completedSessions)}ms`);
      }
      
      const avgDuration = completedSessions > 0
        ? appSessions
            .filter(s => s.sessionEnd)
            .reduce((sum, s) => sum + (new Date(s.sessionEnd) - new Date(s.sessionStart)), 0) / completedSessions
        : 0;
      
      // Get latest session date
      const latestSession = appSessions.length > 0 
        ? appSessions.reduce((latest, session) => {
            const sessionDate = new Date(session.sessionStart);
            return sessionDate > latest ? sessionDate : latest;
          }, new Date(appSessions[0].sessionStart))
        : null;
      
      // Get version distribution
      const versionCounts = {};
      appSessions.forEach(s => {
        if (s.appVersion) {
          versionCounts[s.appVersion] = (versionCounts[s.appVersion] || 0) + 1;
        }
      });
      
      
      const appResult = {
        id: app.id,
        name: app.appName,
        created: app.createdAt,
        total_identities: app._count.iauCombinations,
        total_users: userCount,
        statistics: {
          total_sessions: sessionCount,
          total_actions: actionCount,
          total_errors: errorCount,
          sessions_with_errors: sessionsWithErrorsCount,
          unique_identities: activeIdentitiesCount,
          avg_session_duration: Math.round(avgDuration),
          average_session_duration_ms: Math.round(avgDuration), // Add this for frontend compatibility
          latest_session: latestSession ? latestSession.toISOString() : null,
          completion_rate: totalSessions > 0 ? parseFloat((completedSessions / totalSessions * 100).toFixed(2)) : 0,
          version_distribution: versionCounts
        }
      };
      
      // Debug log the final result for this app
      console.log(`\n📦 Final result for ${app.appName}:`, {
        sessions_with_errors: appResult.statistics.sessions_with_errors,
        average_session_duration_ms: appResult.statistics.average_session_duration_ms,
        avg_session_duration: appResult.statistics.avg_session_duration
      });
      
      return appResult;
    }));
    
    const response = {
      success: true,
      data: {
        apps: appsWithStats,
        total: apps.length,
        date_range: { from, to }
      }
    };
    
    res.json(response);
  } catch (error) {
    next(error);
  }
});

/**
 * GET /api/v1/dashboard/analytics/apps/:appId
 * 
 * Get app-specific analytics with date filtering
 */
router.get('/apps/:appId', async (req, res, next) => {
  try {
    const { appId } = req.params;
    const { from, to } = req.query;
    
    if (process.env.NODE_ENV === 'development') {
      console.log(`📊 Dashboard app analytics requested by: ${req.user?.email}, appId: ${appId}`);
    }
    
    // Parse date parameters
    const sessionDateFilter = {};
    const generalDateFilter = {};
    
    if (from || to) {
      sessionDateFilter.sessionStart = {};
      generalDateFilter.timestamp = {};
      
      if (from) {
        const startDate = new Date(from);
        startDate.setUTCHours(0, 0, 0, 0);
        sessionDateFilter.sessionStart.gte = startDate;
        generalDateFilter.timestamp.gte = startDate;
      }
      if (to) {
        const endDate = new Date(to);
        endDate.setUTCHours(23, 59, 59, 999);
        sessionDateFilter.sessionStart.lte = endDate;
        generalDateFilter.timestamp.lte = endDate;
      }
    }
    
    // Get app details
    const app = await prisma.app.findUnique({
      where: { id: appId },
      include: {
        _count: {
          select: {
            iauCombinations: true
          }
        }
      }
    });
    
    if (!app) {
      return res.status(404).json({
        success: false,
        error: 'App not found'
      });
    }
    
    // Get IAU combinations for this app
    const iauCombinations = await prisma.iauCombination.findMany({
      where: { appId: app.id },
      select: { id: true, userId: true }
    });
    
    const iauIds = iauCombinations.map(iau => iau.id);
    
    if (iauIds.length === 0) {
      return res.json({
        success: true,
        data: {
          app: {
            id: app.id,
            name: app.appName,
            total_identities: 0,
            total_users: 0
          },
          statistics: {
            sessions_count: 0,
            actions_count: 0,
            errors_count: 0,
            feedback_count: 0,
            avg_session_duration: 0,
            completion_rate: 0,
            error_rate: 0
          },
          trends: {
            session_trend: [],
            error_trend: []
          },
          date_range: { from, to }
        }
      });
    }
    
    // Get statistics with date filtering
    const [sessionCount, actionCount, errorCount, feedbackCount] = await Promise.all([
      prisma.session.count({
        where: {
          iauId: { in: iauIds },
          ...sessionDateFilter
        }
      }),
      prisma.action.count({
        where: {
          iauId: { in: iauIds },
          ...generalDateFilter
        }
      }),
      prisma.applicationError.count({
        where: {
          iauId: { in: iauIds },
          ...generalDateFilter
        }
      }),
      prisma.userFeedback.count({
        where: {
          iauId: { in: iauIds },
          ...generalDateFilter
        }
      })
    ]);
    
    // Get sessions for duration and completion calculations
    const appSessions = await prisma.session.findMany({
      where: {
        iauId: { in: iauIds },
        ...sessionDateFilter
      },
      select: {
        sessionStart: true,
        sessionEnd: true,
        applicationErrors: {
          select: { id: true }
        }
      }
    });
    
    // Calculate statistics
    const totalSessions = appSessions.length;
    const completedSessions = appSessions.filter(s => s.sessionEnd).length;
    const sessionsWithErrors = appSessions.filter(s => s.applicationErrors.length > 0).length;
    
    const avgDuration = completedSessions > 0
      ? appSessions
          .filter(s => s.sessionEnd)
          .reduce((sum, s) => sum + (new Date(s.sessionEnd) - new Date(s.sessionStart)), 0) / completedSessions
      : 0;
    
    const completionRate = totalSessions > 0 ? (completedSessions / totalSessions * 100) : 0;
    const errorRate = totalSessions > 0 ? (sessionsWithErrors / totalSessions * 100) : 0;
    
    // Generate trend data (last 7 days within the date range)
    const trendDays = Math.min(7, from && to ? Math.ceil((new Date(to) - new Date(from)) / (1000 * 60 * 60 * 24)) : 7);
    const endDate = to ? new Date(to) : new Date();
    const startDate = from ? new Date(from) : new Date(Date.now() - (trendDays - 1) * 24 * 60 * 60 * 1000);
    
    const sessionTrend = [];
    const errorTrend = [];
    
    for (let i = 0; i < trendDays; i++) {
      const dayStart = new Date(startDate.getTime() + i * 24 * 60 * 60 * 1000);
      const dayEnd = new Date(dayStart);
      dayEnd.setHours(23, 59, 59, 999);
      
      const [daySessions, dayErrors] = await Promise.all([
        prisma.session.count({
          where: {
            iauId: { in: iauIds },
            sessionStart: {
              gte: dayStart,
              lte: dayEnd
            }
          }
        }),
        prisma.applicationError.count({
          where: {
            iauId: { in: iauIds },
            timestamp: {
              gte: dayStart,
              lte: dayEnd
            }
          }
        })
      ]);
      
      sessionTrend.push({
        date: dayStart.toISOString().split('T')[0],
        sessions: daySessions
      });
      
      errorTrend.push({
        date: dayStart.toISOString().split('T')[0],
        errors: dayErrors
      });
    }
    
    const userCount = iauCombinations.filter(iau => iau.userId).length;
    
    const response = {
      success: true,
      data: {
        app: {
          id: app.id,
          name: app.appName,
          total_identities: app._count.iauCombinations,
          total_users: userCount
        },
        statistics: {
          sessions_count: sessionCount,
          actions_count: actionCount,
          errors_count: errorCount,
          feedback_count: feedbackCount,
          avg_session_duration: Math.round(avgDuration),
          completion_rate: parseFloat(completionRate.toFixed(2)),
          error_rate: parseFloat(errorRate.toFixed(2))
        },
        trends: {
          session_trend: sessionTrend,
          error_trend: errorTrend
        },
        date_range: { from, to }
      }
    };
    
    res.json(response);
  } catch (error) {
    next(error);
  }
});

/**
 * GET /api/v1/dashboard/analytics/apps/:appId/sessions
 * 
 * Get app-specific session analytics with date filtering
 */
router.get('/apps/:appId/sessions', async (req, res, next) => {
  try {
    const { appId } = req.params;
    const { from, to, page = 1, limit = 20 } = req.query;
    
    if (process.env.NODE_ENV === 'development') {
      console.log(`📊 Dashboard app session analytics requested by: ${req.user?.email}, appId: ${appId}`);
    }
    
    // Parse date parameters
    const sessionDateFilter = {};
    
    if (from || to) {
      sessionDateFilter.sessionStart = {};
      if (from) {
        const startDate = new Date(from);
        startDate.setUTCHours(0, 0, 0, 0);
        sessionDateFilter.sessionStart.gte = startDate;
      }
      if (to) {
        const endDate = new Date(to);
        endDate.setUTCHours(23, 59, 59, 999);
        sessionDateFilter.sessionStart.lte = endDate;
      }
    }
    
    // Get IAU combinations for this app
    const iauCombinations = await prisma.iauCombination.findMany({
      where: { appId },
      select: { id: true }
    });
    
    const iauIds = iauCombinations.map(iau => iau.id);
    
    if (iauIds.length === 0) {
      return res.json({
        success: true,
        data: {
          sessions: [],
          pagination: {
            page: parseInt(page),
            limit: parseInt(limit),
            total: 0,
            total_pages: 0
          },
          statistics: {
            total_sessions: 0,
            completed_sessions: 0,
            active_sessions: 0,
            avg_duration: 0,
            sessions_with_errors: 0,
            total_actions: 0
          },
          date_range: { from, to }
        }
      });
    }
    
    // Get total count for pagination
    const totalSessions = await prisma.session.count({
      where: {
        iauId: { in: iauIds },
        ...sessionDateFilter
      }
    });
    
    // Calculate pagination
    const pageNum = parseInt(page);
    const limitNum = parseInt(limit);
    const totalPages = Math.ceil(totalSessions / limitNum);
    const offset = (pageNum - 1) * limitNum;
    
    // Get sessions with details
    const sessions = await prisma.session.findMany({
      where: {
        iauId: { in: iauIds },
        ...sessionDateFilter
      },
      include: {
        iauCombination: {
          include: {
            app: {
              select: { appName: true }
            },
            identity: {
              select: { hardwareSignature: true }
            },
            user: {
              select: { externalId: true }
            }
          }
        },
        actions: {
          select: { id: true }
        },
        applicationErrors: {
          select: { id: true }
        },
        userFeedback: {
          select: { id: true }
        }
      },
      orderBy: { sessionStart: 'desc' },
      skip: offset,
      take: limitNum
    });
    
    // Process sessions data
    const processedSessions = sessions.map(session => {
      const duration = session.sessionEnd 
        ? new Date(session.sessionEnd) - new Date(session.sessionStart)
        : null;
      
      return {
        id: session.id,
        app_name: session.iauCombination.app.appName,
        app_version: session.appVersion,
        identity_id: session.iauCombination.identity.hardwareSignature.substring(0, 12),
        user_id: session.iauCombination.user?.externalId || null,
        started: session.sessionStart,
        ended: session.sessionEnd,
        duration_ms: duration,
        status: session.sessionEnd ? 'completed' : 'active',
        statistics: {
          actions_count: session.actions.length,
          errors_count: session.applicationErrors.length,
          feedback_count: session.userFeedback.length
        }
      };
    });
    
    // Calculate overall statistics
    const allSessionsData = await prisma.session.findMany({
      where: {
        iauId: { in: iauIds },
        ...sessionDateFilter
      },
      select: {
        sessionStart: true,
        sessionEnd: true,
        actions: {
          select: { id: true }
        },
        applicationErrors: {
          select: { id: true }
        }
      }
    });
    
    const completedSessions = allSessionsData.filter(s => s.sessionEnd);
    const activeSessions = allSessionsData.filter(s => !s.sessionEnd);
    const sessionsWithErrors = allSessionsData.filter(s => s.applicationErrors.length > 0);
    
    const avgDuration = completedSessions.length > 0
      ? completedSessions.reduce((sum, s) => sum + (new Date(s.sessionEnd) - new Date(s.sessionStart)), 0) / completedSessions.length
      : 0;
    
    const totalActions = allSessionsData.reduce((sum, s) => sum + s.actions.length, 0);
    
    const response = {
      success: true,
      data: {
        sessions: processedSessions,
        pagination: {
          page: pageNum,
          limit: limitNum,
          total: totalSessions,
          total_pages: totalPages
        },
        statistics: {
          total_sessions: totalSessions,
          completed_sessions: completedSessions.length,
          active_sessions: activeSessions.length,
          avg_duration: Math.round(avgDuration),
          sessions_with_errors: sessionsWithErrors.length,
          total_actions: totalActions
        },
        date_range: { from, to }
      }
    };
    
    res.json(response);
  } catch (error) {
    next(error);
  }
});

/**
 * GET /api/v1/dashboard/analytics/apps/:appId/actions
 * 
 * Get app-specific action analytics with date filtering
 */
router.get('/apps/:appId/actions', async (req, res, next) => {
  try {
    const { appId } = req.params;
    const { from, to } = req.query;
    
    if (process.env.NODE_ENV === 'development') {
      console.log(`📊 Dashboard app action analytics requested by: ${req.user?.email}, appId: ${appId}`);
    }
    
    // Parse date parameters
    const dateFilter = {};
    
    if (from || to) {
      dateFilter.timestamp = {};
      if (from) {
        const startDate = new Date(from);
        startDate.setUTCHours(0, 0, 0, 0);
        dateFilter.timestamp.gte = startDate;
      }
      if (to) {
        const endDate = new Date(to);
        endDate.setUTCHours(23, 59, 59, 999);
        dateFilter.timestamp.lte = endDate;
      }
    }
    
    // Get IAU combinations for this app
    const iauCombinations = await prisma.iauCombination.findMany({
      where: { appId },
      select: { id: true }
    });
    
    const iauIds = iauCombinations.map(iau => iau.id);
    
    if (process.env.NODE_ENV === 'development') {
      console.log(`🔍 Found ${iauCombinations.length} IAU combinations for app ${appId}`);
      console.log(`🔍 IAU IDs: ${iauIds.slice(0, 5).join(', ')}${iauIds.length > 5 ? '...' : ''}`);
    }
    
    if (iauIds.length === 0) {
      return res.json({
        success: true,
        data: {
          total_actions: 0,
          average_actions_per_session: 0,
          category_distribution: [],
          data_type_distribution: [],
          hourly_distribution: [],
          daily_trend: [],
          date_range: { from, to }
        }
      });
    }
    
    // Get total action count
    if (process.env.NODE_ENV === 'development') {
      console.log(`🔍 Date filter: ${JSON.stringify(dateFilter)}`);
    }
    
    const totalActions = await prisma.action.count({
      where: {
        iauId: { in: iauIds },
        ...dateFilter
      }
    });
    
    if (process.env.NODE_ENV === 'development') {
      console.log(`🔍 Total actions found: ${totalActions}`);
    }
    
    // Get session count to calculate average actions per session
    const sessionCount = await prisma.session.count({
      where: {
        iauId: { in: iauIds },
        sessionStart: dateFilter.timestamp ? {
          gte: dateFilter.timestamp.gte,
          lte: dateFilter.timestamp.lte
        } : undefined
      }
    });
    
    // Get category distribution
    const categoryResults = await prisma.action.groupBy({
      by: ['category', 'subcategory'],
      where: {
        iauId: { in: iauIds },
        ...dateFilter
      },
      _count: true,
      orderBy: {
        category: 'asc'
      }
    });
    
    const categoryDistribution = categoryResults.map(result => ({
      category: result.category,
      subcategory: result.subcategory,
      count: result._count
    }));
    
    // Get data type distribution
    const dataTypeResults = await prisma.action.groupBy({
      by: ['dataType'],
      where: {
        iauId: { in: iauIds },
        ...dateFilter
      },
      _count: true,
      orderBy: {
        dataType: 'asc'
      }
    });
    
    const dataTypeDistribution = dataTypeResults.map(result => ({
      data_type: result.dataType,
      count: result._count
    }));
    
    // Get hourly distribution
    const actions = await prisma.action.findMany({
      where: {
        iauId: { in: iauIds },
        ...dateFilter
      },
      select: {
        timestamp: true
      }
    });
    
    const hourlyStats = Array.from({ length: 24 }, (_, hour) => ({ hour, count: 0 }));
    actions.forEach(action => {
      const hour = new Date(action.timestamp).getHours();
      hourlyStats[hour].count++;
    });
    
    const hourlyDistribution = hourlyStats;
    
    // Get daily trend (last 7 days within the date range)
    const trendDays = Math.min(7, from && to ? Math.ceil((new Date(to) - new Date(from)) / (1000 * 60 * 60 * 24)) : 7);
    const endDate = to ? new Date(to) : new Date();
    const startDate = from ? new Date(from) : new Date(Date.now() - (trendDays - 1) * 24 * 60 * 60 * 1000);
    
    const dailyTrend = [];
    
    for (let i = 0; i < trendDays; i++) {
      const dayStart = new Date(startDate.getTime() + i * 24 * 60 * 60 * 1000);
      const dayEnd = new Date(dayStart);
      dayEnd.setHours(23, 59, 59, 999);
      
      const dayActions = await prisma.action.count({
        where: {
          iauId: { in: iauIds },
          timestamp: {
            gte: dayStart,
            lte: dayEnd
          }
        }
      });
      
      dailyTrend.push({
        date: dayStart.toISOString().split('T')[0],
        actions: dayActions
      });
    }
    
    const response = {
      success: true,
      data: {
        total_actions: totalActions,
        average_actions_per_session: sessionCount > 0 ? parseFloat((totalActions / sessionCount).toFixed(2)) : 0,
        category_distribution: categoryDistribution,
        data_type_distribution: dataTypeDistribution,
        hourly_distribution: hourlyDistribution,
        daily_trend: dailyTrend,
        date_range: { from, to }
      }
    };
    
    res.json(response);
  } catch (error) {
    next(error);
  }
});

/**
 * GET /api/v1/dashboard/analytics/actions/flow/:sessionId
 * 
 * Get action flow for a specific session
 */
router.get('/actions/flow/:sessionId', async (req, res, next) => {
  try {
    const { sessionId } = req.params;
    
    if (process.env.NODE_ENV === 'development') {
      console.log(`📊 Dashboard action flow requested by: ${req.user?.email}, sessionId: ${sessionId}`);
    }
    
    // Get session details
    const session = await prisma.session.findUnique({
      where: { id: sessionId },
      include: {
        iauCombination: {
          include: {
            app: {
              select: { id: true, appName: true }
            },
            identity: {
              select: { hardwareSignature: true }
            },
            user: {
              select: { externalId: true }
            }
          }
        }
      }
    });
    
    if (!session) {
      return res.status(404).json({
        success: false,
        error: 'Session not found'
      });
    }
    
    // Get all events for this session (actions, errors, feedback) ordered by timestamp
    const [actions, errors, feedback] = await Promise.all([
      prisma.action.findMany({
        where: { sessionId },
        select: {
          id: true,
          timestamp: true,
          category: true,
          subcategory: true,
          dataType: true,
          dataValue: true,
          dataDescription: true
        },
        orderBy: { timestamp: 'asc' }
      }),
      prisma.applicationError.findMany({
        where: { sessionId },
        select: {
          id: true,
          timestamp: true,
          errorDescription: true,
          supportingData: true
        },
        orderBy: { timestamp: 'asc' }
      }),
      prisma.userFeedback.findMany({
        where: { sessionId },
        select: {
          id: true,
          timestamp: true,
          category: true,
          description: true
        },
        orderBy: { timestamp: 'asc' }
      })
    ]);
    
    // Combine all events and sort by timestamp
    const allEvents = [
      ...actions.map(action => ({
        id: action.id,
        type: 'action',
        timestamp: action.timestamp,
        category: action.category,
        subcategory: action.subcategory,
        description: action.dataDescription || `${action.category}${action.subcategory ? `/${action.subcategory}` : ''}`,
        data: {
          type: action.dataType,
          value: action.dataValue
        }
      })),
      ...errors.map(error => ({
        id: error.id,
        type: 'error',
        timestamp: error.timestamp,
        description: error.errorDescription,
        has_details: !!error.supportingData
      })),
      ...feedback.map(fb => ({
        id: fb.id,
        type: 'feedback',
        timestamp: fb.timestamp,
        category: fb.category,
        description: fb.description
      }))
    ].sort((a, b) => new Date(a.timestamp) - new Date(b.timestamp));
    
    // Calculate timing between events
    const sessionStartTime = new Date(session.sessionStart);
    const sessionEndTime = session.sessionEnd ? new Date(session.sessionEnd) : new Date();
    const sessionDuration = sessionEndTime - sessionStartTime;
    
    const eventFlow = allEvents.map((event, index) => {
      const eventTime = new Date(event.timestamp);
      const timeSinceStart = eventTime - sessionStartTime;
      const timeSincePrevious = index > 0 
        ? eventTime - new Date(allEvents[index - 1].timestamp)
        : 0;
      
      return {
        ...event,
        sequence_number: index + 1,
        time_since_start_ms: timeSinceStart,
        time_since_previous_ms: timeSincePrevious,
        relative_position: sessionDuration > 0 ? (timeSinceStart / sessionDuration) : 0
      };
    });
    
    // Generate summary statistics
    const actionCount = actions.length;
    const errorCount = errors.length;
    const feedbackCount = feedback.length;
    
    const avgTimeBetweenEvents = allEvents.length > 1 
      ? sessionDuration / (allEvents.length - 1) 
      : 0;
    
    // Identify patterns
    const categoryFrequency = {};
    actions.forEach(action => {
      const key = action.subcategory ? `${action.category}/${action.subcategory}` : action.category;
      categoryFrequency[key] = (categoryFrequency[key] || 0) + 1;
    });
    
    const mostFrequentCategory = Object.entries(categoryFrequency)
      .sort(([,a], [,b]) => b - a)[0];
    
    const response = {
      success: true,
      data: {
        session: {
          id: session.id,
          app_id: session.iauCombination.app.id,
          app_name: session.iauCombination.app.appName,
          app_version: session.appVersion,
          identity_id: session.iauCombination.identity.hardwareSignature.substring(0, 12),
          user_id: session.iauCombination.user?.externalId || null,
          started: session.sessionStart,
          ended: session.sessionEnd,
          duration_ms: sessionDuration,
          status: session.sessionEnd ? 'completed' : 'active'
        },
        event_flow: eventFlow,
        summary: {
          total_events: allEvents.length,
          actions_count: actionCount,
          errors_count: errorCount,
          feedback_count: feedbackCount,
          session_duration_ms: sessionDuration,
          avg_time_between_events_ms: Math.round(avgTimeBetweenEvents),
          most_frequent_category: mostFrequentCategory ? {
            category: mostFrequentCategory[0],
            count: mostFrequentCategory[1]
          } : null
        },
        patterns: {
          category_frequency: categoryFrequency,
          has_errors: errorCount > 0,
          has_feedback: feedbackCount > 0,
          event_density: allEvents.length > 0 && sessionDuration > 0 
            ? (allEvents.length / (sessionDuration / 60000)) // events per minute
            : 0
        }
      }
    };
    
    res.json(response);
  } catch (error) {
    next(error);
  }
});

/**
 * GET /api/v1/dashboard/analytics/identities
 * 
 * Get list of all identities with their statistics
 */
router.get('/identities', async (req, res, next) => {
  try {
    if (process.env.NODE_ENV === 'development') {
      console.log(`📊 Dashboard identities analytics requested by: ${req.user?.email}`);
    }
    
    // Parse date parameters
    const { from, to } = req.query;
    const sessionDateFilter = {};
    const generalDateFilter = {};
    
    if (from || to) {
      sessionDateFilter.sessionStart = {};
      generalDateFilter.timestamp = {};
      
      if (from) {
        const startDate = new Date(from);
        startDate.setUTCHours(0, 0, 0, 0);
        sessionDateFilter.sessionStart.gte = startDate;
        generalDateFilter.timestamp.gte = startDate;
      }
      if (to) {
        const endDate = new Date(to);
        endDate.setUTCHours(23, 59, 59, 999);
        sessionDateFilter.sessionStart.lte = endDate;
        generalDateFilter.timestamp.lte = endDate;
      }
    }
    
    // Get all identities with their IAU combinations
    const identities = await prisma.identity.findMany({
      include: {
        iauCombinations: {
          include: {
            app: {
              select: {
                id: true,
                appName: true
              }
            },
            user: {
              select: {
                id: true,
                externalId: true
              }
            },
            _count: {
              select: {
                sessions: true,
                actions: true,
                applicationErrors: true
              }
            }
          }
        }
      },
      orderBy: {
        createdAt: 'desc'
      }
    });
    
    // Process each identity to calculate statistics
    const identitiesWithStats = await Promise.all(identities.map(async (identity) => {
      const iauIds = identity.iauCombinations.map(iau => iau.id);
      
      // Get sessions for this identity in date range
      const sessions = await prisma.session.findMany({
        where: {
          iauId: { in: iauIds },
          ...sessionDateFilter
        },
        select: {
          sessionStart: true,
          sessionEnd: true
        },
        orderBy: {
          sessionStart: 'desc'
        },
        take: 1
      });
      
      const latestActivity = sessions.length > 0 ? sessions[0].sessionStart : identity.createdAt;
      
      // Count totals
      const [totalSessions, totalActions, totalErrors] = await Promise.all([
        prisma.session.count({
          where: {
            iauId: { in: iauIds },
            ...sessionDateFilter
          }
        }),
        prisma.action.count({
          where: {
            iauId: { in: iauIds },
            ...generalDateFilter
          }
        }),
        prisma.applicationError.count({
          where: {
            iauId: { in: iauIds },
            ...generalDateFilter
          }
        })
      ]);
      
      // Get unique apps used
      const appsUsed = [...new Set(identity.iauCombinations.map(iau => iau.app.appName))];
      const usersAssociated = [...new Set(identity.iauCombinations.filter(iau => iau.user).map(iau => iau.user.externalId))];
      
      return {
        id: identity.id,
        hardware_signature: identity.hardwareSignature.substring(0, 12) + '...',
        created_at: identity.createdAt,
        latest_activity: latestActivity,
        statistics: {
          total_sessions: totalSessions,
          total_actions: totalActions,
          total_errors: totalErrors,
          apps_used: appsUsed.length,
          apps_list: appsUsed,
          users_associated: usersAssociated.length,
          users_list: usersAssociated
        }
      };
    }));
    
    const response = {
      success: true,
      data: {
        identities: identitiesWithStats,
        total: identitiesWithStats.length,
        date_range: { from, to }
      }
    };
    
    res.json(response);
  } catch (error) {
    next(error);
  }
});

/**
 * GET /api/v1/dashboard/analytics/identities/:identityId
 * 
 * Get detailed analytics for a specific identity
 */
router.get('/identities/:identityId', async (req, res, next) => {
  try {
    const { identityId } = req.params;
    const { from, to } = req.query;
    
    if (process.env.NODE_ENV === 'development') {
      console.log(`📊 Identity detail requested for: ${identityId} by ${req.user?.email}`);
    }
    
    // Date filter for sessions
    const sessionDateFilter = {};
    if (from || to) {
      sessionDateFilter.sessionStart = {};
      if (from) {
        const startDate = new Date(from);
        startDate.setUTCHours(0, 0, 0, 0);
        sessionDateFilter.sessionStart.gte = startDate;
      }
      if (to) {
        const endDate = new Date(to);
        endDate.setUTCHours(23, 59, 59, 999);
        sessionDateFilter.sessionStart.lte = endDate;
      }
    }
    
    // Date filter for actions
    const actionDateFilter = {};
    if (from || to) {
      actionDateFilter.timestamp = {};
      if (from) {
        const startDate = new Date(from);
        startDate.setUTCHours(0, 0, 0, 0);
        actionDateFilter.timestamp.gte = startDate;
      }
      if (to) {
        const endDate = new Date(to);
        endDate.setUTCHours(23, 59, 59, 999);
        actionDateFilter.timestamp.lte = endDate;
      }
    }
    
    // Get identity with its IAU combinations and related data
    // Support UUID, full hardware signatures, and partial hardware signatures
    let identity;
    
    // First try UUID match (most common from the identity list)
    identity = await prisma.identity.findUnique({
      where: { id: identityId },
      include: {
        iauCombinations: {
          include: {
            app: true,
            user: true,
            sessions: {
              where: sessionDateFilter,
              orderBy: { sessionStart: 'desc' },
              select: {
                id: true,
                sessionStart: true,
                sessionEnd: true,
                appVersion: true,
                actions: {
                  select: { id: true }
                }
              }
            },
            actions: {
              where: actionDateFilter,
              select: { id: true }
            }
          }
        }
      }
    });
    
    // If no UUID match found, try exact hardware signature match
    if (!identity) {
      identity = await prisma.identity.findUnique({
        where: { hardwareSignature: identityId },
        include: {
          iauCombinations: {
            include: {
              app: true,
              user: true,
              sessions: {
                where: sessionDateFilter,
                orderBy: { sessionStart: 'desc' },
                select: {
                  id: true,
                  sessionStart: true,
                  sessionEnd: true,
                  appVersion: true,
                  actions: {
                    select: { id: true }
                  },
                  applicationErrors: {
                    select: { id: true }
                  }
                }
              },
              actions: {
                where: actionDateFilter,
                select: { id: true }
              }
            }
          }
        }
      });
    }

    // If still no match found, try to find by partial hardware signature (starts with)
    if (!identity) {
      const identities = await prisma.identity.findMany({
        where: {
          hardwareSignature: {
            startsWith: identityId
          }
        },
        include: {
          iauCombinations: {
            include: {
              app: true,
              user: true,
              sessions: {
                where: sessionDateFilter,
                orderBy: { sessionStart: 'desc' },
                select: {
                  id: true,
                  sessionStart: true,
                  sessionEnd: true,
                  appVersion: true,
                  actions: {
                    select: { id: true }
                  },
                  applicationErrors: {
                    select: { id: true }
                  }
                }
              },
              actions: {
                where: actionDateFilter,
                select: { id: true }
              }
            }
          }
        }
      });
      
      // Use the first match if any found
      if (identities.length > 0) {
        identity = identities[0];
        
        if (process.env.NODE_ENV === 'development') {
          console.log(`📊 Found identity by partial signature: ${identity.hardwareSignature.substring(0, 12)}...`);
        }
      }
    }
    
    if (!identity) {
      return res.status(404).json({
        success: false,
        error: 'Identity not found'
      });
    }
    
    // Calculate overall statistics
    const uniqueApps = new Set(identity.iauCombinations.map(iau => iau.appId));
    const allSessions = identity.iauCombinations.flatMap(iau => iau.sessions);
    const totalSessions = allSessions.length;
    const lastSession = allSessions.length > 0 ? allSessions[0] : null;
    
    // Process per-app statistics
    const appStats = {};
    
    // Use Promise.all to handle async operations properly
    await Promise.all(identity.iauCombinations.map(async (iau) => {
      const appId = iau.appId;
      const appName = iau.app.appName;
      
      if (!appStats[appId]) {
        appStats[appId] = {
          id: appId,
          name: appName,
          totalSessions: 0,
          totalActions: 0,
          totalErrors: 0,
          lastSessionDate: null,
          lastSessionId: null,
          lastSessionActions: 0,
          lastSessionErrors: 0
        };
      }
      
      // Add sessions for this IAU
      appStats[appId].totalSessions += iau.sessions.length;
      
      // Track total actions for this IAU
      appStats[appId].totalActions += iau.actions.length;
      
      // Count total errors for this IAU from application_errors table
      const iauApplicationErrors = await prisma.applicationError.count({
        where: {
          iauId: iau.id,
          ...actionDateFilter
        }
      });
      appStats[appId].totalErrors += iauApplicationErrors;
      
      if (process.env.NODE_ENV === 'development') {
        console.log(`   IAU ${iau.id} for app ${appName}: ${iauApplicationErrors} errors`);
      }
      
      // Find the most recent session for this app
      if (iau.sessions.length > 0) {
        const latestSession = iau.sessions[0]; // Already ordered by desc
        if (!appStats[appId].lastSessionDate || 
            new Date(latestSession.sessionStart) > new Date(appStats[appId].lastSessionDate)) {
          appStats[appId].lastSessionDate = latestSession.sessionStart;
          appStats[appId].lastSessionId = latestSession.id;
          appStats[appId].lastSessionActions = latestSession.actions.length;
          appStats[appId].lastSessionErrors = latestSession.applicationErrors?.length || 0;
        }
      }
    }));
    
    // Convert app stats to array
    const appsArray = Object.values(appStats).sort((a, b) => {
      // Sort by last session date (most recent first)
      if (!a.lastSessionDate) return 1;
      if (!b.lastSessionDate) return -1;
      return new Date(b.lastSessionDate) - new Date(a.lastSessionDate);
    });
    
    // Debug logging for the processed app stats
    if (process.env.NODE_ENV === 'development') {
      console.log(`📋 Processed ${appsArray.length} apps for identity:`, identityId);
      appsArray.forEach((app, index) => {
        console.log(`   App ${index}: ${app.name}`, {
          totalSessions: app.totalSessions,
          lastSessionId: app.lastSessionId,
          lastSessionDate: app.lastSessionDate,
          totalActions: app.totalActions,
          totalErrors: app.totalErrors,
          lastSessionActions: app.lastSessionActions,
          lastSessionErrors: app.lastSessionErrors
        });
      });
    }
    
    const response = {
      success: true,
      data: {
        identity: {
          id: identity.hardwareSignature,
          createdAt: identity.createdAt
        },
        statistics: {
          totalApps: uniqueApps.size,
          totalSessions: totalSessions,
          lastSessionDate: lastSession ? lastSession.sessionStart : null
        },
        apps: appsArray
      }
    };
    
    res.json(response);
  } catch (error) {
    console.error('Error fetching identity details:', error);
    next(error);
  }
});

// GET /dashboard/analytics/errors - Get application errors list
router.get('/errors', async (req, res, next) => {
  try {
    const { page = 1, limit = 50, from, to, app_id } = req.query;
    const offset = (page - 1) * parseInt(limit);

    if (process.env.NODE_ENV === 'development') {
      console.log(`📊 Dashboard errors requested by: ${req.user?.email || 'Unknown'}`);
    }

    // Build date filter
    let dateFilter = {};
    if (from || to) {
      dateFilter.timestamp = {};
      if (from) {
        const startDate = new Date(from);
        startDate.setUTCHours(0, 0, 0, 0);
        dateFilter.timestamp.gte = startDate;
      }
      if (to) {
        const endDate = new Date(to);
        endDate.setUTCHours(23, 59, 59, 999);
        dateFilter.timestamp.lte = endDate;
      }
    }

    // Build app filter
    let appFilter = {};
    if (app_id) {
      appFilter = {
        iauCombination: {
          appId: app_id
        }
      };
    }

    // Get errors with pagination
    const [errors, total] = await Promise.all([
      prisma.applicationError.findMany({
        where: {
          ...dateFilter,
          ...appFilter
        },
        include: {
          iauCombination: {
            include: {
              app: {
                select: { appName: true }
              },
              user: {
                select: { id: true, externalId: true }
              },
              identity: {
                select: { hardwareSignature: true }
              }
            }
          },
          session: {
            select: { id: true, sessionStart: true }
          }
        },
        orderBy: { timestamp: 'desc' },
        skip: offset,
        take: parseInt(limit)
      }),
      prisma.applicationError.count({
        where: {
          ...dateFilter,
          ...appFilter
        }
      })
    ]);

    // Format errors for frontend
    const formattedErrors = errors.map(error => ({
      id: error.id,
      description: error.errorDescription,
      category: 'Error', // Static value since no category in table
      subcategory: null, // Not available in this table
      timestamp: error.timestamp,
      has_supporting_data: !!(error.supportingData),
      app_name: error.iauCombination.app.appName,
      user_id: error.iauCombination.user?.externalId || null,
      identity_signature: error.iauCombination.identity.hardwareSignature.substring(0, 12),
      session_id: error.session?.id,
      session_start: error.session?.sessionStart
    }));

    res.json({
      success: true,
      data: {
        errors: formattedErrors,
        pagination: {
          page: parseInt(page),
          limit: parseInt(limit),
          total,
          pages: Math.ceil(total / parseInt(limit))
        }
      }
    });

  } catch (error) {
    console.error('Error fetching errors:', error);
    next(error);
  }
});

// GET /dashboard/analytics/feedback - Get user feedback list  
router.get('/feedback', async (req, res, next) => {
  try {
    const { page = 1, limit = 50, from, to, app_id } = req.query;
    const offset = (page - 1) * parseInt(limit);

    if (process.env.NODE_ENV === 'development') {
      console.log(`📊 Dashboard feedback requested by: ${req.user?.email || 'Unknown'}`);
    }

    // Build date filter
    let dateFilter = {};
    if (from || to) {
      dateFilter.timestamp = {};
      if (from) {
        const startDate = new Date(from);
        startDate.setUTCHours(0, 0, 0, 0);
        dateFilter.timestamp.gte = startDate;
      }
      if (to) {
        const endDate = new Date(to);
        endDate.setUTCHours(23, 59, 59, 999);
        dateFilter.timestamp.lte = endDate;
      }
    }

    // Build app filter
    let appFilter = {};
    if (app_id) {
      appFilter = {
        iauCombination: {
          appId: app_id
        }
      };
    }

    // Get feedback with pagination
    const [feedback, total] = await Promise.all([
      prisma.userFeedback.findMany({
        where: {
          ...dateFilter,
          ...appFilter
        },
        include: {
          iauCombination: {
            include: {
              app: {
                select: { appName: true }
              },
              user: {
                select: { id: true, externalId: true }
              },
              identity: {
                select: { hardwareSignature: true }
              }
            }
          },
          session: {
            select: { id: true, sessionStart: true }
          }
        },
        orderBy: { timestamp: 'desc' },
        skip: offset,
        take: parseInt(limit)
      }),
      prisma.userFeedback.count({
        where: {
          ...dateFilter,
          ...appFilter
        }
      })
    ]);

    // Format feedback for frontend
    const formattedFeedback = feedback.map(item => ({
      id: item.id,
      description: item.description,
      category: item.category,
      subcategory: item.subcategory,
      timestamp: item.timestamp,
      app_name: item.iauCombination.app.appName,
      user_id: item.iauCombination.user?.externalId || null,
      identity_signature: item.iauCombination.identity.hardwareSignature.substring(0, 12),
      session_id: item.session?.id,
      session_start: item.session?.sessionStart
    }));

    res.json({
      success: true,
      data: {
        feedback: formattedFeedback,
        pagination: {
          page: parseInt(page),
          limit: parseInt(limit),
          total,
          pages: Math.ceil(total / parseInt(limit))
        }
      }
    });

  } catch (error) {
    console.error('Error fetching feedback:', error);
    next(error);
  }
});

module.exports = router;