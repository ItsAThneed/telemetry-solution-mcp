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
const API_KEY = import.meta.env.VITE_API_KEY;

export const ApiProvider = ({ children }) => {
  const { session } = useAuth();

  // Helper function to make authenticated API calls
  const apiCall = useCallback(async (endpoint, options = {}) => {
    const url = `${API_BASE_URL}${endpoint}`;
    
    const defaultHeaders = {
      'Content-Type': 'application/json',
      'Authorization': `Bearer ${API_KEY}`,
    };

    // Add session-based auth if available (for future enhancement)
    if (session?.access_token) {
      defaultHeaders['X-Session-Token'] = session.access_token;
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
        const errorData = await response.json().catch(() => ({}));
        throw new Error(errorData.error || `HTTP ${response.status}: ${response.statusText}`);
      }

      const data = await response.json();
      return data;
    } catch (error) {
      console.error(`API call failed for ${endpoint}:`, error);
      throw error;
    }
  }, [session]);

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

  // Admin API methods (if needed for dashboard admin features)
  const admin = useMemo(() => ({
    getApps: () => {
      return apiCall('/admin/apps', {
        headers: {
          'Authorization': `Bearer ${import.meta.env.VITE_ADMIN_API_KEY}`,
        },
      });
    },

    registerApp: (data) => {
      return apiCall('/admin/apps/register', {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${import.meta.env.VITE_ADMIN_API_KEY}`,
        },
        body: JSON.stringify(data),
      });
    },
  }), [apiCall]);

  const value = {
    // Core API call method
    apiCall,
    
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