import React, { useState, useEffect } from 'react';
import { authService } from '../services/authService';
import Modal from '../components/Modal';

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

  // API Key Management State
  const [apiKeys, setApiKeys] = useState([]);
  const [loadingKeys, setLoadingKeys] = useState(false);
  const [copyingKey, setCopyingKey] = useState(false);
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [newAppName, setNewAppName] = useState('');
  const [newAppEmail, setNewAppEmail] = useState('');
  const [newAppDescription, setNewAppDescription] = useState('');
  const [creatingKey, setCreatingKey] = useState(false);
  const [createError, setCreateError] = useState(null);
  const [adminApiKey, setAdminApiKey] = useState(localStorage.getItem('admin_api_key') || '');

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

  // Load API Keys
  useEffect(() => {
    if (adminApiKey) {
      loadApiKeys();
    }
  }, [adminApiKey]);

  const loadApiKeys = async () => {
    if (!adminApiKey) return;
    
    setLoadingKeys(true);
    try {
      const response = await fetch(`${import.meta.env.VITE_API_BASE_URL}/admin/apps`, {
        headers: {
          'Authorization': `Bearer ${adminApiKey}`
        }
      });
      
      if (response.ok) {
        const data = await response.json();
        setApiKeys(data.data?.apps || []);
      } else if (response.status === 401) {
        // Invalid admin key
        setApiKeys([]);
      }
    } catch (error) {
      console.error('Failed to load API keys:', error);
      setApiKeys([]);
    } finally {
      setLoadingKeys(false);
    }
  };

  const handleCreateApiKey = async () => {
    if (!newAppName || !newAppEmail) {
      setCreateError('App name and email are required');
      return;
    }

    setCreatingKey(true);
    setCreateError(null);

    try {
      const response = await fetch(`${import.meta.env.VITE_API_BASE_URL}/admin/apps/register`, {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${adminApiKey}`,
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({
          app_name: newAppName,
          contact_email: newAppEmail,
          app_description: newAppDescription || undefined
        })
      });

      const data = await response.json();
      
      if (response.ok) {
        // Show success and refresh the list
        alert(`API Key created successfully for "${data.data.app_name}"!\n\nUse the "Copy API Key" button in the table to retrieve it.`);
        setShowCreateModal(false);
        setNewAppName('');
        setNewAppEmail('');
        setNewAppDescription('');
        loadApiKeys();
      } else {
        setCreateError(data.error || 'Failed to create API key');
      }
    } catch (error) {
      console.error('Failed to create API key:', error);
      setCreateError('Network error - please try again');
    } finally {
      setCreatingKey(false);
    }
  };

  const handleAdminKeyChange = (value) => {
    setAdminApiKey(value);
    localStorage.setItem('admin_api_key', value);
  };

  const copyToClipboard = (text) => {
    navigator.clipboard.writeText(text).then(() => {
      // Could show a toast notification here
    });
  };

  const copyApiKey = async (appId) => {
    setCopyingKey(true);
    try {
      const response = await fetch(`http://localhost:3001/api/v1/admin/apps/${appId}/api-key`, {
        method: 'GET',
        headers: {
          'Authorization': `Bearer ${adminApiKey}`,
          'Content-Type': 'application/json',
        },
      });

      const data = await response.json();
      
      if (response.ok && data.success) {
        await navigator.clipboard.writeText(data.data.api_key);
        // Could show success notification here
      } else {
        console.error('Failed to retrieve API key:', data.error);
        alert('Failed to retrieve API key: ' + (data.error || 'Unknown error'));
      }
    } catch (error) {
      console.error('Error copying API key:', error);
      alert('Error copying API key: ' + error.message);
    } finally {
      setCopyingKey(false);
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

        {/* API Key Management */}
        <div className="card lg:col-span-2">
          <div className="card-header flex justify-between items-center">
            <h2 className="text-lg font-semibold">API Key Management</h2>
            <button
              onClick={() => setShowCreateModal(true)}
              className="btn-primary text-sm"
              disabled={!adminApiKey}
            >
              Create New API Key
            </button>
          </div>
          
          <div className="space-y-4">
            {/* Admin API Key Input */}
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">
                Admin API Key (Required for Management)
              </label>
              <div className="flex items-center space-x-2">
                <input
                  type="password"
                  value={adminApiKey}
                  onChange={(e) => handleAdminKeyChange(e.target.value)}
                  placeholder="Enter your admin API key"
                  className="flex-1 px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-primary-500 focus:border-primary-500 text-sm"
                />
                <button
                  onClick={loadApiKeys}
                  className="btn-outline text-sm"
                  disabled={!adminApiKey || loadingKeys}
                >
                  {loadingKeys ? 'Loading...' : 'Load Keys'}
                </button>
              </div>
              <p className="text-xs text-gray-500 mt-1">
                Enter your admin API key to manage application API keys. This is stored locally in your browser.
              </p>
            </div>

            {/* API Keys Table */}
            {adminApiKey && (
              <div className="border-t border-gray-200 pt-4">
                <h3 className="text-sm font-medium text-gray-700 mb-3">Registered Applications</h3>
                {loadingKeys ? (
                  <p className="text-sm text-gray-500">Loading API keys...</p>
                ) : apiKeys.length === 0 ? (
                  <p className="text-sm text-gray-500">No API keys found. Create your first one above.</p>
                ) : (
                  <div className="overflow-x-auto">
                    <table className="min-w-full divide-y divide-gray-200">
                      <thead className="bg-gray-50">
                        <tr>
                          <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                            App Name
                          </th>
                          <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                            Contact Email
                          </th>
                          <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                            API Key
                          </th>
                          <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                            Created
                          </th>
                          <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                            Actions
                          </th>
                        </tr>
                      </thead>
                      <tbody className="bg-white divide-y divide-gray-200">
                        {apiKeys.map((app) => (
                          <tr key={app.id}>
                            <td className="px-6 py-4 whitespace-nowrap text-sm font-medium text-gray-900">
                              {app.name}
                            </td>
                            <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-500">
                              {app.contact_email || '-'}
                            </td>
                            <td className="px-6 py-4 whitespace-nowrap text-sm">
                              <button
                                onClick={() => copyApiKey(app.id)}
                                disabled={copyingKey}
                                className="text-primary-600 hover:text-primary-900 font-medium disabled:opacity-50"
                              >
                                {copyingKey ? 'Copying...' : 'Copy API Key'}
                              </button>
                            </td>
                            <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-500">
                              {new Date(app.created).toLocaleDateString()}
                            </td>
                            <td className="px-6 py-4 whitespace-nowrap text-sm">
                              <button
                                onClick={() => copyToClipboard(app.id)}
                                className="text-primary-600 hover:text-primary-900 mr-3"
                              >
                                Copy ID
                              </button>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Create API Key Modal */}
      <Modal
        isOpen={showCreateModal}
        onClose={() => {
          setShowCreateModal(false);
          setCreateError(null);
        }}
        title="Create New API Key"
      >
        <div className="space-y-4">
          {createError && (
            <div className="bg-red-50 border border-red-200 text-red-600 px-4 py-3 rounded-md text-sm">
              {createError}
            </div>
          )}
          
          <div>
            <label htmlFor="app-name" className="block text-sm font-medium text-gray-700">
              App Name *
            </label>
            <input
              type="text"
              id="app-name"
              value={newAppName}
              onChange={(e) => setNewAppName(e.target.value)}
              className="mt-1 block w-full px-3 py-2 border border-gray-300 rounded-md shadow-sm focus:outline-none focus:ring-primary-500 focus:border-primary-500 sm:text-sm"
              placeholder="My Application"
            />
          </div>

          <div>
            <label htmlFor="app-email" className="block text-sm font-medium text-gray-700">
              Contact Email *
            </label>
            <input
              type="email"
              id="app-email"
              value={newAppEmail}
              onChange={(e) => setNewAppEmail(e.target.value)}
              className="mt-1 block w-full px-3 py-2 border border-gray-300 rounded-md shadow-sm focus:outline-none focus:ring-primary-500 focus:border-primary-500 sm:text-sm"
              placeholder="dev@example.com"
            />
          </div>

          <div>
            <label htmlFor="app-description" className="block text-sm font-medium text-gray-700">
              Description (Optional)
            </label>
            <textarea
              id="app-description"
              value={newAppDescription}
              onChange={(e) => setNewAppDescription(e.target.value)}
              rows={3}
              className="mt-1 block w-full px-3 py-2 border border-gray-300 rounded-md shadow-sm focus:outline-none focus:ring-primary-500 focus:border-primary-500 sm:text-sm"
              placeholder="Brief description of your application"
            />
          </div>

          <div className="flex justify-end space-x-3 pt-4">
            <button
              type="button"
              onClick={() => {
                setShowCreateModal(false);
                setCreateError(null);
              }}
              className="btn-outline"
              disabled={creatingKey}
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={handleCreateApiKey}
              className="btn-primary"
              disabled={creatingKey || !newAppName || !newAppEmail}
            >
              {creatingKey ? 'Creating...' : 'Create API Key'}
            </button>
          </div>
        </div>
      </Modal>
    </div>
  );
};

export default Settings;