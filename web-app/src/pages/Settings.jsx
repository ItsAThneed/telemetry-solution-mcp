import React, { useState, useEffect } from 'react';
import { authService } from '../services/authService';

const Settings = () => {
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

  // Extract user info from auth state
  const userName = authState.user?.user_metadata?.name || 
                   authState.user?.user_metadata?.full_name || 
                   authState.user?.email || 
                   'User';
  const userEmail = authState.user?.email || '';
  const userAvatar = authState.user?.user_metadata?.avatar_url || 
                     authState.user?.user_metadata?.picture || '';
  const authProvider = authState.user?.app_metadata?.provider || 'Unknown';
  const [dashboardSettings, setDashboardSettings] = useState({
    autoRefresh: false,
    refreshInterval: 30,
    defaultDateRange: 30,
    theme: 'light',
  });

  const handleSettingChange = (key, value) => {
    setDashboardSettings(prev => ({
      ...prev,
      [key]: value
    }));
    // In a real app, you'd save this to localStorage or backend
    localStorage.setItem('telemetry_dashboard_preferences', JSON.stringify({
      ...dashboardSettings,
      [key]: value
    }));
  };

  const handleSignOut = async () => {
    try {
      await authService.signOut();
    } catch (error) {
      console.error('Sign out failed:', error);
    }
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div>
        <h1 className="text-2xl font-bold text-gray-900">Settings</h1>
        <p className="mt-1 text-sm text-gray-500">
          Manage your dashboard preferences and account settings
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Account Information */}
        <div className="card">
          <div className="card-header">
            <h2 className="text-lg font-semibold">Account Information</h2>
          </div>
          
          <div className="space-y-4">
            <div className="flex items-center space-x-4">
              {userAvatar ? (
                <img
                  src={userAvatar}
                  alt={userName}
                  className="w-16 h-16 rounded-full"
                />
              ) : (
                <div className="w-16 h-16 bg-primary-500 rounded-full flex items-center justify-center text-white text-xl font-medium">
                  {userName?.charAt(0)?.toUpperCase()}
                </div>
              )}
              <div>
                <h3 className="font-medium text-gray-900">{userName}</h3>
                <p className="text-sm text-gray-600">{userEmail}</p>
                <p className="text-sm text-gray-500">Signed in via {authProvider}</p>
              </div>
            </div>
            
            <div className="pt-4 border-t border-gray-200">
              <button
                onClick={handleSignOut}
                className="btn-secondary"
              >
                Sign Out
              </button>
            </div>
          </div>
        </div>

        {/* Dashboard Preferences */}
        <div className="card">
          <div className="card-header">
            <h2 className="text-lg font-semibold">Dashboard Preferences</h2>
          </div>
          
          <div className="space-y-4">
            <div>
              <label className="flex items-center">
                <input
                  type="checkbox"
                  checked={dashboardSettings.autoRefresh}
                  onChange={(e) => handleSettingChange('autoRefresh', e.target.checked)}
                  className="mr-3 h-4 w-4 text-primary-600 focus:ring-primary-500 border-gray-300 rounded"
                />
                <span className="text-sm font-medium text-gray-700">Auto-refresh data</span>
              </label>
              <p className="text-xs text-gray-500 ml-7">Automatically refresh dashboard data at regular intervals</p>
            </div>
            
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                Refresh Interval (seconds)
              </label>
              <select
                value={dashboardSettings.refreshInterval}
                onChange={(e) => handleSettingChange('refreshInterval', parseInt(e.target.value))}
                disabled={!dashboardSettings.autoRefresh}
                className="select w-full"
              >
                <option value={10}>10 seconds</option>
                <option value={30}>30 seconds</option>
                <option value={60}>1 minute</option>
                <option value={300}>5 minutes</option>
              </select>
            </div>
            
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                Default Date Range (days)
              </label>
              <select
                value={dashboardSettings.defaultDateRange}
                onChange={(e) => handleSettingChange('defaultDateRange', parseInt(e.target.value))}
                className="select w-full"
              >
                <option value={7}>Last 7 days</option>
                <option value={30}>Last 30 days</option>
                <option value={90}>Last 90 days</option>
              </select>
            </div>
          </div>
        </div>

        {/* API Information */}
        <div className="card lg:col-span-2">
          <div className="card-header">
            <h2 className="text-lg font-semibold">API Information</h2>
          </div>
          
          <div className="space-y-4">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">
                API Base URL
              </label>
              <div className="flex items-center space-x-2">
                <code className="flex-1 px-3 py-2 bg-gray-100 border rounded-md text-sm font-mono">
                  {import.meta.env.VITE_API_BASE_URL || 'Not configured'}
                </code>
                <button className="btn-outline text-sm">
                  Copy
                </button>
              </div>
            </div>
            
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">
                Dashboard Version
              </label>
              <p className="text-sm text-gray-600">v1.0.0</p>
            </div>
            
            <div className="pt-4 border-t border-gray-200">
              <h3 className="text-sm font-medium text-gray-700 mb-2">Quick Links</h3>
              <div className="flex flex-wrap gap-2">
                <a
                  href="https://docs.anthropic.com/en/docs/claude-code"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="btn-outline text-sm"
                >
                  Documentation
                </a>
                <a
                  href="https://github.com/anthropics/telemetry-solution-mcp"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="btn-outline text-sm"
                >
                  GitHub Repository
                </a>
                <button className="btn-outline text-sm">
                  API Reference
                </button>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default Settings;