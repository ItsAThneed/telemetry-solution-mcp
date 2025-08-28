import React, { useState } from 'react';
import { useParams, Link, useLocation, useNavigate } from 'react-router-dom';
import { format, subDays } from 'date-fns';
import { useIdentityAnalytics } from '../hooks/useAnalytics';
import StatCard from '../components/StatCard';
import { SkeletonTable } from '../components/LoadingSpinner';
import Icon from '../components/Icon';

const IdentityDetail = () => {
  const { identityId } = useParams();
  const location = useLocation();
  const navigate = useNavigate();
  const [dateRange, setDateRange] = useState({
    from: format(subDays(new Date(), 30), 'yyyy-MM-dd'),
    to: format(new Date(), 'yyyy-MM-dd')
  });
  const [sortBy, setSortBy] = useState('lastSession'); // lastSession, sessions, actions

  const { identity, refresh } = useIdentityAnalytics(identityId, { dateRange });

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
        <div className="card-header flex items-center justify-between">
          <h3 className="text-lg font-semibold">App Usage Details</h3>
          <div className="flex items-center space-x-2">
            <label className="text-sm font-medium text-gray-700">Sort by:</label>
            <select
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value)}
              className="select text-sm"
            >
              <option value="lastSession">Last Session</option>
              <option value="sessions">Total Sessions</option>
              <option value="actions">Total Actions</option>
            </select>
          </div>
        </div>

        {identity.loading ? (
          <SkeletonTable rows={5} cols={4} />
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
                  <th>Last Session</th>
                  <th>Total Actions</th>
                  <th>Actions in Last Session</th>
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
                      <div className="text-sm">
                        {formatDateTime(app.lastSessionDate)}
                      </div>
                    </td>
                    <td>
                      <span className="badge badge-primary">
                        {app.totalActions}
                      </span>
                    </td>
                    <td>
                      <span className="badge badge-secondary">
                        {app.lastSessionActions}
                      </span>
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