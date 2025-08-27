import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { format, subDays } from 'date-fns';
import { useAnalytics } from '../hooks/useAnalytics';
import StatCard from '../components/StatCard';
import Chart from '../components/Chart';
import { SkeletonTable } from '../components/LoadingSpinner';

const AppAnalytics = () => {
  const [dateRange, setDateRange] = useState({
    from: format(subDays(new Date(), 30), 'yyyy-MM-dd'),
    to: format(new Date(), 'yyyy-MM-dd')
  });
  const [sortBy, setSortBy] = useState('latest_session');
  const [filterVersion, setFilterVersion] = useState('all');

  const { apps } = useAnalytics({ dateRange });

  const processedApps = React.useMemo(() => {
    if (!apps.data?.data?.apps) return [];
    
    let processed = [...apps.data.data.apps];
    
    // Apply sorting
    processed.sort((a, b) => {
      switch (sortBy) {
        case 'name':
          return a.name.localeCompare(b.name);
        case 'sessions':
          return b.statistics.total_sessions - a.statistics.total_sessions;
        case 'users':
          return b.statistics.unique_identities - a.statistics.unique_identities;
        case 'errors':
          return b.statistics.total_errors - a.statistics.total_errors;
        case 'latest_session':
        default:
          return new Date(b.statistics.latest_session || 0) - new Date(a.statistics.latest_session || 0);
      }
    });
    
    return processed;
  }, [apps.data, sortBy]);

  const aggregateStats = React.useMemo(() => {
    if (!processedApps.length) return null;
    
    return {
      totalApps: processedApps.length,
      totalSessions: processedApps.reduce((sum, app) => sum + app.statistics.total_sessions, 0),
      totalIdentities: processedApps.reduce((sum, app) => sum + app.statistics.unique_identities, 0),
      totalErrors: processedApps.reduce((sum, app) => sum + app.statistics.total_errors, 0),
      avgSessionDuration: Math.round(
        processedApps.reduce((sum, app) => sum + app.statistics.average_session_duration_ms, 0) / processedApps.length
      ),
    };
  }, [processedApps]);

  const formatDuration = (ms) => {
    if (!ms || ms < 1000) return '< 1s';
    if (ms < 60000) return `${(ms / 1000).toFixed(1)}s`;
    return `${(ms / 60000).toFixed(1)}m`;
  };

  const getHealthColor = (errorRate) => {
    if (errorRate > 5) return 'text-red-600 bg-red-50';
    if (errorRate > 2) return 'text-yellow-600 bg-yellow-50';
    return 'text-green-600 bg-green-50';
  };

  return (
    <div className="space-y-6">
      {/* Page Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">App Analytics</h1>
          <p className="mt-1 text-sm text-gray-500">
            Detailed insights into application performance and usage
          </p>
        </div>
        <div className="mt-4 sm:mt-0 flex space-x-3">
          <button
            onClick={() => apps.execute()}
            disabled={apps.loading}
            className="btn-outline"
          >
            🔄 Refresh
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
              <option value="latest_session">Latest Activity</option>
              <option value="name">App Name</option>
              <option value="sessions">Session Count</option>
              <option value="users">User Count</option>
              <option value="errors">Error Count</option>
            </select>
          </div>
        </div>
      </div>

      {/* Aggregate Statistics */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-5 gap-4">
        <StatCard
          title="Total Apps"
          value={aggregateStats?.totalApps}
          icon="📱"
          loading={apps.loading}
          error={apps.error}
          colorScheme="blue"
        />
        <StatCard
          title="Total Sessions"
          value={aggregateStats?.totalSessions}
          icon="🎯"
          loading={apps.loading}
          error={apps.error}
          colorScheme="green"
        />
        <StatCard
          title="Active Identities"
          value={aggregateStats?.totalIdentities}
          icon="👤"
          loading={apps.loading}
          error={apps.error}
          colorScheme="purple"
        />
        <StatCard
          title="Total Errors"
          value={aggregateStats?.totalErrors}
          icon="⚠️"
          loading={apps.loading}
          error={apps.error}
          colorScheme="red"
        />
        <StatCard
          title="Avg Session Duration"
          value={formatDuration(aggregateStats?.avgSessionDuration)}
          icon="⏱️"
          loading={apps.loading}
          error={apps.error}
          colorScheme="orange"
        />
      </div>

      {/* Apps Table */}
      <div className="card">
        <div className="card-header">
          <h2 className="text-xl font-semibold">Applications</h2>
        </div>

        {apps.loading ? (
          <SkeletonTable rows={5} cols={6} />
        ) : apps.error ? (
          <div className="text-center py-8 text-red-600">
            <div className="text-4xl mb-2">⚠️</div>
            <p>Error loading apps data</p>
            <p className="text-sm text-red-500">{apps.error.message}</p>
          </div>
        ) : processedApps.length === 0 ? (
          <div className="text-center py-8 text-gray-500">
            <div className="text-4xl mb-2">📱</div>
            <p>No applications found</p>
            <p className="text-sm">Apps will appear here once they start logging telemetry</p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="table-auto">
              <thead>
                <tr>
                  <th>Application</th>
                  <th>Sessions</th>
                  <th>Identities</th>
                  <th>Versions</th>
                  <th>Avg Duration</th>
                  <th>Health</th>
                  <th>Last Activity</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                {processedApps.map((app) => {
                  const errorRate = app.statistics.total_sessions > 0 
                    ? (app.statistics.total_errors / app.statistics.total_sessions) * 100 
                    : 0;
                  
                  const versions = Object.keys(app.statistics.version_distribution || {});
                  const primaryVersion = versions.sort((a, b) => 
                    (app.statistics.version_distribution[b] || 0) - 
                    (app.statistics.version_distribution[a] || 0)
                  )[0];

                  return (
                    <tr key={app.id} className="hover:bg-gray-50">
                      <td>
                        <Link 
                          to={`/apps/${app.id}`}
                          className="font-medium text-primary-600 hover:text-primary-700"
                        >
                          {app.name}
                        </Link>
                        <div className="text-sm text-gray-500">
                          {app.created ? `Created ${format(new Date(app.created), 'MMM dd, yyyy')}` : 'Creation date unknown'}
                        </div>
                      </td>
                      <td>
                        <div className="font-medium">{app.statistics.total_sessions.toLocaleString()}</div>
                        <div className="text-sm text-gray-500">total</div>
                      </td>
                      <td>
                        <div className="font-medium">{app.statistics.unique_identities.toLocaleString()}</div>
                        <div className="text-sm text-gray-500">unique</div>
                      </td>
                      <td>
                        <div className="font-medium">{primaryVersion || 'Unknown'}</div>
                        <div className="text-sm text-gray-500">
                          {versions.length > 1 ? `+${versions.length - 1} more` : 'primary'}
                        </div>
                      </td>
                      <td>
                        <div className="font-medium">
                          {formatDuration(app.statistics.average_session_duration_ms)}
                        </div>
                      </td>
                      <td>
                        <span className={`badge ${getHealthColor(errorRate)}`}>
                          {errorRate.toFixed(1)}% error
                        </span>
                      </td>
                      <td>
                        {app.statistics.latest_session ? (
                          <div>
                            <div className="text-sm">
                              {format(new Date(app.statistics.latest_session), 'MMM dd, HH:mm')}
                            </div>
                            <div className="text-xs text-gray-500">
                              {format(new Date(app.statistics.latest_session), 'yyyy')}
                            </div>
                          </div>
                        ) : (
                          <span className="text-gray-400">Never</span>
                        )}
                      </td>
                      <td>
                        <Link
                          to={`/apps/${app.id}`}
                          className="btn-outline text-sm"
                        >
                          View Details
                        </Link>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* App Performance Chart */}
      {processedApps.length > 0 && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <Chart
            type="bar"
            data={processedApps.slice(0, 10).map(app => ({
              name: app.name.length > 15 ? app.name.substring(0, 15) + '...' : app.name,
              sessions: app.statistics.total_sessions,
            }))}
            xKey="name"
            yKey="sessions"
            title="Top Apps by Session Count"
            height={300}
            loading={apps.loading}
            error={apps.error}
          />

          <Chart
            type="bar"
            data={processedApps.slice(0, 10).map(app => ({
              name: app.name.length > 15 ? app.name.substring(0, 15) + '...' : app.name,
              identities: app.statistics.unique_identities,
            }))}
            xKey="name"
            yKey="identities"
            title="Top Apps by User Count"
            height={300}
            loading={apps.loading}
            error={apps.error}
          />
        </div>
      )}

      {/* Version Distribution */}
      {processedApps.length > 0 && (
        <div className="card">
          <div className="card-header">
            <h3 className="text-lg font-semibold">Version Distribution Across All Apps</h3>
          </div>
          
          <Chart
            type="pie"
            data={(() => {
              const allVersions = {};
              processedApps.forEach(app => {
                Object.entries(app.statistics.version_distribution || {}).forEach(([version, count]) => {
                  allVersions[version] = (allVersions[version] || 0) + count;
                });
              });
              return Object.entries(allVersions).map(([version, count]) => ({
                name: version,
                value: count
              }));
            })()}
            xKey="name"
            yKey="value"
            height={350}
            loading={apps.loading}
            error={apps.error}
          />
        </div>
      )}
    </div>
  );
};

export default AppAnalytics;