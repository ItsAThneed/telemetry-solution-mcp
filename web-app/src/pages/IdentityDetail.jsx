import React, { useState } from 'react';
import { useParams, Link, useLocation, useNavigate } from 'react-router-dom';
import { format } from 'date-fns';
import { useIdentityAnalytics } from '../hooks/useAnalytics';
import StatCard from '../components/StatCard';
import { SkeletonTable } from '../components/LoadingSpinner';
import Icon from '../components/Icon';

const IdentityDetail = () => {
  const { identityId } = useParams();
  const location = useLocation();
  const navigate = useNavigate();
  const [sortBy, setSortBy] = useState('lastSession'); // lastSession, sessions, actions

  const { identity, refresh } = useIdentityAnalytics(identityId);

  // Determine breadcrumb based on location state or referrer
  const getBreadcrumb = () => {
    const state = location.state;
    
    // If we have state indicating where we came from
    if (state?.from) {
      switch (state.from) {
        case 'app-detail':
          return {
            label: state.appName ? `${state.appName} Sessions` : 'App Sessions',
            path: state.returnPath || '/dashboard'
          };
        case 'identities':
          return {
            label: 'All Identities',
            path: '/identities'
          };
        default:
          return {
            label: 'Dashboard',
            path: '/dashboard'
          };
      }
    }
    
    // Default to dashboard
    return {
      label: 'Dashboard',
      path: '/dashboard'
    };
  };

  const breadcrumb = getBreadcrumb();

  const formatDateTime = (date) => {
    if (!date) return 'Never';
    return format(new Date(date), 'MMM dd, yyyy HH:mm');
  };

  const sortedApps = React.useMemo(() => {
    if (!identity.data?.data?.apps) return [];
    
    const apps = [...identity.data.data.apps];
    
    // Debug logging to see the data structure
    console.log('🔍 Identity Detail Apps Data:', apps);
    apps.forEach((app, index) => {
      console.log(`   App ${index}: ${app.name}`, {
        totalSessions: app.totalSessions,
        lastSessionId: app.lastSessionId,
        lastSessionDate: app.lastSessionDate,
        totalActions: app.totalActions,
        totalErrors: app.totalErrors
      });
    });
    
    switch (sortBy) {
      case 'sessions':
        return apps.sort((a, b) => b.totalSessions - a.totalSessions);
      case 'actions':
        return apps.sort((a, b) => b.totalActions - a.totalActions);
      case 'lastSession':
      default:
        return apps.sort((a, b) => {
          if (!a.lastSessionDate) return 1;
          if (!b.lastSessionDate) return -1;
          return new Date(b.lastSessionDate) - new Date(a.lastSessionDate);
        });
    }
  }, [identity.data, sortBy]);

  return (
    <div className="space-y-6">
      {/* Breadcrumb */}
      <nav className="flex items-center space-x-2 text-sm text-gray-500">
        <Link to={breadcrumb.path} className="hover:text-gray-700">{breadcrumb.label}</Link>
        <span>→</span>
        <span className="text-gray-900">Identity Analytics</span>
      </nav>

      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">Identity Analytics</h1>
          <p className="mt-1 text-sm text-gray-500">
            Detailed insights for identity: {identityId}
          </p>
        </div>
        <div className="mt-4 sm:mt-0 flex space-x-3">
          <button
            onClick={refresh}
            disabled={identity.loading}
            className="btn-outline"
          >
            <Icon name="refresh" size={16} className="inline mr-1" />
            Refresh
          </button>
        </div>
      </div>

      {/* Sort Controls */}
      <div className="bg-white p-4 rounded-lg border shadow-sm">
        <div className="flex items-center gap-2">
          <label className="text-sm font-medium text-gray-700 whitespace-nowrap">Sort by:</label>
          <select
            value={sortBy}
            onChange={(e) => setSortBy(e.target.value)}
            className="select text-sm flex-1"
          >
            <option value="lastSession">Last Session</option>
            <option value="sessions">Total Sessions</option>
            <option value="actions">Total Actions</option>
          </select>
        </div>
      </div>

      {/* Identity Statistics */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <StatCard
          title="Total Apps"
          value={identity.data?.data?.statistics?.totalApps}
          icon="apps"
          loading={identity.loading}
          error={identity.error}
          colorScheme="blue"
        />
        <StatCard
          title="Total Sessions"
          value={identity.data?.data?.statistics?.totalSessions}
          icon="target"
          loading={identity.loading}
          error={identity.error}
          colorScheme="green"
        />
        <StatCard
          title="Last Session"
          value={identity.data?.data?.statistics?.lastSessionDate ? 
            format(new Date(identity.data.data.statistics.lastSessionDate), 'MMM dd, HH:mm') : 
            'Never'
          }
          icon="duration"
          loading={identity.loading}
          error={identity.error}
          colorScheme="purple"
        />
      </div>

      {/* Apps Table */}
      <div className="card">
        <div className="card-header">
          <h3 className="text-lg font-semibold">App Usage Details</h3>
        </div>

        {identity.loading ? (
          <SkeletonTable rows={5} cols={8} />
        ) : identity.error ? (
          <div className="text-center py-8 text-red-600">
            <div className="flex justify-center mb-2">
              <Icon name="warning" size={48} />
            </div>
            <p>Error loading identity data</p>
            <p className="text-sm text-red-500">{identity.error.message}</p>
          </div>
        ) : !sortedApps || sortedApps.length === 0 ? (
          <div className="text-center py-8 text-gray-500">
            <div className="flex justify-center mb-2">
              <Icon name="apps" size={48} />
            </div>
            <p>No app usage found for this identity</p>
            <p className="text-sm">Apps will appear here once this identity uses them</p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="table-auto">
              <thead>
                <tr>
                  <th>App Name</th>
                  <th>Total Sessions</th>
                  <th>Total Actions</th>
                  <th>Total Errors</th>
                  <th>Last Session</th>
                  <th>Actions in Last Session</th>
                  <th>Errors in Last Session</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                {sortedApps.map((app) => (
                  <tr key={app.id} className="hover:bg-gray-50">
                    <td>
                      <Link
                        to={`/apps/${app.id}`}
                        className="font-medium text-primary-600 hover:text-primary-700"
                      >
                        {app.name}
                      </Link>
                    </td>
                    <td>
                      <span className="font-medium">{app.totalSessions}</span>
                    </td>
                    <td>
                      <span className="font-medium">{app.totalActions}</span>
                    </td>
                    <td>
                      <span className="font-medium">{app.totalErrors || 0}</span>
                    </td>
                    <td>
                      <div className="text-sm">
                        {formatDateTime(app.lastSessionDate)}
                      </div>
                    </td>
                    <td>
                      <span className="badge badge-primary">
                        {app.lastSessionActions || 0}
                      </span>
                    </td>
                    <td>
                      <span className="badge badge-red">
                        {app.lastSessionErrors || 0}
                      </span>
                    </td>
                    <td>
                      {app.lastSessionId ? (
                        <Link
                          to={`/sessions/${app.lastSessionId}`}
                          state={{
                            from: 'identity-detail',
                            identityId: identityId,
                            returnPath: `/identities/${identityId}`,
                            returnLabel: `Identity: ${identityId.substring(0, 8)}...`
                          }}
                          className="btn-outline text-sm"
                        >
                          View Last Session
                        </Link>
                      ) : (
                        <span className="text-gray-400 text-sm">No sessions</span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
};

export default IdentityDetail;