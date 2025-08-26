import React, { useState } from 'react';
import { useParams, Link } from 'react-router-dom';
import { format, subDays } from 'date-fns';
import { useIdentityAnalytics } from '../hooks/useAnalytics';
import StatCard from '../components/StatCard';
import Chart from '../components/Chart';

const IdentityDetail = () => {
  const { identityId } = useParams();
  const [dateRange, setDateRange] = useState({
    from: format(subDays(new Date(), 30), 'yyyy-MM-dd'),
    to: format(new Date(), 'yyyy-MM-dd')
  });

  const { identity } = useIdentityAnalytics(identityId, { dateRange });

  return (
    <div className="space-y-6">
      {/* Breadcrumb */}
      <nav className="flex items-center space-x-2 text-sm text-gray-500">
        <Link to="/identities" className="hover:text-gray-700">Identities</Link>
        <span>→</span>
        <span className="text-gray-900">Identity Details</span>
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

      {/* Stats */}
      <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
        <StatCard
          title="Apps Used"
          value={identity.data?.data?.statistics?.apps_used}
          icon="📱"
          loading={identity.loading}
          error={identity.error}
        />
        <StatCard
          title="Total Sessions"
          value={identity.data?.data?.statistics?.total_sessions}
          icon="🎯"
          loading={identity.loading}
          error={identity.error}
        />
        <StatCard
          title="Total Actions"
          value={identity.data?.data?.statistics?.total_actions}
          icon="🎮"
          loading={identity.loading}
          error={identity.error}
        />
        <StatCard
          title="Total Errors"
          value={identity.data?.data?.statistics?.total_errors}
          icon="⚠️"
          loading={identity.loading}
          error={identity.error}
        />
      </div>

      {/* Placeholder for detailed views */}
      <div className="card">
        <h3 className="text-lg font-semibold mb-4">Identity Details</h3>
        <p className="text-gray-500">Detailed identity analytics coming soon...</p>
      </div>
    </div>
  );
};

export default IdentityDetail;