import { useMemo, useState, useEffect } from 'react';
import { authService } from '../services/authService';
import { useAsync } from './useAsync';

const API_BASE_URL = import.meta.env.VITE_API_BASE_URL || '/api/v1';

/**
 * Helper function to make authenticated API calls using authService
 */
const makeApiCall = async (endpoint, options = {}) => {
  const authState = authService.getState();
  
  // Ensure user is authenticated
  if (!authState.isAuthenticated || !authState.session?.access_token) {
    throw new Error('Authentication required. Please sign in to access this data.');
  }

  const url = `${API_BASE_URL}${endpoint}`;
  
  const defaultHeaders = {
    'Content-Type': 'application/json',
    'Authorization': `Bearer ${authState.session.access_token}`,
  };

  // Add user context for audit trails and permissions
  if (authState.user?.email) {
    defaultHeaders['X-User-Email'] = authState.user.email;
  }
  
  if (authState.user?.id) {
    defaultHeaders['X-User-ID'] = authState.user.id;
  }

  const config = {
    ...options,
    headers: {
      ...defaultHeaders,
      ...options.headers,
    },
  };

  try {
    const response = await fetch(url, config);
    
    if (!response.ok) {
      // Handle authentication errors specifically
      if (response.status === 401) {
        throw new Error('Session expired. Please sign in again.');
      }
      
      if (response.status === 403) {
        throw new Error('Access denied. You do not have permission to access this resource.');
      }
      
      const errorData = await response.json().catch(() => ({}));
      throw new Error(errorData.error || `HTTP ${response.status}: ${response.statusText}`);
    }

    const data = await response.json();
    return data;
  } catch (error) {
    console.error(`API call failed for ${endpoint}:`, error);
    throw error;
  }
};

/**
 * Custom hook for analytics data
 * Provides structured access to all analytics endpoints with caching and error handling
 * Automatically handles authentication state and provides appropriate error states
 */
export const useAnalytics = (options = {}) => {
  const { dateRange, refreshInterval, errorPagination, feedbackPagination } = options;
  const [authState, setAuthState] = useState(authService.getState());

  // Listen to auth state changes
  useEffect(() => {
    const unsubscribe = authService.addListener((session, user, roleData, authError) => {
      setAuthState({
        session,
        user,
        roleData,
        authError,
        isAuthenticated: !!(session && user),
        isInitialized: true
      });
    });

    return unsubscribe;
  }, []);

  // Check if API is ready for calls
  const isApiReady = authState.isAuthenticated && !!authState.session?.access_token;

  // Analytics API methods - using dashboard routes with Supabase auth
  const getOverview = (params = {}) => {
    const query = new URLSearchParams(params).toString();
    return makeApiCall(`/dashboard/analytics/overview${query ? `?${query}` : ''}`);
  };

  const getApps = (params = {}) => {
    const query = new URLSearchParams(params).toString();
    return makeApiCall(`/dashboard/analytics/apps${query ? `?${query}` : ''}`);
  };

  const getIdentities = (params = {}) => {
    const query = new URLSearchParams(params).toString();
    return makeApiCall(`/dashboard/analytics/identities${query ? `?${query}` : ''}`);
  };

  const getErrors = (params = {}) => {
    const query = new URLSearchParams(params).toString();
    return makeApiCall(`/dashboard/analytics/errors${query ? `?${query}` : ''}`);
  };

  const getFeedback = (params = {}) => {
    const query = new URLSearchParams(params).toString();
    return makeApiCall(`/dashboard/analytics/feedback${query ? `?${query}` : ''}`);
  };

  // Overview analytics
  const overview = useAsync(
    () => isApiReady ? getOverview(dateRange) : Promise.reject(new Error('Authentication required')),
    [dateRange, isApiReady],
    { immediate: isApiReady }
  );

  // Apps analytics
  const apps = useAsync(
    () => isApiReady ? getApps(dateRange) : Promise.reject(new Error('Authentication required')),
    [dateRange, isApiReady],
    { immediate: isApiReady }
  );

  // Identities analytics
  const identities = useAsync(
    () => isApiReady ? getIdentities(dateRange) : Promise.reject(new Error('Authentication required')),
    [dateRange, isApiReady],
    { immediate: isApiReady }
  );

  // Errors analytics
  const errors = useAsync(
    () => isApiReady ? getErrors({ ...dateRange, ...errorPagination }) : Promise.reject(new Error('Authentication required')),
    [dateRange, isApiReady, errorPagination],
    { immediate: isApiReady }
  );

  // Feedback analytics
  const feedback = useAsync(
    () => isApiReady ? getFeedback({ ...dateRange, ...feedbackPagination }) : Promise.reject(new Error('Authentication required')),
    [dateRange, isApiReady, feedbackPagination],
    { immediate: isApiReady }
  );

  return {
    overview,
    apps,
    identities,
    errors,
    feedback,
    isApiReady,
    refreshAll: () => {
      if (isApiReady) {
        overview.execute();
        apps.execute();
        identities.execute();
        errors.execute();
        feedback.execute();
      }
    },
  };
};

/**
 * Hook for app-specific analytics
 */
export const useAppAnalytics = (appId, options = {}) => {
  const { dateRange } = options;
  const [authState, setAuthState] = useState(authService.getState());

  // Listen to auth state changes
  useEffect(() => {
    const unsubscribe = authService.addListener((session, user, roleData, authError) => {
      setAuthState({
        session,
        user,
        roleData,
        authError,
        isAuthenticated: !!(session && user),
        isInitialized: true
      });
    });

    return unsubscribe;
  }, []);

  const isApiReady = authState.isAuthenticated && !!authState.session?.access_token;

  // Analytics API methods - using dashboard routes
  const getAppSessions = (appId, params = {}) => {
    const query = new URLSearchParams(params).toString();
    return makeApiCall(`/dashboard/analytics/apps/${appId}/sessions${query ? `?${query}` : ''}`);
  };

  const getAppActions = (appId, params = {}) => {
    const query = new URLSearchParams(params).toString();
    return makeApiCall(`/dashboard/analytics/apps/${appId}/actions${query ? `?${query}` : ''}`);
  };

  const sessions = useAsync(
    () => (isApiReady && appId) ? getAppSessions(appId, dateRange) : Promise.reject(new Error('Authentication or App ID required')),
    [appId, dateRange, isApiReady],
    { immediate: isApiReady && !!appId }
  );

  const actions = useAsync(
    () => (isApiReady && appId) ? getAppActions(appId, dateRange) : Promise.reject(new Error('Authentication or App ID required')),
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
  const { dateRange } = options;
  const [authState, setAuthState] = useState(authService.getState());

  // Listen to auth state changes
  useEffect(() => {
    const unsubscribe = authService.addListener((session, user, roleData, authError) => {
      setAuthState({
        session,
        user,
        roleData,
        authError,
        isAuthenticated: !!(session && user),
        isInitialized: true
      });
    });

    return unsubscribe;
  }, []);

  const isApiReady = authState.isAuthenticated && !!authState.session?.access_token;

  // Analytics API method - using dashboard routes
  const getIdentity = (identityId, params = {}) => {
    const query = new URLSearchParams(params).toString();
    return makeApiCall(`/dashboard/analytics/identities/${identityId}${query ? `?${query}` : ''}`);
  };

  const identity = useAsync(
    () => (identityId && isApiReady) ? getIdentity(identityId, dateRange) : null,
    [identityId, dateRange, isApiReady],
    { immediate: !!(identityId && isApiReady) }
  );

  return {
    identity,
    refresh: () => {
      if (identityId && isApiReady) {
        identity.execute();
      }
    },
  };
};

/**
 * Hook for session flow analytics
 */
export const useSessionFlow = (sessionId) => {
  const [authState, setAuthState] = useState(authService.getState());

  // Listen to auth state changes
  useEffect(() => {
    const unsubscribe = authService.addListener((session, user, roleData, authError) => {
      setAuthState({
        session,
        user,
        roleData,
        authError,
        isAuthenticated: !!(session && user),
        isInitialized: true
      });
    });

    return unsubscribe;
  }, []);

  const isApiReady = authState.isAuthenticated && !!authState.session?.access_token;

  // Analytics API method - using dashboard routes
  const getActionFlow = (sessionId) => {
    return makeApiCall(`/dashboard/analytics/actions/flow/${sessionId}`);
  };

  const flow = useAsync(
    () => (sessionId && isApiReady) ? getActionFlow(sessionId) : null,
    [sessionId, isApiReady],
    { immediate: !!(sessionId && isApiReady) }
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
      if (sessionId && isApiReady) {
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
      // Auto-refresh started
    },
    stopAutoRefresh: () => {
      // Implementation to stop auto-refresh
      // Auto-refresh stopped
    },
  };
};