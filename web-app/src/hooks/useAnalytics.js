import { useMemo } from 'react';
import { useApi } from '../contexts/ApiContext';
import { useAsync } from './useAsync';

/**
 * Custom hook for analytics data
 * Provides structured access to all analytics endpoints with caching and error handling
 * Automatically handles authentication state and provides appropriate error states
 */
export const useAnalytics = (options = {}) => {
  const { analytics, auth } = useApi();
  const { dateRange, refreshInterval } = options;

  // Check if API is ready for calls
  const isApiReady = auth.isReady();

  // Overview analytics
  const overview = useAsync(
    () => isApiReady ? analytics.getOverview(dateRange) : Promise.reject(new Error('Authentication required')),
    [dateRange, isApiReady],
    { immediate: isApiReady }
  );

  // Apps analytics
  const apps = useAsync(
    () => isApiReady ? analytics.getApps(dateRange) : Promise.reject(new Error('Authentication required')),
    [dateRange, isApiReady],
    { immediate: isApiReady }
  );

  return {
    overview,
    apps,
    isApiReady,
    refreshAll: () => {
      if (isApiReady) {
        overview.execute();
        apps.execute();
      }
    },
  };
};

/**
 * Hook for app-specific analytics
 */
export const useAppAnalytics = (appId, options = {}) => {
  const { analytics, auth } = useApi();
  const { dateRange } = options;

  const isApiReady = auth.isReady();

  const sessions = useAsync(
    () => (isApiReady && appId) ? analytics.getAppSessions(appId, dateRange) : Promise.reject(new Error('Authentication or App ID required')),
    [appId, dateRange, isApiReady],
    { immediate: isApiReady && !!appId }
  );

  const actions = useAsync(
    () => (isApiReady && appId) ? analytics.getAppActions(appId, dateRange) : Promise.reject(new Error('Authentication or App ID required')),
    [appId, dateRange, isApiReady],
    { immediate: isApiReady && !!appId }
  );

  return {
    sessions,
    actions,
    refreshAll: () => {
      if (appId) {
        sessions.execute();
        actions.execute();
      }
    },
  };
};

/**
 * Hook for identity analytics
 */
export const useIdentityAnalytics = (identityId, options = {}) => {
  const { analytics } = useApi();
  const { dateRange } = options;

  const identity = useAsync(
    () => identityId ? analytics.getIdentity(identityId, dateRange) : null,
    [identityId, dateRange],
    { immediate: !!identityId }
  );

  return {
    identity,
    refresh: () => {
      if (identityId) {
        identity.execute();
      }
    },
  };
};

/**
 * Hook for session flow analytics
 */
export const useSessionFlow = (sessionId) => {
  const { analytics } = useApi();

  const flow = useAsync(
    () => sessionId ? analytics.getActionFlow(sessionId) : null,
    [sessionId],
    { immediate: !!sessionId }
  );

  // Process flow data for visualization
  const processedFlow = useMemo(() => {
    if (!flow.data?.data?.event_flow) {
      return null;
    }

    const events = flow.data.data.event_flow;
    
    return {
      ...flow.data.data,
      event_flow: events.map((event, index) => ({
        ...event,
        stepNumber: index + 1,
        relativeTime: event.time_since_start_ms,
        timeSincePrevious: event.time_since_previous_ms || 0,
        formattedTime: formatDuration(event.time_since_start_ms),
        eventTypeColor: getEventTypeColor(event.type),
        eventTypeIcon: getEventTypeIcon(event.type),
      })),
      summary: {
        totalEvents: events.length,
        totalDuration: flow.data.data.session.duration_ms,
        averageTimeBetweenEvents: events.length > 1 
          ? flow.data.data.session.duration_ms / (events.length - 1) 
          : 0,
      },
    };
  }, [flow.data]);

  return {
    flow: {
      ...flow,
      data: processedFlow,
    },
    refresh: () => {
      if (sessionId) {
        flow.execute();
      }
    },
  };
};

// Utility functions for flow visualization
const formatDuration = (ms) => {
  if (ms < 1000) {
    return `${ms}ms`;
  }
  if (ms < 60000) {
    return `${(ms / 1000).toFixed(1)}s`;
  }
  return `${(ms / 60000).toFixed(1)}m`;
};

const getEventTypeColor = (type) => {
  const colors = {
    action: 'bg-blue-500',
    error: 'bg-red-500',
    feedback: 'bg-green-500',
  };
  return colors[type] || 'bg-gray-500';
};

const getEventTypeIcon = (type) => {
  const icons = {
    action: '🎯',
    error: '❌',
    feedback: '💬',
  };
  return icons[type] || '📊';
};

/**
 * Hook for real-time analytics updates
 */
export const useRealTimeAnalytics = (interval = 30000) => {
  const analytics = useAnalytics();
  
  // Auto-refresh logic could be implemented here
  // For now, return manual refresh capabilities
  
  return {
    ...analytics,
    startAutoRefresh: () => {
      // Implementation for auto-refresh
      console.log('Auto-refresh started');
    },
    stopAutoRefresh: () => {
      // Implementation to stop auto-refresh
      console.log('Auto-refresh stopped');
    },
  };
};