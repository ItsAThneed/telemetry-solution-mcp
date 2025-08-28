import React, { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { format, subDays, startOfDay, endOfDay } from 'date-fns';
import { useAnalytics } from '../hooks/useAnalytics';
import StatCard from '../components/StatCard';
import { SessionTrendChart, ErrorRateChart } from '../components/Chart';
import LoadingSpinner from '../components/LoadingSpinner';
import Icon from '../components/Icon';

const Dashboard = () => {
  const [dateRange, setDateRange] = useState({
    from: format(subDays(new Date(), 30), 'yyyy-MM-dd'),
    to: format(new Date(), 'yyyy-MM-dd')
  });

  const { overview, apps } = useAnalytics({ dateRange });

  // Handle date range changes
  const handleDateRangeChange = (newDateRange) => {
    setDateRange(newDateRange);
  };

  // Sample data processing for charts (replace with real data processing)
  const processSessionTrends = (overviewData) => {
    // Generate sample trend data based on current stats
    const fromDate = new Date(dateRange.from);
    const toDate = new Date(dateRange.to);
    const days = Math.ceil((toDate - fromDate) / (1000 * 60 * 60 * 24)) + 1;
    const baseValue = overviewData?.overview?.total_sessions || 0;
    
    return Array.from({ length: Math.min(days, 90) }, (_, i) => ({
      date: format(new Date(fromDate.getTime() + i * 24 * 60 * 60 * 1000), 'MMM dd'),
      sessions: Math.max(0, Math.floor(baseValue / days * (0.5 + Math.random()))),
    }));
  };


  const processErrorRates = (overviewData) => {
    // Generate sample error rate data based on date range
    const fromDate = new Date(dateRange.from);
    const toDate = new Date(dateRange.to);
    const days = Math.ceil((toDate - fromDate) / (1000 * 60 * 60 * 24)) + 1;
    const baseErrorRate = overviewData?.overview?.error_rate || 0;
    
    // Show max 30 days for error rate chart
    const chartDays = Math.min(days, 30);
    const startDate = days > 30 ? subDays(toDate, 29) : fromDate;
    
    return Array.from({ length: chartDays }, (_, i) => ({
      date: format(new Date(startDate.getTime() + i * 24 * 60 * 60 * 1000), 'MMM dd'),
      errorRate: Math.max(0, baseErrorRate * (0.5 + Math.random())),
    }));
  };

  const refreshData = () => {
    overview.execute();
    apps.execute();
  };

  return (
    <div className="space-y-6">
      {/* Page Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">Dashboard</h1>
          <p className="mt-1 text-sm text-gray-500">
            Comprehensive overview of your telemetry analytics
          </p>
        </div>
        <div className="mt-4 sm:mt-0 flex space-x-3">
          <button
            onClick={refreshData}
            disabled={overview.loading || apps.loading}
            className="btn-outline"
          >
            {overview.loading || apps.loading ? (
              <LoadingSpinner size="sm" />
            ) : (
              <Icon name="refresh" size={16} className="mr-1" />
            )}
            Refresh
          </button>
        </div>
      </div>

      {/* Date Range Filter */}
      <div className="bg-white p-4 rounded-lg border shadow-sm">
        <div className="flex flex-wrap items-center gap-4">
          <label className="text-sm font-medium text-gray-700">Date Range:</label>
          <input
            type="date"
            value={dateRange.from}
            onChange={(e) => handleDateRangeChange({ ...dateRange, from: e.target.value })}
            className="input text-sm"
          />
          <span className="text-gray-500">to</span>
          <input
            type="date"
            value={dateRange.to}
            onChange={(e) => handleDateRangeChange({ ...dateRange, to: e.target.value })}
            className="input text-sm"
          />
          <button
            onClick={() => handleDateRangeChange({
              from: format(subDays(new Date(), 7), 'yyyy-MM-dd'),
              to: format(new Date(), 'yyyy-MM-dd')
            })}
            className="btn-outline text-sm"
          >
            Last 7 days
          </button>
          <button
            onClick={() => handleDateRangeChange({
              from: format(subDays(new Date(), 30), 'yyyy-MM-dd'),
              to: format(new Date(), 'yyyy-MM-dd')
            })}
            className="btn-outline text-sm"
          >
            Last 30 days
          </button>
        </div>
      </div>

      {/* Key Metrics */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
        <StatCard
          title="Total Apps"
          value={overview.data?.data?.overview?.total_apps}
          icon="apps"
          loading={overview.loading}
          error={overview.error}
          colorScheme="blue"
          onClick={() => {/* Navigate to apps */}}
        />
        
        <StatCard
          title="Total Sessions"
          value={overview.data?.data?.overview?.total_sessions}
          subtitle="across all apps"
          icon="target"
          loading={overview.loading}
          error={overview.error}
          colorScheme="green"
        />
        
        <StatCard
          title="Active Identities"
          value={overview.data?.data?.overview?.total_identities}
          subtitle="unique devices"
          icon="identity"
          loading={overview.loading}
          error={overview.error}
          colorScheme="purple"
          onClick={() => {/* Navigate to identities */}}
        />
        
        <StatCard
          title="Error Rate"
          value={`${overview.data?.data?.overview?.error_rate || 0}%`}
          subtitle="of sessions with errors"
          icon="error"
          loading={overview.loading}
          error={overview.error}
          colorScheme={
            (overview.data?.data?.overview?.error_rate || 0) > 5 ? 'red' : 
            (overview.data?.data?.overview?.error_rate || 0) > 2 ? 'orange' : 'green'
          }
        />
      </div>

      {/* Additional Stats Row */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        <StatCard
          title="Total Actions"
          value={overview.data?.data?.overview?.total_actions}
          subtitle="user interactions logged"
          icon="actions"
          loading={overview.loading}
          error={overview.error}
          colorScheme="primary"
        />
        
        <StatCard
          title="Application Errors"
          value={overview.data?.data?.overview?.total_errors}
          subtitle="system errors logged"
          icon="bug"
          loading={overview.loading}
          error={overview.error}
          colorScheme="red"
        />
        
        <StatCard
          title="User Feedback"
          value={overview.data?.data?.overview?.total_feedback}
          subtitle="feedback submissions"
          icon="feedback"
          loading={overview.loading}
          error={overview.error}
          colorScheme="green"
        />
      </div>

      {/* Charts Row */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <SessionTrendChart
          data={processSessionTrends(overview.data?.data)}
          loading={overview.loading}
          error={overview.error}
        />
        
        <ErrorRateChart
          data={processErrorRates(overview.data?.data)}
          loading={overview.loading}
          error={overview.error}
        />
      </div>

      {/* Recent Sessions */}
      <div className="card">
        <div className="card-header">
          <h3 className="text-lg font-semibold">Recent Sessions</h3>
          <Link to="/sessions" className="text-sm text-primary-600 hover:text-primary-700">
            View all →
          </Link>
        </div>
        
        {overview.loading ? (
          <div className="space-y-4">
            {Array.from({ length: 5 }).map((_, i) => (
              <div key={i} className="animate-pulse flex items-center space-x-4">
                <div className="w-8 h-8 bg-gray-200 rounded-full"></div>
                <div className="flex-1 space-y-2">
                  <div className="h-4 bg-gray-200 rounded w-3/4"></div>
                  <div className="h-3 bg-gray-200 rounded w-1/2"></div>
                </div>
              </div>
            ))}
          </div>
        ) : (
          <div className="space-y-4">
            {overview.data?.data?.recent_activity?.latest_sessions?.slice(0, 5).map((session) => (
              <Link
                key={session.id}
                to={`/sessions/${session.id}`}
                className="flex items-center space-x-4 p-3 rounded-lg hover:bg-gray-50 transition-colors"
              >
                <div className="w-8 h-8 bg-primary-100 rounded-full flex items-center justify-center">
                  <Icon name="session" size={20} />
                </div>
                <div className="flex-1">
                  <p className="text-sm font-medium text-gray-900">
                    {session.app_name} v{session.app_version}
                  </p>
                  <p className="text-xs text-gray-500">
                    {format(new Date(session.started), 'MMM dd, yyyy HH:mm')}
                  </p>
                </div>
                <div className="text-gray-400">→</div>
              </Link>
            ))}
            
            {(!overview.data?.data?.recent_activity?.latest_sessions || 
              overview.data.data.recent_activity.latest_sessions.length === 0) && (
              <div className="text-center py-6 text-gray-500">
                <div className="flex justify-center mb-2">
                  <Icon name="session" size={48} />
                </div>
                <p>No recent sessions</p>
              </div>
            )}
          </div>
        )}
        </div>
      </div>

      {/* Quick Links */}
      <div className="bg-white rounded-lg border shadow-sm p-6">
        <h3 className="text-lg font-semibold text-gray-900 mb-4">Quick Links</h3>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <Link
            to="/apps"
            className="flex items-center p-4 border rounded-lg hover:bg-gray-50 transition-colors"
          >
            <Icon name="apps" size={24} className="mr-3" />
            <div>
              <p className="font-medium text-gray-900">App Analytics</p>
              <p className="text-sm text-gray-500">Analyze app performance</p>
            </div>
          </Link>
          
          <Link
            to="/identities"
            className="flex items-center p-4 border rounded-lg hover:bg-gray-50 transition-colors"
          >
            <Icon name="identity" size={24} className="mr-3" />
            <div>
              <p className="font-medium text-gray-900">Identity Analytics</p>
              <p className="text-sm text-gray-500">User behavior insights</p>
            </div>
          </Link>
          
          <Link
            to="/errors"
            className="flex items-center p-4 border rounded-lg hover:bg-gray-50 transition-colors"
          >
            <Icon name="error" size={24} className="mr-3" />
            <div>
              <p className="font-medium text-gray-900">Error Monitoring</p>
              <p className="text-sm text-gray-500">Track issues and feedback</p>
            </div>
          </Link>
          
          <Link
            to="/settings"
            className="flex items-center p-4 border rounded-lg hover:bg-gray-50 transition-colors"
          >
            <Icon name="settings" size={24} className="mr-3" />
            <div>
              <p className="font-medium text-gray-900">Settings</p>
              <p className="text-sm text-gray-500">Configure dashboard</p>
            </div>
          </Link>
        </div>
      </div>
    </div>
  );
};

export default Dashboard;