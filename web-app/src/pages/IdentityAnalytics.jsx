import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { format, subDays } from 'date-fns';
import { useAnalytics } from '../hooks/useAnalytics';
import StatCard from '../components/StatCard';
import Chart from '../components/Chart';
import { SkeletonTable } from '../components/LoadingSpinner';
import Icon from '../components/Icon';

const IdentityAnalytics = () => {
  const [dateRange, setDateRange] = useState({
    from: format(subDays(new Date(), 30), 'yyyy-MM-dd'),
    to: format(new Date(), 'yyyy-MM-dd')
  });
  const [sortBy, setSortBy] = useState('latest_activity');

  // Use the useAnalytics hook to get data
  const { overview, apps, loading, error } = useAnalytics({ dateRange });
  
  // Create compatibility objects for the existing code
  const sessionsData = {
    data: overview,
    loading: loading,
    error: error
  };
  
  const appsData = {
    data: apps,
    loading: loading,
    error: error
  };

  // Process identity data from sessions and apps
  const processIdentityData = React.useMemo(() => {
    if (!appsData.data?.data?.apps) return [];
    
    const identityMap = new Map();
    
    // Process each app's IAU combinations to build identity profiles
    appsData.data.data.apps.forEach(app => {
      // Note: This is mock processing since we don't have direct identity data
      // In a real implementation, you'd have an identity-specific endpoint
      for (let i = 0; i < app.statistics.unique_identities; i++) {
        const mockIdentityId = `identity-${app.id}-${i}`;
        
        if (!identityMap.has(mockIdentityId)) {
          identityMap.set(mockIdentityId, {
            id: mockIdentityId,
            hardware_signature: `device-${mockIdentityId.substring(0, 8)}...`,
            apps_used: [],
            total_sessions: 0,
            total_actions: 0,
            total_errors: 0,
            first_seen: new Date(Date.now() - Math.random() * 90 * 24 * 60 * 60 * 1000),
            latest_activity: new Date(Date.now() - Math.random() * 7 * 24 * 60 * 60 * 1000),
          });
        }
        
        const identity = identityMap.get(mockIdentityId);
        identity.apps_used.push({
          app_id: app.id,
          app_name: app.name,
          sessions: Math.ceil(app.statistics.total_sessions / app.statistics.unique_identities),
          actions: Math.ceil(app.statistics.total_actions / app.statistics.unique_identities),
          errors: Math.ceil(app.statistics.total_errors / app.statistics.unique_identities),
        });
        
        identity.total_sessions += Math.ceil(app.statistics.total_sessions / app.statistics.unique_identities);
        identity.total_actions += Math.ceil(app.statistics.total_actions / app.statistics.unique_identities);
        identity.total_errors += Math.ceil(app.statistics.total_errors / app.statistics.unique_identities);
      }
    });
    
    return Array.from(identityMap.values());
  }, [appsData.data]);

  const sortedIdentities = React.useMemo(() => {
    const identities = [...processIdentityData];
    
    identities.sort((a, b) => {
      switch (sortBy) {
        case 'apps':
          return b.apps_used.length - a.apps_used.length;
        case 'sessions':
          return b.total_sessions - a.total_sessions;
        case 'actions':
          return b.total_actions - a.total_actions;
        case 'first_seen':
          return new Date(a.first_seen) - new Date(b.first_seen);
        case 'latest_activity':
        default:
          return new Date(b.latest_activity) - new Date(a.latest_activity);
      }
    });
    
    return identities;
  }, [processIdentityData, sortBy]);

  const aggregateStats = React.useMemo(() => {
    if (!sortedIdentities.length) return null;
    
    return {
      totalIdentities: sortedIdentities.length,
      totalSessions: sortedIdentities.reduce((sum, id) => sum + id.total_sessions, 0),
      totalActions: sortedIdentities.reduce((sum, id) => sum + id.total_actions, 0),
      avgAppsPerIdentity: sortedIdentities.reduce((sum, id) => sum + id.apps_used.length, 0) / sortedIdentities.length,
      mostActiveIdentity: sortedIdentities.reduce((max, id) => 
        id.total_sessions > (max?.total_sessions || 0) ? id : max, null
      ),
    };
  }, [sortedIdentities]);

  const processAppUsageChart = () => {
    const appUsage = {};
    sortedIdentities.forEach(identity => {
      identity.apps_used.forEach(app => {
        appUsage[app.app_name] = (appUsage[app.app_name] || 0) + 1;
      });
    });
    
    return Object.entries(appUsage)
      .sort(([,a], [,b]) => b - a)
      .slice(0, 10)
      .map(([name, count]) => ({
        name: name.length > 15 ? name.substring(0, 15) + '...' : name,
        value: count,
      }));
  };

  const processActivityDistribution = () => {
    const distribution = {
      'High (>50 sessions)': 0,
      'Medium (10-50 sessions)': 0,
      'Low (1-9 sessions)': 0,
      'Inactive (0 sessions)': 0,
    };
    
    sortedIdentities.forEach(identity => {
      if (identity.total_sessions > 50) {
        distribution['High (>50 sessions)']++;
      } else if (identity.total_sessions >= 10) {
        distribution['Medium (10-50 sessions)']++;
      } else if (identity.total_sessions > 0) {
        distribution['Low (1-9 sessions)']++;
      } else {
        distribution['Inactive (0 sessions)']++;
      }
    });
    
    return Object.entries(distribution).map(([name, value]) => ({ name, value }));
  };

  return (
    <div className="space-y-6">
      {/* Page Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">Identity Analytics</h1>
          <p className="mt-1 text-sm text-gray-500">
            Device and user behavior insights across applications
          </p>
        </div>
        <div className="mt-4 sm:mt-0 flex space-x-3">
          <button
            onClick={() => {
              sessionsData.execute();
              appsData.execute();
            }}
            disabled={sessionsData.loading || appsData.loading}
            className="btn-outline"
          >
            <Icon name="refresh" size={16} className="inline mr-1" />
            Refresh
          </button>
        </div>
      </div>

      {/* Filters */}
      <div className="bg-white p-4 rounded-lg border shadow-sm">
        <div className="flex flex-wrap items-center gap-4">
          <div className="flex items-center gap-2">
            <label className="text-sm font-medium text-gray-700">Date Range:</label>
            <input
              type="date"
              value={dateRange.from}
              onChange={(e) => setDateRange({ ...dateRange, from: e.target.value })}
              className="input text-sm"
            />
            <span className="text-gray-500">to</span>
            <input
              type="date"
              value={dateRange.to}
              onChange={(e) => setDateRange({ ...dateRange, to: e.target.value })}
              className="input text-sm"
            />
          </div>
          
          <div className="flex items-center gap-2">
            <label className="text-sm font-medium text-gray-700">Sort by:</label>
            <select
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value)}
              className="select text-sm"
            >
              <option value="latest_activity">Latest Activity</option>
              <option value="apps">Apps Used</option>
              <option value="sessions">Session Count</option>
              <option value="actions">Action Count</option>
              <option value="first_seen">First Seen</option>
            </select>
          </div>
        </div>
      </div>

      {/* Aggregate Statistics */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
        <StatCard
          title="Total Identities"
          value={aggregateStats?.totalIdentities}
          icon="identity"
          loading={appsData.loading}
          error={appsData.error}
          colorScheme="blue"
        />
        <StatCard
          title="Total Sessions"
          value={aggregateStats?.totalSessions}
          icon="target"
          loading={appsData.loading}
          error={appsData.error}
          colorScheme="green"
        />
        <StatCard
          title="Total Actions"
          value={aggregateStats?.totalActions}
          icon="actions"
          loading={appsData.loading}
          error={appsData.error}
          colorScheme="purple"
        />
        <StatCard
          title="Avg Apps/Identity"
          value={aggregateStats?.avgAppsPerIdentity?.toFixed(1)}
          icon="apps"
          loading={appsData.loading}
          error={appsData.error}
          colorScheme="orange"
        />
      </div>

      {/* Charts */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <Chart
          type="bar"
          data={processAppUsageChart()}
          xKey="name"
          yKey="value"
          title="Most Used Apps by Identity Count"
          height={300}
          loading={appsData.loading}
          error={appsData.error}
        />

        <Chart
          type="pie"
          data={processActivityDistribution()}
          xKey="name"
          yKey="value"
          title="Identity Activity Distribution"
          height={300}
          loading={appsData.loading}
          error={appsData.error}
        />
      </div>

      {/* Identities Table */}
      <div className="card">
        <div className="card-header">
          <h2 className="text-xl font-semibold">Identities</h2>
          <p className="text-sm text-gray-500 mt-1">
            Individual devices and their app usage patterns
          </p>
        </div>

        {appsData.loading ? (
          <SkeletonTable rows={10} cols={7} />
        ) : appsData.error ? (
          <div className="text-center py-8 text-red-600">
            <div className="text-4xl mb-2">⚠️</div>
            <p>Error loading identity data</p>
            <p className="text-sm text-red-500">{appsData.error.message}</p>
          </div>
        ) : sortedIdentities.length === 0 ? (
          <div className="text-center py-8 text-gray-500">
            <div className="flex justify-center mb-2">
              <Icon name="identity" size={48} />
            </div>
            <p>No identities found</p>
            <p className="text-sm">Identities will appear here once apps start logging telemetry</p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="table-auto">
              <thead>
                <tr>
                  <th>Identity</th>
                  <th>Apps Used</th>
                  <th>Total Sessions</th>
                  <th>Total Actions</th>
                  <th>Errors</th>
                  <th>First Seen</th>
                  <th>Latest Activity</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                {sortedIdentities.slice(0, 20).map((identity) => (
                  <tr key={identity.id} className="hover:bg-gray-50">
                    <td>
                      <div className="font-mono text-sm">
                        {identity.hardware_signature}
                      </div>
                      <div className="text-xs text-gray-500">
                        {identity.id.substring(0, 8)}...
                      </div>
                    </td>
                    <td>
                      <div className="font-medium">{identity.apps_used.length}</div>
                      {identity.apps_used.length > 0 && (
                        <div className="text-sm text-gray-500">
                          {identity.apps_used[0].app_name}
                          {identity.apps_used.length > 1 && ` +${identity.apps_used.length - 1} more`}
                        </div>
                      )}
                    </td>
                    <td>
                      <span className="font-medium">{identity.total_sessions}</span>
                    </td>
                    <td>
                      <span className="font-medium">{identity.total_actions}</span>
                    </td>
                    <td>
                      {identity.total_errors > 0 ? (
                        <span className="badge badge-danger">
                          {identity.total_errors}
                        </span>
                      ) : (
                        <span className="text-gray-400">0</span>
                      )}
                    </td>
                    <td>
                      <div className="text-sm">
                        {format(identity.first_seen, 'MMM dd, yyyy')}
                      </div>
                    </td>
                    <td>
                      <div className="text-sm">
                        {format(identity.latest_activity, 'MMM dd, HH:mm')}
                      </div>
                      <div className="text-xs text-gray-500">
                        {format(identity.latest_activity, 'yyyy')}
                      </div>
                    </td>
                    <td>
                      <Link
                        to={`/identities/${identity.id}`}
                        state={{
                          from: 'identities',
                          returnPath: '/identities'
                        }}
                        className="btn-outline text-sm"
                      >
                        View Details
                      </Link>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {sortedIdentities.length > 20 && (
          <div className="px-6 py-3 bg-gray-50 border-t text-center">
            <p className="text-sm text-gray-600">
              Showing first 20 of {sortedIdentities.length} identities
            </p>
          </div>
        )}
      </div>
    </div>
  );
};

export default IdentityAnalytics;