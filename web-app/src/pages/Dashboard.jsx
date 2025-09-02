import React, { useState, useEffect, useCallback } from 'react';
import { Link } from 'react-router-dom';
import { format, subDays, startOfDay, endOfDay, isValid, parseISO } from 'date-fns';
import { useAnalytics } from '../hooks/useAnalytics';
import { useDateRangeInput } from '../hooks/useDateRangeInput';
import StatCard from '../components/StatCard';
import { SessionTrendChart, ErrorRateChart } from '../components/Chart';
import DateRangeInput from '../components/DateRangeInput';
import LoadingSpinner from '../components/LoadingSpinner';
import Icon from '../components/Icon';

const Dashboard = () => {
  const {
    inputValues,
    dateRange,
    dateValidation,
    handleDateInputChange
  } = useDateRangeInput({ defaultDays: 30 });

  const { overview, apps } = useAnalytics({ dateRange });


  // Process chart data from API
  const processSessionTrends = (overviewData) => {
    // Use real trend data from API if available
    if (overviewData?.session_trend && overviewData.session_trend.length > 0) {
      // Determine date format based on range length
      const fromDate = new Date(dateRange.from);
      const toDate = new Date(dateRange.to);
      const days = Math.ceil((toDate - fromDate) / (1000 * 60 * 60 * 24));
      
      // Choose format based on range: short ranges show day/month, longer ranges show month/year
      const dateFormat = days <= 31 ? 'MMM dd' : days <= 90 ? 'MMM dd' : 'MMM yyyy';
      
      return overviewData.session_trend.map(item => ({
        date: format(new Date(item.date), dateFormat),
        sessions: item.sessions
      }));
    }
    
    // Fallback to empty array if no data
    return [];
  };

  const processErrorRates = (overviewData) => {
    // Use real error trend data from API if available
    if (overviewData?.error_trend && overviewData.error_trend.length > 0) {
      // Determine date format based on range length
      const fromDate = new Date(dateRange.from);
      const toDate = new Date(dateRange.to);
      const days = Math.ceil((toDate - fromDate) / (1000 * 60 * 60 * 24));
      
      // Choose format based on range: short ranges show day/month, longer ranges show month/year
      const dateFormat = days <= 31 ? 'MMM dd' : days <= 90 ? 'MMM dd' : 'MMM yyyy';
      
      return overviewData.error_trend.map(item => ({
        date: format(new Date(item.date), dateFormat),
        errorRate: item.errorRate
      }));
    }
    
    // Fallback to empty array if no data
    return [];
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

      {/* Date Range Selector */}
      <DateRangeInput
        inputValues={inputValues}
        dateValidation={dateValidation}
        handleDateInputChange={handleDateInputChange}
        variant="columns"
        showLabel={false}
      />

      {/* Stats Overview */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
        <StatCard
          title="Total Sessions"
          value={overview.data?.data?.overview?.total_sessions}
          icon="session"
          loading={overview.loading}
          error={overview.error}
          colorScheme="blue"
        />
        <StatCard
          title="Active Identities"
          value={overview.data?.data?.overview?.active_identities}
          icon="identity"
          loading={overview.loading}
          error={overview.error}
          colorScheme="green"
        />
        <StatCard
          title="Total Actions"
          value={overview.data?.data?.overview?.total_actions}
          icon="actions"
          loading={overview.loading}
          error={overview.error}
          colorScheme="purple"
        />
        <StatCard
          title="Error Rate"
          value={overview.data?.data?.overview?.error_rate 
            ? `${overview.data.data.overview.error_rate.toFixed(1)}%` 
            : '0.0%'
          }
          icon="bug"
          loading={overview.loading}
          error={overview.error}
          colorScheme="red"
        />
      </div>

      {/* Charts Section */}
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
            {overview.data?.data?.recent_sessions?.slice(0, 5).map((session) => (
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
                    {session.app_name}
                  </p>
                  <p className="text-xs text-gray-500">
                    {format(new Date(session.started), 'MMM dd, yyyy HH:mm')}
                  </p>
                </div>
                <div className="text-gray-400">→</div>
              </Link>
            ))}
            
            {(!overview.data?.data?.recent_sessions || 
              overview.data.data.recent_sessions.length === 0) && (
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
  );
};

export default Dashboard;