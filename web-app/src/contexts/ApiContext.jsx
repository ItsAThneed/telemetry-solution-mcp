import React, { createContext, useContext, useCallback, useMemo } from 'react';
import { useAuth } from './AuthContext';

const ApiContext = createContext({});

export const useApi = () => {
  const context = useContext(ApiContext);
  if (!context) {
    throw new Error('useApi must be used within an ApiProvider');
  }
  return context;
};

const API_BASE_URL = import.meta.env.VITE_API_BASE_URL || '/api/v1';
const API_KEY = import.meta.env.VITE_API_KEY || 'dev_7f25692b4364fc4e7c32945ff614242b';

export const ApiProvider = ({ children }) => {
  const { session, user, isAuthenticated } = useAuth();

  // Helper function to make authenticated API calls
  const apiCall = useCallback(async (endpoint, options = {}) => {
    // Ensure user is authenticated before making API calls
    if (!isAuthenticated) {
      throw new Error('Authentication required. Please sign in to access this data.');
    }

    const url = `${API_BASE_URL}${endpoint}`;
    
    const defaultHeaders = {
      'Content-Type': 'application/json',
      'Authorization': `Bearer ${API_KEY}`,
    };

    // Add user context for audit trails and permissions
    if (user?.email) {
      defaultHeaders['X-User-Email'] = user.email;
    }
    
    if (user?.id) {
      defaultHeaders['X-User-ID'] = user.id;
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
  }, [session, user, isAuthenticated]);

  // Analytics API methods
  const analytics = useMemo(() => ({
    // Overview
    getOverview: (params = {}) => {
      const query = new URLSearchParams(params).toString();
      return apiCall(`/analytics/overview${query ? `?${query}` : ''}`);
    },

    // Apps
    getApps: (params = {}) => {
      const query = new URLSearchParams(params).toString();
      return apiCall(`/analytics/apps${query ? `?${query}` : ''}`);
    },

    getAppSessions: (appId, params = {}) => {
      const query = new URLSearchParams(params).toString();
      return apiCall(`/analytics/apps/${appId}/sessions${query ? `?${query}` : ''}`);
    },

    getAppActions: (appId, params = {}) => {
      const query = new URLSearchParams(params).toString();
      return apiCall(`/analytics/apps/${appId}/actions${query ? `?${query}` : ''}`);
    },

    // Identities
    getIdentity: (identityId, params = {}) => {
      const query = new URLSearchParams(params).toString();
      return apiCall(`/analytics/identities/${identityId}${query ? `?${query}` : ''}`);
    },

    // Action Flow
    getActionFlow: (sessionId) => {
      return apiCall(`/analytics/actions/flow/${sessionId}`);
    },
  }), [apiCall]);

  // Sessions API methods
  const sessions = useMemo(() => ({
    getSessions: (params = {}) => {
      const query = new URLSearchParams(params).toString();
      return apiCall(`/sessions${query ? `?${query}` : ''}`);
    },

    getSession: (sessionId) => {
      return apiCall(`/sessions/${sessionId}`);
    },

    startSession: (data) => {
      return apiCall('/sessions/start', {
        method: 'POST',
        body: JSON.stringify(data),
      });
    },

    endSession: (data) => {
      return apiCall('/sessions/end', {
        method: 'POST',
        body: JSON.stringify(data),
      });
    },
  }), [apiCall]);

  // Actions API methods
  const actions = useMemo(() => ({
    getActions: (params = {}) => {
      const query = new URLSearchParams(params).toString();
      return apiCall(`/actions${query ? `?${query}` : ''}`);
    },

    getAction: (actionId) => {
      return apiCall(`/actions/${actionId}`);
    },

    createAction: (data) => {
      return apiCall('/actions', {
        method: 'POST',
        body: JSON.stringify(data),
      });
    },

    createBatchActions: (data) => {
      return apiCall('/actions/batch', {
        method: 'POST',
        body: JSON.stringify(data),
      });
    },
  }), [apiCall]);

  // Errors API methods
  const errors = useMemo(() => ({
    getApplicationErrors: (params = {}) => {
      const query = new URLSearchParams(params).toString();
      return apiCall(`/errors/application${query ? `?${query}` : ''}`);
    },

    getApplicationError: (errorId) => {
      return apiCall(`/errors/application/${errorId}`);
    },

    getUserFeedback: (params = {}) => {
      const query = new URLSearchParams(params).toString();
      return apiCall(`/errors/user-feedback${query ? `?${query}` : ''}`);
    },

    getUserFeedbackItem: (feedbackId) => {
      return apiCall(`/errors/user-feedback/${feedbackId}`);
    },

    createApplicationError: (data) => {
      return apiCall('/errors/application', {
        method: 'POST',
        body: JSON.stringify(data),
      });
    },

    createUserFeedback: (data) => {
      return apiCall('/errors/user-feedback', {
        method: 'POST',
        body: JSON.stringify(data),
      });
    },
  }), [apiCall]);

  // Admin API methods (uses same session-based auth with user context)
  const admin = useMemo(() => ({
    getApps: () => {
      return apiCall('/admin/apps');
    },

    getApiKey: (appId) => {
      return apiCall(`/admin/apps/${appId}/api-key`);
    },

    registerApp: (data) => {
      return apiCall('/admin/apps/register', {
        method: 'POST',
        body: JSON.stringify(data),
      });
    },

    // User management for admin users
    getUsers: (params = {}) => {
      const query = new URLSearchParams(params).toString();
      return apiCall(`/admin/users${query ? `?${query}` : ''}`);
    },

    updateUserPermissions: (userId, permissions) => {
      return apiCall(`/admin/users/${userId}/permissions`, {
        method: 'PUT',
        body: JSON.stringify(permissions),
      });
    },
  }), [apiCall]);

  // Authentication helpers
  const auth = useMemo(() => ({
    // Check if user has valid session for API calls
    isReady: () => isAuthenticated,
    
    // Get current session info
    getSessionInfo: () => ({
      isAuthenticated,
      user: user ? {
        id: user.id,
        email: user.email,
        name: user.user_metadata?.name || user.user_metadata?.full_name || user.email,
        avatar: user.user_metadata?.avatar_url || user.user_metadata?.picture,
        provider: user.app_metadata?.provider,
      } : null,
      sessionExpiry: session?.expires_at,
    }),
    
    // Check if session is about to expire (within 5 minutes)
    isSessionExpiring: () => {
      if (!session?.expires_at) return false;
      const expiryTime = new Date(session.expires_at * 1000);
      const now = new Date();
      const fiveMinutes = 5 * 60 * 1000; // 5 minutes in milliseconds
      return (expiryTime.getTime() - now.getTime()) < fiveMinutes;
    },
  }), [isAuthenticated, session, user]);

  const value = {
    // Core API call method
    apiCall,
    
    // Authentication status and helpers
    auth,
    
    // Grouped API methods
    analytics,
    sessions,
    actions,
    errors,
    admin,
    
    // Configuration
    API_BASE_URL,
  };

  return (
    <ApiContext.Provider value={value}>
      {children}
    </ApiContext.Provider>
  );
};