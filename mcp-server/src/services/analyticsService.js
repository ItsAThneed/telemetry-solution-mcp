import { Logger } from '../utils/logger.js';

/**
 * AnalyticsService - Handles all analytics queries and data processing for MCP tools
 * 
 * This service implements the four core MCP tools:
 * 1. query_app_analytics - Comprehensive app analytics
 * 2. query_user_behavior - User behavior analysis  
 * 3. generate_session_flow - Session flow analysis
 * 4. analyze_error_patterns - Error pattern analysis
 */
export class AnalyticsService {
  constructor(prismaService) {
    this.prismaService = prismaService;
    this.logger = new Logger('AnalyticsService');
  }

  /**
   * Get comprehensive analytics for a specific app
   * 
   * @param {string} appId - App UUID
   * @param {Object} dateRange - Start and end dates
   * @param {Array<string>} metrics - Optional specific metrics to include
   * @returns {Promise<Object>} Comprehensive app analytics
   */
  async getAppAnalytics(appId, dateRange, metrics = []) {
    this.logger.info('Querying app analytics', { appId, dateRange, metrics });
    
    const prisma = this.prismaService.getClient();
    const { start_date, end_date } = dateRange;

    try {
      // Validate app exists
      const app = await prisma.app.findUnique({
        where: { id: appId },
        select: { id: true, appName: true, createdAt: true }
      });

      if (!app) {
        throw new Error(`App with ID ${appId} not found`);
      }

      const analytics = {
        app: app,
        dateRange: { start_date, end_date },
        timestamp: new Date().toISOString()
      };

      // Get all metrics if none specified, or filter based on request
      const requestedMetrics = metrics.length > 0 ? metrics : ['sessions', 'actions', 'errors', 'users', 'versions', 'performance'];

      // Sessions analytics
      if (requestedMetrics.includes('sessions')) {
        analytics.sessions = await this.getAppSessionAnalytics(prisma, appId, start_date, end_date);
      }

      // Actions analytics
      if (requestedMetrics.includes('actions')) {
        analytics.actions = await this.getAppActionAnalytics(prisma, appId, start_date, end_date);
      }

      // Error analytics
      if (requestedMetrics.includes('errors')) {
        analytics.errors = await this.getAppErrorAnalytics(prisma, appId, start_date, end_date);
      }

      // Users analytics
      if (requestedMetrics.includes('users')) {
        analytics.users = await this.getAppUserAnalytics(prisma, appId, start_date, end_date);
      }

      // Version analytics
      if (requestedMetrics.includes('versions')) {
        analytics.versions = await this.getAppVersionAnalytics(prisma, appId, start_date, end_date);
      }

      // Performance analytics
      if (requestedMetrics.includes('performance')) {
        analytics.performance = await this.getAppPerformanceAnalytics(prisma, appId, start_date, end_date);
      }

      this.logger.info('App analytics query completed successfully', { appId, metricsCount: Object.keys(analytics).length - 3 });
      return analytics;

    } catch (error) {
      this.logger.error('Failed to get app analytics:', error);
      throw error;
    }
  }

  /**
   * Analyze user behavior patterns for a specific identity
   * 
   * @param {string} identityId - Identity UUID
   * @param {Object} dateRange - Start and end dates
   * @returns {Promise<Object>} User behavior analysis
   */
  async getUserBehavior(identityId, dateRange) {
    this.logger.info('Analyzing user behavior', { identityId, dateRange });
    
    const prisma = this.prismaService.getClient();
    const { start_date, end_date } = dateRange;

    try {
      // Validate identity exists - support both UUID and hardware signature
      let identity;
      let identityIdToUse;
      
      // Check if identityId is a UUID (contains hyphens) or hardware signature
      if (identityId.includes('-')) {
        // UUID format
        identity = await prisma.identity.findUnique({
          where: { id: identityId },
          select: { id: true, hardwareSignature: true, createdAt: true }
        });
        identityIdToUse = identityId;
      } else {
        // Hardware signature format
        identity = await prisma.identity.findUnique({
          where: { hardwareSignature: identityId },
          select: { id: true, hardwareSignature: true, createdAt: true }
        });
        identityIdToUse = identity?.id;
      }

      if (!identity) {
        throw new Error(`Identity with identifier ${identityId} not found`);
      }

      // Get all IAU combinations for this identity
      const iauCombinations = await prisma.iauCombination.findMany({
        where: { identityId: identityIdToUse },
        include: {
          app: { select: { id: true, appName: true } },
          user: { select: { externalId: true } }
        }
      });

      const behavior = {
        identity: identity,
        dateRange: { start_date, end_date },
        iauCombinations: iauCombinations.length,
        timestamp: new Date().toISOString()
      };

      // Session patterns
      behavior.sessionPatterns = await this.getUserSessionPatterns(prisma, identityIdToUse, start_date, end_date);

      // Action sequences
      behavior.actionSequences = await this.getUserActionSequences(prisma, identityIdToUse, start_date, end_date);

      // App usage patterns
      behavior.appUsage = await this.getUserAppUsage(prisma, identityIdToUse, start_date, end_date);

      // Error patterns
      behavior.errorPatterns = await this.getUserErrorPatterns(prisma, identityIdToUse, start_date, end_date);

      // Usage trends over time
      behavior.usageTrends = await this.getUserUsageTrends(prisma, identityIdToUse, start_date, end_date);

      // Add detailed app information for compatibility with dashboard
      behavior.detailedApps = await this.getDetailedAppUsage(prisma, identityIdToUse, start_date, end_date);

      this.logger.info('User behavior analysis completed successfully', { identityId });
      return behavior;

    } catch (error) {
      this.logger.error('Failed to analyze user behavior:', error);
      throw error;
    }
  }

  /**
   * Generate detailed session flow analysis
   * 
   * @param {string} sessionId - Session UUID
   * @returns {Promise<Object>} Session flow analysis
   */
  async getSessionFlow(sessionId) {
    this.logger.info('Generating session flow', { sessionId });
    
    const prisma = this.prismaService.getClient();

    try {
      // Get session details with related data
      const session = await prisma.session.findUnique({
        where: { id: sessionId },
        include: {
          iauCombination: {
            include: {
              identity: { select: { hardwareSignature: true } },
              app: { select: { appName: true } },
              user: { select: { externalId: true } }
            }
          }
        }
      });

      if (!session) {
        throw new Error(`Session with ID ${sessionId} not found`);
      }

      const flow = {
        session: {
          id: session.id,
          start: session.sessionStart,
          end: session.sessionEnd,
          duration: new Date(session.sessionEnd) - new Date(session.sessionStart),
          endReason: session.endReason,
          appVersion: session.appVersion
        },
        context: {
          app: session.iauCombination.app.appName,
          identity: session.iauCombination.identity.hardwareSignature.substring(0, 8) + '...',
          user: session.iauCombination.user?.externalId || 'anonymous'
        },
        timestamp: new Date().toISOString()
      };

      // Get all actions in chronological order
      const actions = await prisma.action.findMany({
        where: { sessionId },
        orderBy: { timestamp: 'asc' },
        select: {
          id: true,
          category: true,
          subcategory: true,
          dataType: true,
          dataValue: true,
          dataDescription: true,
          timestamp: true
        }
      });

      // Get all errors in chronological order
      const errors = await prisma.applicationError.findMany({
        where: { sessionId },
        orderBy: { timestamp: 'asc' },
        select: {
          id: true,
          errorDescription: true,
          supportingData: true,
          timestamp: true
        }
      });

      // Get user feedback
      const feedback = await prisma.userFeedback.findMany({
        where: { sessionId },
        orderBy: { timestamp: 'asc' },
        select: {
          id: true,
          category: true,
          description: true,
          timestamp: true
        }
      });

      // Create chronological timeline
      const timeline = [];

      // Add session start
      timeline.push({
        type: 'session_start',
        timestamp: session.sessionStart,
        data: { appVersion: session.appVersion }
      });

      // Add actions
      actions.forEach(action => {
        timeline.push({
          type: 'action',
          timestamp: action.timestamp,
          data: {
            category: action.category,
            subcategory: action.subcategory,
            dataType: action.dataType,
            dataValue: action.dataValue,
            dataDescription: action.dataDescription
          }
        });
      });

      // Add errors
      errors.forEach(error => {
        timeline.push({
          type: 'error',
          timestamp: error.timestamp,
          data: {
            errorDescription: error.errorDescription,
            supportingData: error.supportingData
          }
        });
      });

      // Add feedback
      feedback.forEach(fb => {
        timeline.push({
          type: 'feedback',
          timestamp: fb.timestamp,
          data: {
            category: fb.category,
            description: fb.description
          }
        });
      });

      // Add session end
      timeline.push({
        type: 'session_end',
        timestamp: session.sessionEnd,
        data: { endReason: session.endReason }
      });

      // Sort timeline by timestamp
      timeline.sort((a, b) => new Date(a.timestamp) - new Date(b.timestamp));

      flow.timeline = timeline;

      // Generate flow statistics
      flow.statistics = {
        totalActions: actions.length,
        totalErrors: errors.length,
        totalFeedback: feedback.length,
        actionCategories: this.aggregateByField(actions, 'category'),
        errorTypes: this.aggregateByField(errors, 'errorDescription'),
        averageTimeBetweenActions: this.calculateAverageInterval(actions.map(a => a.timestamp))
      };

      this.logger.info('Session flow analysis completed successfully', { 
        sessionId, 
        timelineEvents: timeline.length 
      });
      return flow;

    } catch (error) {
      this.logger.error('Failed to generate session flow:', error);
      throw error;
    }
  }

  /**
   * Analyze error patterns for an app
   * 
   * @param {string} appId - App UUID
   * @param {Object} dateRange - Start and end dates
   * @returns {Promise<Object>} Error pattern analysis
   */
  async getErrorPatterns(appId, dateRange) {
    this.logger.info('Analyzing error patterns', { appId, dateRange });
    
    const prisma = this.prismaService.getClient();
    const { start_date, end_date } = dateRange;

    try {
      // Validate app exists
      const app = await prisma.app.findUnique({
        where: { id: appId },
        select: { id: true, appName: true }
      });

      if (!app) {
        throw new Error(`App with ID ${appId} not found`);
      }

      const patterns = {
        app: app,
        dateRange: { start_date, end_date },
        timestamp: new Date().toISOString()
      };

      // Get all errors for the app in the date range
      const errors = await prisma.applicationError.findMany({
        where: {
          iauCombination: { appId },
          timestamp: {
            gte: new Date(start_date),
            lte: new Date(end_date)
          }
        },
        include: {
          session: {
            select: { appVersion: true, sessionStart: true }
          },
          iauCombination: {
            select: {
              identity: { select: { hardwareSignature: true } },
              user: { select: { externalId: true } }
            }
          }
        },
        orderBy: { timestamp: 'desc' }
      });

      // Error frequency analysis
      patterns.frequency = {
        totalErrors: errors.length,
        uniqueErrors: new Set(errors.map(e => e.errorDescription)).size,
        errorsPerDay: await this.getErrorsPerDay(prisma, appId, start_date, end_date),
        trend: await this.getErrorTrend(prisma, appId, start_date, end_date)
      };

      // Error type analysis
      patterns.errorTypes = this.analyzeErrorTypes(errors);

      // Version impact analysis
      patterns.versionImpact = this.analyzeVersionImpact(errors);

      // User impact analysis
      patterns.userImpact = this.analyzeUserImpact(errors);

      // Time-based patterns
      patterns.timePatterns = this.analyzeTimePatterns(errors);

      // Top errors with details
      patterns.topErrors = this.getTopErrors(errors, 10);

      // Recent critical errors
      patterns.recentCritical = errors.slice(0, 5).map(error => ({
        id: error.id,
        description: error.errorDescription,
        timestamp: error.timestamp,
        appVersion: error.session.appVersion,
        user: error.iauCombination.user?.externalId || 'anonymous'
      }));

      this.logger.info('Error pattern analysis completed successfully', { 
        appId, 
        totalErrors: errors.length 
      });
      return patterns;

    } catch (error) {
      this.logger.error('Failed to analyze error patterns:', error);
      throw error;
    }
  }

  // Helper methods for app analytics

  async getAppSessionAnalytics(prisma, appId, startDate, endDate) {
    const sessions = await prisma.session.findMany({
      where: {
        iauCombination: { appId },
        sessionStart: {
          gte: new Date(startDate),
          lte: new Date(endDate)
        }
      }
    });

    const totalSessions = sessions.length;
    const durations = sessions.map(s => new Date(s.sessionEnd) - new Date(s.sessionStart));
    const avgDuration = durations.reduce((sum, dur) => sum + dur, 0) / totalSessions || 0;

    return {
      totalSessions,
      averageDurationMs: avgDuration,
      endReasons: this.aggregateByField(sessions, 'endReason'),
      sessionsPerDay: await this.getSessionsPerDay(prisma, appId, startDate, endDate)
    };
  }

  async getAppActionAnalytics(prisma, appId, startDate, endDate) {
    const actions = await prisma.action.findMany({
      where: {
        iauCombination: { appId },
        timestamp: {
          gte: new Date(startDate),
          lte: new Date(endDate)
        }
      }
    });

    return {
      totalActions: actions.length,
      categories: this.aggregateByField(actions, 'category'),
      dataTypes: this.aggregateByField(actions, 'dataType'),
      actionsPerDay: await this.getActionsPerDay(prisma, appId, startDate, endDate)
    };
  }

  async getAppErrorAnalytics(prisma, appId, startDate, endDate) {
    const errors = await prisma.applicationError.findMany({
      where: {
        iauCombination: { appId },
        timestamp: {
          gte: new Date(startDate),
          lte: new Date(endDate)
        }
      }
    });

    return {
      totalErrors: errors.length,
      uniqueErrors: new Set(errors.map(e => e.errorDescription)).size,
      topErrors: this.getTopErrors(errors, 5),
      errorsPerDay: await this.getErrorsPerDay(prisma, appId, startDate, endDate)
    };
  }

  async getAppUserAnalytics(prisma, appId, startDate, endDate) {
    const iauCombinations = await prisma.iauCombination.findMany({
      where: { appId },
      include: {
        sessions: {
          where: {
            sessionStart: {
              gte: new Date(startDate),
              lte: new Date(endDate)
            }
          }
        }
      }
    });

    const activeIdentities = iauCombinations.filter(iau => iau.sessions.length > 0);
    const totalUsers = new Set(iauCombinations.filter(iau => iau.userId).map(iau => iau.userId)).size;
    const anonymousUsers = iauCombinations.filter(iau => !iau.userId).length;

    return {
      totalIdentities: iauCombinations.length,
      activeIdentities: activeIdentities.length,
      registeredUsers: totalUsers,
      anonymousUsers: anonymousUsers
    };
  }

  async getAppVersionAnalytics(prisma, appId, startDate, endDate) {
    const sessions = await prisma.session.findMany({
      where: {
        iauCombination: { appId },
        sessionStart: {
          gte: new Date(startDate),
          lte: new Date(endDate)
        }
      },
      select: { appVersion: true }
    });

    return {
      versions: this.aggregateByField(sessions, 'appVersion'),
      totalVersions: new Set(sessions.map(s => s.appVersion)).size
    };
  }

  async getAppPerformanceAnalytics(prisma, appId, startDate, endDate) {
    const sessions = await prisma.session.findMany({
      where: {
        iauCombination: { appId },
        sessionStart: {
          gte: new Date(startDate),
          lte: new Date(endDate)
        }
      }
    });

    const durations = sessions.map(s => new Date(s.sessionEnd) - new Date(s.sessionStart));
    
    return {
      averageSessionDuration: durations.reduce((sum, dur) => sum + dur, 0) / durations.length || 0,
      medianSessionDuration: this.calculateMedian(durations),
      shortSessions: durations.filter(d => d < 60000).length, // < 1 minute
      longSessions: durations.filter(d => d > 3600000).length // > 1 hour
    };
  }

  // Helper methods for user behavior analysis

  async getUserSessionPatterns(prisma, identityId, startDate, endDate) {
    const sessions = await prisma.session.findMany({
      where: {
        iauCombination: { identityId },
        sessionStart: {
          gte: new Date(startDate),
          lte: new Date(endDate)
        }
      },
      orderBy: { sessionStart: 'asc' }
    });

    const durations = sessions.map(s => new Date(s.sessionEnd) - new Date(s.sessionStart));
    
    return {
      totalSessions: sessions.length,
      averageDuration: durations.reduce((sum, dur) => sum + dur, 0) / durations.length || 0,
      sessionFrequency: this.calculateSessionFrequency(sessions),
      preferredTimes: this.analyzePreferredTimes(sessions)
    };
  }

  async getUserActionSequences(prisma, identityId, startDate, endDate) {
    const actions = await prisma.action.findMany({
      where: {
        iauCombination: { identityId },
        timestamp: {
          gte: new Date(startDate),
          lte: new Date(endDate)
        }
      },
      include: { session: { select: { id: true } } },
      orderBy: { timestamp: 'asc' }
    });

    return {
      totalActions: actions.length,
      commonSequences: this.identifyCommonSequences(actions),
      actionCategories: this.aggregateByField(actions, 'category')
    };
  }

  async getUserAppUsage(prisma, identityId, startDate, endDate) {
    const iauCombinations = await prisma.iauCombination.findMany({
      where: { identityId },
      include: {
        app: { select: { appName: true } },
        sessions: {
          where: {
            sessionStart: {
              gte: new Date(startDate),
              lte: new Date(endDate)
            }
          }
        }
      }
    });

    return iauCombinations.map(iau => ({
      appName: iau.app.appName,
      sessions: iau.sessions.length,
      totalTime: iau.sessions.reduce((sum, session) => 
        sum + (new Date(session.sessionEnd) - new Date(session.sessionStart)), 0
      )
    }));
  }

  async getUserErrorPatterns(prisma, identityId, startDate, endDate) {
    const errors = await prisma.applicationError.findMany({
      where: {
        iauCombination: { identityId },
        timestamp: {
          gte: new Date(startDate),
          lte: new Date(endDate)
        }
      }
    });

    return {
      totalErrors: errors.length,
      errorTypes: this.aggregateByField(errors, 'errorDescription'),
      errorFrequency: errors.length / Math.max(1, 
        (new Date(endDate) - new Date(startDate)) / (1000 * 60 * 60 * 24)
      )
    };
  }

  async getUserUsageTrends(prisma, identityId, startDate, endDate) {
    // Implementation for usage trends over time
    return {
      dailyActivity: await this.getDailyUserActivity(prisma, identityId, startDate, endDate),
      growthTrend: 'stable' // Simplified for now
    };
  }

  // Utility helper methods

  aggregateByField(items, field) {
    const counts = {};
    items.forEach(item => {
      const value = item[field] || 'unknown';
      counts[value] = (counts[value] || 0) + 1;
    });
    return counts;
  }

  calculateAverageInterval(timestamps) {
    if (timestamps.length < 2) return 0;
    
    const intervals = [];
    for (let i = 1; i < timestamps.length; i++) {
      intervals.push(new Date(timestamps[i]) - new Date(timestamps[i-1]));
    }
    
    return intervals.reduce((sum, interval) => sum + interval, 0) / intervals.length;
  }

  calculateMedian(numbers) {
    const sorted = numbers.sort((a, b) => a - b);
    const mid = Math.floor(sorted.length / 2);
    
    return sorted.length % 2 === 0
      ? (sorted[mid - 1] + sorted[mid]) / 2
      : sorted[mid];
  }

  getTopErrors(errors, limit = 5) {
    const errorCounts = this.aggregateByField(errors, 'errorDescription');
    const sortedErrors = Object.entries(errorCounts)
      .sort(([,a], [,b]) => b - a)
      .slice(0, limit);
    
    return sortedErrors.map(([error, count]) => ({ error, count }));
  }

  analyzeErrorTypes(errors) {
    // Categorize errors by type/pattern
    const categories = {
      runtime: 0,
      network: 0,
      validation: 0,
      other: 0
    };

    errors.forEach(error => {
      const desc = error.errorDescription.toLowerCase();
      if (desc.includes('runtime') || desc.includes('exception')) {
        categories.runtime++;
      } else if (desc.includes('network') || desc.includes('connection')) {
        categories.network++;
      } else if (desc.includes('validation') || desc.includes('invalid')) {
        categories.validation++;
      } else {
        categories.other++;
      }
    });

    return categories;
  }

  analyzeVersionImpact(errors) {
    const versionErrors = {};
    errors.forEach(error => {
      const version = error.session?.appVersion || 'unknown';
      versionErrors[version] = (versionErrors[version] || 0) + 1;
    });

    return versionErrors;
  }

  analyzeUserImpact(errors) {
    const userErrors = {};
    errors.forEach(error => {
      const userId = error.iauCombination.user?.externalId || 'anonymous';
      userErrors[userId] = (userErrors[userId] || 0) + 1;
    });

    return {
      totalAffectedUsers: Object.keys(userErrors).length,
      userErrorCounts: userErrors
    };
  }

  analyzeTimePatterns(errors) {
    const hourCounts = {};
    const dayOfWeekCounts = {};

    errors.forEach(error => {
      const date = new Date(error.timestamp);
      const hour = date.getHours();
      const dayOfWeek = date.getDay();

      hourCounts[hour] = (hourCounts[hour] || 0) + 1;
      dayOfWeekCounts[dayOfWeek] = (dayOfWeekCounts[dayOfWeek] || 0) + 1;
    });

    return {
      hourlyDistribution: hourCounts,
      dayOfWeekDistribution: dayOfWeekCounts
    };
  }

  calculateSessionFrequency(sessions) {
    if (sessions.length < 2) return { averageDaysBetween: 0, frequency: 'insufficient_data' };
    
    const intervals = [];
    for (let i = 1; i < sessions.length; i++) {
      const daysBetween = (new Date(sessions[i].sessionStart) - new Date(sessions[i-1].sessionStart)) / (1000 * 60 * 60 * 24);
      intervals.push(daysBetween);
    }
    
    const averageDaysBetween = intervals.reduce((sum, days) => sum + days, 0) / intervals.length;
    
    let frequency = 'irregular';
    if (averageDaysBetween < 1) frequency = 'multiple_daily';
    else if (averageDaysBetween < 2) frequency = 'daily';
    else if (averageDaysBetween < 8) frequency = 'weekly';
    else if (averageDaysBetween < 32) frequency = 'monthly';
    
    return { averageDaysBetween, frequency };
  }

  analyzePreferredTimes(sessions) {
    const hourCounts = {};
    
    sessions.forEach(session => {
      const hour = new Date(session.sessionStart).getHours();
      hourCounts[hour] = (hourCounts[hour] || 0) + 1;
    });
    
    const sortedHours = Object.entries(hourCounts)
      .sort(([,a], [,b]) => b - a)
      .slice(0, 3);
    
    return {
      mostActiveHours: sortedHours.map(([hour, count]) => ({ hour: parseInt(hour), sessions: count })),
      hourlyDistribution: hourCounts
    };
  }

  identifyCommonSequences(actions) {
    // Simplified sequence identification
    const sequences = {};
    
    // Group actions by session
    const sessionActions = {};
    actions.forEach(action => {
      const sessionId = action.session.id;
      if (!sessionActions[sessionId]) {
        sessionActions[sessionId] = [];
      }
      sessionActions[sessionId].push(action.category);
    });
    
    // Find common 2-action sequences
    Object.values(sessionActions).forEach(sessionActionsList => {
      for (let i = 0; i < sessionActionsList.length - 1; i++) {
        const sequence = `${sessionActionsList[i]} -> ${sessionActionsList[i + 1]}`;
        sequences[sequence] = (sequences[sequence] || 0) + 1;
      }
    });
    
    return Object.entries(sequences)
      .sort(([,a], [,b]) => b - a)
      .slice(0, 5)
      .map(([sequence, count]) => ({ sequence, count }));
  }

  // Additional helper methods for day-by-day analytics

  async getSessionsPerDay(prisma, appId, startDate, endDate) {
    const result = await prisma.$queryRaw`
      SELECT DATE(session_start) as date, COUNT(*)::int as sessions
      FROM sessions s
      JOIN iau_combinations iau ON s.iau_id = iau.id
      WHERE iau.app_id = ${appId}::uuid
        AND s.session_start >= ${new Date(startDate)}
        AND s.session_start <= ${new Date(endDate)}
      GROUP BY DATE(session_start)
      ORDER BY date
    `;
    
    return result;
  }

  async getActionsPerDay(prisma, appId, startDate, endDate) {
    const result = await prisma.$queryRaw`
      SELECT DATE(timestamp) as date, COUNT(*)::int as actions
      FROM actions a
      JOIN iau_combinations iau ON a.iau_id = iau.id
      WHERE iau.app_id = ${appId}::uuid
        AND a.timestamp >= ${new Date(startDate)}
        AND a.timestamp <= ${new Date(endDate)}
      GROUP BY DATE(timestamp)
      ORDER BY date
    `;
    
    return result;
  }

  async getErrorsPerDay(prisma, appId, startDate, endDate) {
    const result = await prisma.$queryRaw`
      SELECT DATE(timestamp) as date, COUNT(*)::int as errors
      FROM application_errors ae
      JOIN iau_combinations iau ON ae.iau_id = iau.id
      WHERE iau.app_id = ${appId}::uuid
        AND ae.timestamp >= ${new Date(startDate)}
        AND ae.timestamp <= ${new Date(endDate)}
      GROUP BY DATE(timestamp)
      ORDER BY date
    `;
    
    return result;
  }

  async getErrorTrend(prisma, appId, startDate, endDate) {
    // Calculate if errors are increasing, decreasing, or stable
    const dailyErrors = await this.getErrorsPerDay(prisma, appId, startDate, endDate);
    
    if (dailyErrors.length < 2) return 'insufficient_data';
    
    const firstHalf = dailyErrors.slice(0, Math.floor(dailyErrors.length / 2));
    const secondHalf = dailyErrors.slice(Math.floor(dailyErrors.length / 2));
    
    const firstHalfAvg = firstHalf.reduce((sum, day) => sum + parseInt(day.errors), 0) / firstHalf.length;
    const secondHalfAvg = secondHalf.reduce((sum, day) => sum + parseInt(day.errors), 0) / secondHalf.length;
    
    const changePercent = ((secondHalfAvg - firstHalfAvg) / firstHalfAvg) * 100;
    
    if (Math.abs(changePercent) < 10) return 'stable';
    return changePercent > 0 ? 'increasing' : 'decreasing';
  }

  async getDailyUserActivity(prisma, identityId, startDate, endDate) {
    const result = await prisma.$queryRaw`
      SELECT 
        DATE(session_start) as date, 
        COUNT(*)::int as sessions,
        SUM(EXTRACT(EPOCH FROM (session_end - session_start)))::float as total_time_seconds
      FROM sessions s
      JOIN iau_combinations iau ON s.iau_id = iau.id
      WHERE iau.identity_id = ${identityId}::uuid
        AND s.session_start >= ${new Date(startDate)}
        AND s.session_start <= ${new Date(endDate)}
      GROUP BY DATE(session_start)
      ORDER BY date
    `;
    
    return result;
  }

  /**
   * Get detailed app usage for an identity (dashboard compatibility)
   */
  async getDetailedAppUsage(prisma, identityId, startDate, endDate) {
    try {
      // Get IAU combinations for this identity
      const iauCombinations = await prisma.iauCombination.findMany({
        where: { identityId },
        include: {
          app: true,
          sessions: {
            where: {
              sessionStart: {
                gte: new Date(startDate),
                lte: new Date(endDate)
              }
            },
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
            where: {
              timestamp: {
                gte: new Date(startDate),
                lte: new Date(endDate)
              }
            },
            select: { id: true }
          }
        }
      });

      // Process per-app statistics (similar to dashboard endpoint)
      const appStats = {};
      iauCombinations.forEach(iau => {
        const appId = iau.appId;
        const appName = iau.app.appName;
        
        if (!appStats[appId]) {
          appStats[appId] = {
            id: appId,
            name: appName,
            totalSessions: 0,
            lastSessionDate: null,
            totalActions: 0,
            lastSessionActions: 0
          };
        }
        
        // Add sessions for this IAU
        appStats[appId].totalSessions += iau.sessions.length;
        
        // Track total actions for this IAU
        appStats[appId].totalActions += iau.actions.length;
        
        // Find the most recent session for this app
        if (iau.sessions.length > 0) {
          const latestSession = iau.sessions[0]; // Already ordered by desc
          if (!appStats[appId].lastSessionDate || 
              new Date(latestSession.sessionStart) > new Date(appStats[appId].lastSessionDate)) {
            appStats[appId].lastSessionDate = latestSession.sessionStart;
            appStats[appId].lastSessionActions = latestSession.actions.length;
          }
        }
      });
      
      // Convert to array and sort by last session date
      return Object.values(appStats).sort((a, b) => {
        if (!a.lastSessionDate) return 1;
        if (!b.lastSessionDate) return -1;
        return new Date(b.lastSessionDate) - new Date(a.lastSessionDate);
      });
      
    } catch (error) {
      this.logger.error('Failed to get detailed app usage:', error);
      throw error;
    }
  }

  /**
   * Get recent sessions for a specific app
   * 
   * @param {string} appId - App UUID
   * @param {number} limit - Number of sessions to return
   * @returns {Promise<Object>} Recent sessions with details
   */
  async getRecentSessions(appId, limit = 10) {
    this.logger.info('Fetching recent sessions', { appId, limit });
    
    const prisma = this.prismaService.getClient();

    try {
      // Validate app exists
      const app = await prisma.app.findUnique({
        where: { id: appId },
        select: { id: true, appName: true }
      });

      if (!app) {
        throw new Error(`App with ID ${appId} not found`);
      }

      // Get recent sessions with related data
      const sessions = await prisma.session.findMany({
        where: {
          iauCombination: {
            appId: appId
          }
        },
        include: {
          iauCombination: {
            include: {
              identity: {
                select: {
                  id: true,
                  hardwareSignature: true
                }
              },
              user: {
                select: {
                  id: true,
                  externalId: true
                }
              },
              app: {
                select: {
                  id: true,
                  appName: true
                }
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
        orderBy: {
          sessionStart: 'desc'
        },
        take: Math.min(limit, 50) // Cap at 50 sessions
      });

      // Format sessions for easier consumption
      const formattedSessions = sessions.map(session => ({
        id: session.id,
        app_name: session.iauCombination.app.appName,
        app_id: session.iauCombination.app.id,
        identity_id: session.iauCombination.identity.id,
        hardware_signature: session.iauCombination.identity.hardwareSignature,
        user_id: session.iauCombination.user?.externalId || null,
        session_start: session.sessionStart,
        session_end: session.sessionEnd,
        last_activity: session.lastActivity,
        duration_ms: session.sessionEnd ? 
          new Date(session.sessionEnd).getTime() - new Date(session.sessionStart).getTime() : 
          null,
        end_reason: session.endReason,
        app_version: session.appVersion,
        action_count: session._count.actions,
        error_count: session._count.applicationErrors,
        feedback_count: session._count.userFeedback
      }));

      this.logger.info('Successfully fetched recent sessions', { 
        appId, 
        sessionCount: formattedSessions.length 
      });
      
      return {
        app: app,
        sessions: formattedSessions,
        total_returned: formattedSessions.length,
        most_recent: formattedSessions[0] || null
      };

    } catch (error) {
      this.logger.error('Failed to get recent sessions:', error);
      throw error;
    }
  }

  /**
   * Get all actions for a specific session
   * 
   * @param {string} sessionId - Session UUID
   * @returns {Promise<Object>} Session actions with details
   */
  async getSessionActions(sessionId) {
    this.logger.info('Fetching session actions', { sessionId });
    
    const prisma = this.prismaService.getClient();

    try {
      // First verify session exists and get session details
      const session = await prisma.session.findUnique({
        where: { id: sessionId },
        include: {
          iauCombination: {
            include: {
              app: { select: { id: true, appName: true } },
              user: { select: { id: true, externalId: true } },
              identity: { select: { id: true, hardwareSignature: true } }
            }
          }
        }
      });

      if (!session) {
        throw new Error(`Session with ID ${sessionId} not found`);
      }

      // Get all actions for this session
      const actions = await prisma.action.findMany({
        where: { sessionId: sessionId },
        orderBy: { timestamp: 'asc' },
        select: {
          id: true,
          category: true,
          subcategory: true,
          dataType: true,
          dataValue: true,
          dataDescription: true,
          timestamp: true
        }
      });

      this.logger.info('Successfully fetched session actions', { 
        sessionId, 
        actionCount: actions.length 
      });
      
      return {
        session: {
          id: session.id,
          app_name: session.iauCombination.app.appName,
          app_id: session.iauCombination.app.id,
          user_id: session.iauCombination.user?.externalId || null,
          identity_id: session.iauCombination.identity.id,
          session_start: session.sessionStart,
          session_end: session.sessionEnd
        },
        actions: actions.map(action => ({
          id: action.id,
          category: action.category,
          subcategory: action.subcategory,
          data_type: action.dataType,
          data_value: action.dataValue,
          data_description: action.dataDescription,
          timestamp: action.timestamp,
          time_since_session_start: action.timestamp && session.sessionStart ? 
            new Date(action.timestamp).getTime() - new Date(session.sessionStart).getTime() : null
        })),
        total_actions: actions.length
      };

    } catch (error) {
      this.logger.error('Failed to get session actions:', error);
      throw error;
    }
  }

  /**
   * Get all feedback for a specific session
   * 
   * @param {string} sessionId - Session UUID
   * @returns {Promise<Object>} Session feedback with details
   */
  async getSessionFeedback(sessionId) {
    this.logger.info('Fetching session feedback', { sessionId });
    
    const prisma = this.prismaService.getClient();

    try {
      // First verify session exists and get session details
      const session = await prisma.session.findUnique({
        where: { id: sessionId },
        include: {
          iauCombination: {
            include: {
              app: { select: { id: true, appName: true } },
              user: { select: { id: true, externalId: true } },
              identity: { select: { id: true, hardwareSignature: true } }
            }
          }
        }
      });

      if (!session) {
        throw new Error(`Session with ID ${sessionId} not found`);
      }

      // Get all feedback for this session
      const feedback = await prisma.userFeedback.findMany({
        where: { sessionId: sessionId },
        orderBy: { timestamp: 'asc' },
        select: {
          id: true,
          category: true,
          description: true,
          timestamp: true
        }
      });

      this.logger.info('Successfully fetched session feedback', { 
        sessionId, 
        feedbackCount: feedback.length 
      });
      
      return {
        session: {
          id: session.id,
          app_name: session.iauCombination.app.appName,
          app_id: session.iauCombination.app.id,
          user_id: session.iauCombination.user?.externalId || null,
          identity_id: session.iauCombination.identity.id,
          session_start: session.sessionStart,
          session_end: session.sessionEnd
        },
        feedback: feedback.map(fb => ({
          id: fb.id,
          category: fb.category,
          description: fb.description,
          timestamp: fb.timestamp,
          time_since_session_start: fb.timestamp && session.sessionStart ? 
            new Date(fb.timestamp).getTime() - new Date(session.sessionStart).getTime() : null
        })),
        total_feedback: feedback.length
      };

    } catch (error) {
      this.logger.error('Failed to get session feedback:', error);
      throw error;
    }
  }

  /**
   * Get a list of all available apps in the system
   * 
   * @returns {Promise<Object>} List of apps with IDs and names
   */
  async getAppsList() {
    this.logger.info('Fetching list of all apps');
    
    const prisma = this.prismaService.getClient();

    try {
      // Get all apps with basic session counts for context
      const apps = await prisma.app.findMany({
        select: {
          id: true,
          appName: true,
          createdAt: true,
          _count: {
            select: {
              iauCombinations: true
            }
          }
        },
        orderBy: {
          appName: 'asc'
        }
      });

      // Get session counts for each app from the last 30 days
      const thirtyDaysAgo = new Date();
      thirtyDaysAgo.setDate(thirtyDaysAgo.getDate() - 30);

      const appsWithStats = await Promise.all(
        apps.map(async (app) => {
          const recentSessionCount = await prisma.session.count({
            where: {
              iauCombination: {
                appId: app.id
              },
              sessionStart: {
                gte: thirtyDaysAgo
              }
            }
          });

          return {
            id: app.id,
            name: app.appName,
            registeredAt: app.createdAt,
            totalRegistrations: app._count.iauCombinations,
            recentSessions: recentSessionCount
          };
        })
      );

      this.logger.info('Successfully fetched apps list', { count: appsWithStats.length });
      
      return {
        apps: appsWithStats,
        totalApps: appsWithStats.length,
        timestamp: new Date().toISOString()
      };

    } catch (error) {
      this.logger.error('Failed to get apps list:', error);
      throw error;
    }
  }
}