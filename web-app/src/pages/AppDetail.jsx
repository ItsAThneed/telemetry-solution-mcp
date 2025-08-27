import React, { useState } from 'react';
import { useParams, Link } from 'react-router-dom';
import { format, subDays } from 'date-fns';
import { useAppAnalytics } from '../hooks/useAnalytics';
import StatCard from '../components/StatCard';
import Chart from '../components/Chart';
import { SkeletonTable } from '../components/LoadingSpinner';

const AppDetail = () => {
  const { appId } = useParams();
  const [dateRange, setDateRange] = useState({
    from: format(subDays(new Date(), 30), 'yyyy-MM-dd'),
    to: format(new Date(), 'yyyy-MM-dd')
  });
  const [sessionView, setSessionView] = useState('recent'); // recent, longest, errors

  const { sessions, actions } = useAppAnalytics(appId, { dateRange });
  
  // Check if we have API errors (endpoints not implemented)
  const hasApiError = sessions.error?.message?.includes('Internal server error') || 
                      actions.error?.message?.includes('Internal server error');

  const formatDuration = (ms) => {
    if (!ms || ms < 1000) return '< 1s';
    if (ms < 60000) return `${(ms / 1000).toFixed(1)}s`;
    if (ms < 3600000) return `${(ms / 60000).toFixed(1)}m`;
    return `${(ms / 3600000).toFixed(1)}h`;
  };

  const processSessionsData = (sessionsData) => {
    if (!sessionsData?.sessions) return [];
    return sessionsData.sessions.map(session => ({
      ...session,
      duration_formatted: formatDuration(session.duration_ms),
      started_formatted: format(new Date(session.started), 'MMM dd, HH:mm'),
      status: session.ended ? 'completed' : 'active',
    }));
  };

  const processedSessions = React.useMemo(() => {
    if (hasApiError) return [];
    const sessionData = processSessionsData(sessions.data?.data);
    
    switch (sessionView) {
      case 'longest':
        return [...sessionData].sort((a, b) => (b.duration_ms || 0) - (a.duration_ms || 0));
      case 'errors':
        return [...sessionData].filter(s => s.statistics.errors_count > 0);
      case 'recent':
      default:
        return sessionData;
    }
  }, [sessions.data, sessionView, hasApiError]);

  const sessionStats = React.useMemo(() => {
    if (!sessions.data?.data?.sessions) return null;
    
    const sessionData = sessions.data.data.sessions;
    const completedSessions = sessionData.filter(s => s.duration_ms);
    
    return {
      total: sessionData.length,
      completed: completedSessions.length,
      active: sessionData.length - completedSessions.length,
      avgDuration: completedSessions.length > 0 
        ? completedSessions.reduce((sum, s) => sum + s.duration_ms, 0) / completedSessions.length 
        : 0,
      withErrors: sessionData.filter(s => s.statistics.errors_count > 0).length,
      totalActions: sessionData.reduce((sum, s) => sum + s.statistics.actions_count, 0),
    };
  }, [sessions.data]);

  const processActionsChart = (actionsData) => {
    if (!actionsData?.category_distribution) return [];
    return actionsData.category_distribution.map(cat => ({
      name: cat.subcategory ? `${cat.category}/${cat.subcategory}` : cat.category,
      value: cat.count,
    }));
  };

  const processHourlyChart = (actionsData) => {
    if (!actionsData?.hourly_distribution) return [];
    return actionsData.hourly_distribution.map(hour => ({
      hour: `${hour.hour}:00`,
      count: hour.count,
    }));
  };

  // Show message if API endpoints are not available
  if (hasApiError) {
    return (
      <div className="p-8">
        <div className="max-w-4xl mx-auto">
          <Link 
            to="/apps" 
            className="inline-flex items-center text-primary-600 hover:text-primary-800 mb-6"
          >
            <span className="mr-2">←</span> Back to Apps
          </Link>
          
          <div className="bg-yellow-50 border border-yellow-200 rounded-lg p-6">
            <h3 className="text-lg font-medium text-yellow-900 mb-2">
              Detailed App Analytics Coming Soon
            </h3>
            <p className="text-yellow-700">
              The detailed session and action analytics for individual apps are currently being developed. 
              Please check back later or view the overall analytics from the Apps page.
            </p>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Breadcrumb */}
      <nav className="flex items-center space-x-2 text-sm text-gray-500">
        <Link to="/apps" className="hover:text-gray-700">Apps</Link>
        <span>→</span>
        <span className="text-gray-900">App Details</span>
      </nav>

      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">
            App Analytics
          </h1>
          <p className="mt-1 text-sm text-gray-500">
            Detailed insights for application ID: {appId}
          </p>
        </div>
        <div className="mt-4 sm:mt-0 flex space-x-3">
          <button
            onClick={() => {
              sessions.execute();
              actions.execute();
            }}
            disabled={sessions.loading || actions.loading}
            className="btn-outline"
          >
            🔄 Refresh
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
      </div>

      {/* Session Statistics */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
        <StatCard
          title="Total Sessions"
          value={sessionStats?.total}
          icon="🎯"
          loading={sessions.loading}
          error={sessions.error}
          colorScheme="blue"
        />
        <StatCard
          title="Avg Duration"
          value={formatDuration(sessionStats?.avgDuration)}
          subtitle="per session"
          icon="⏱️"
          loading={sessions.loading}
          error={sessions.error}
          colorScheme="green"
        />
        <StatCard
          title="Total Actions"
          value={actions.data?.data?.total_actions}
          subtitle={`~${actions.data?.data?.average_actions_per_session?.toFixed(1)} per session`}
          icon="🎮"
          loading={actions.loading}
          error={actions.error}
          colorScheme="purple"
        />
        <StatCard
          title="Error Rate"
          value={sessionStats?.total > 0 ? 
            `${((sessionStats.withErrors / sessionStats.total) * 100).toFixed(1)}%` : 
            '0%'
          }
          subtitle={`${sessionStats?.withErrors || 0} sessions with errors`}
          icon="⚠️"
          loading={sessions.loading}
          error={sessions.error}
          colorScheme={
            sessionStats && sessionStats.total > 0 ? 
              ((sessionStats.withErrors / sessionStats.total) * 100 > 5 ? 'red' : 
               (sessionStats.withErrors / sessionStats.total) * 100 > 2 ? 'orange' : 'green') : 
              'green'
          }
        />
      </div>

      {/* Action Distribution Chart - Full Width */}
      <Chart
        type="pie"
        data={processActionsChart(actions.data?.data)}
        xKey="name"
        yKey="value"
        title="Action Distribution"
        height={350}
        loading={actions.loading}
        error={actions.error}
      />

      {/* Usage by Hour Chart */}
      <Chart
        type="bar"
        data={processHourlyChart(actions.data?.data)}
        xKey="hour"
        yKey="count"
        title="Usage by Hour of Day"
        height={300}
        loading={actions.loading}
        error={actions.error}
      />


      {/* Sessions Table */}
      <div className="card">
        <div className="card-header flex items-center justify-between">
          <h3 className="text-lg font-semibold">Sessions</h3>
          <div className="flex items-center space-x-2">
            <label className="text-sm font-medium text-gray-700">View:</label>
            <select
              value={sessionView}
              onChange={(e) => setSessionView(e.target.value)}
              className="select text-sm"
            >
              <option value="recent">Most Recent</option>
              <option value="longest">Longest Duration</option>
              <option value="errors">With Errors</option>
            </select>
          </div>
        </div>

        {sessions.loading ? (
          <SkeletonTable rows={10} cols={7} />
        ) : sessions.error ? (
          <div className="text-center py-8 text-red-600">
            <div className="text-4xl mb-2">⚠️</div>
            <p>Error loading sessions data</p>
            <p className="text-sm text-red-500">{sessions.error.message}</p>
          </div>
        ) : processedSessions.length === 0 ? (
          <div className="text-center py-8 text-gray-500">
            <div className="text-4xl mb-2">🎯</div>
            <p>No sessions found</p>
            <p className="text-sm">
              {sessionView === 'errors' ? 'No sessions with errors in this period' : 'Sessions will appear here once users interact with the app'}
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="table-auto">
              <thead>
                <tr>
                  <th>Session</th>
                  <th>Started</th>
                  <th>Duration</th>
                  <th>User</th>
                  <th>Actions</th>
                  <th>Errors</th>
                  <th>Status</th>
                  <th>Details</th>
                </tr>
              </thead>
              <tbody>
                {processedSessions.slice(0, 20).map((session) => (
                  <tr key={session.id} className="hover:bg-gray-50">
                    <td>
                      <div className="font-mono text-sm">
                        {session.id.substring(0, 8)}...
                      </div>
                      <div className="text-xs text-gray-500">
                        v{session.app_version}
                      </div>
                    </td>
                    <td>
                      <div className="text-sm">{session.started_formatted}</div>
                      <div className="text-xs text-gray-500">
                        {format(new Date(session.started), 'yyyy')}
                      </div>
                    </td>
                    <td>
                      <span className="font-medium">{session.duration_formatted}</span>
                    </td>
                    <td>
                      {session.user_id ? (
                        <Link
                          to={`/identities/${session.identity_id}`}
                          className="text-primary-600 hover:text-primary-700"
                        >
                          {session.user_id.length > 12 
                            ? session.user_id.substring(0, 12) + '...' 
                            : session.user_id
                          }
                        </Link>
                      ) : (
                        <span className="text-gray-400">Anonymous</span>
                      )}
                    </td>
                    <td>
                      <span className="badge badge-primary">
                        {session.statistics.actions_count}
                      </span>
                    </td>
                    <td>
                      {session.statistics.errors_count > 0 ? (
                        <span className="badge badge-danger">
                          {session.statistics.errors_count}
                        </span>
                      ) : (
                        <span className="text-gray-400">0</span>
                      )}
                    </td>
                    <td>
                      <span className={`badge ${
                        session.status === 'completed' 
                          ? 'badge-success' 
                          : 'badge-warning'
                      }`}>
                        {session.status}
                      </span>
                    </td>
                    <td>
                      <Link
                        to={`/sessions/${session.id}`}
                        className="btn-outline text-sm"
                      >
                        View Flow
                      </Link>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {processedSessions.length > 20 && (
          <div className="px-6 py-3 bg-gray-50 border-t text-center">
            <p className="text-sm text-gray-600">
              Showing first 20 of {processedSessions.length} sessions
            </p>
          </div>
        )}
      </div>
    </div>
  );
};

export default AppDetail;