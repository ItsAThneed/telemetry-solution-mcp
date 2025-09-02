import React from 'react';
import { useParams, Link, useLocation } from 'react-router-dom';
import { format } from 'date-fns';
import { useSessionFlow } from '../hooks/useAnalytics';
import StatCard from '../components/StatCard';
import TimelineViewer from '../components/TimelineViewer';

const SessionDetail = () => {
  const { sessionId } = useParams();
  const location = useLocation();
  const { flow } = useSessionFlow(sessionId);
  
  // Debug: Log the data structure
  console.log('Session flow data:', flow.data);

  const formatDuration = (ms) => {
    if (!ms || ms < 1000) return '< 1s';
    if (ms < 60000) return `${Math.floor(ms / 1000)}s`;
    if (ms < 3600000) return `${Math.floor(ms / 60000)}m`;
    return `${Math.floor(ms / 3600000)}h`;
  };

  // Get the last event time
  const getLastEventTime = () => {
    if (!flow.data?.event_flow || flow.data.event_flow.length === 0) {
      return null;
    }
    
    // Events are already sorted chronologically, get the last one
    const lastEvent = flow.data.event_flow[flow.data.event_flow.length - 1];
    return lastEvent?.time_since_start_ms;
  };

  return (
    <div className="space-y-6">
      {/* Dynamic Breadcrumb */}
      <nav className="flex items-center space-x-2 text-sm text-gray-500">
        <Link to="/dashboard" className="hover:text-gray-700">Dashboard</Link>
        <span>→</span>
        {location.state?.from === 'identity-detail' ? (
          <>
            <Link to="/identities" className="hover:text-gray-700">Identities</Link>
            <span>→</span>
            <Link to={location.state.returnPath} className="hover:text-gray-700">
              {location.state.returnLabel}
            </Link>
            <span>→</span>
          </>
        ) : flow.data?.session?.app_id ? (
          <>
            <Link to="/apps" className="hover:text-gray-700">Apps</Link>
            <span>→</span>
            <Link to={`/apps/${flow.data.session.app_id}`} className="hover:text-gray-700">
              {flow.data.session.app_name}
            </Link>
            <span>→</span>
          </>
        ) : (
          <>
            <span className="hover:text-gray-700">Apps</span>
            <span>→</span>
          </>
        )}
        <span className="text-gray-900">Session Flow</span>
      </nav>

      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">Session Flow Analysis</h1>
          <p className="mt-1 text-sm text-gray-500 font-mono">
            Session ID: {sessionId}
          </p>
        </div>
      </div>

      {/* Session Stats */}
      <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
        <StatCard
          title="Total Events"
          value={flow.data?.summary?.total_events || flow.data?.event_flow?.length || 0}
          icon="analytics"
          loading={flow.loading}
          error={flow.error}
        />
        <StatCard
          title="Actions"
          value={flow.data?.summary?.actions_count || 
                 flow.data?.event_flow?.filter(e => e.type === 'action').length || 0}
          icon="actions"
          loading={flow.loading}
          error={flow.error}
        />
        <StatCard
          title="Errors"
          value={flow.data?.summary?.errors_count || 
                 flow.data?.event_flow?.filter(e => e.type === 'error').length || 0}
          icon="error"
          loading={flow.loading}
          error={flow.error}
        />
        <StatCard
          title="Last Action"
          value={formatDuration(getLastEventTime())}
          icon="duration"
          loading={flow.loading}
          error={flow.error}
        />
      </div>

      {/* Event Flow Timeline */}
      <div className="card">
        <div className="card-header">
          <h3 className="text-lg font-semibold">Timeline</h3>
        </div>

        <TimelineViewer
          events={flow.data?.event_flow || []}
          sessionDuration={flow.data?.session?.duration_ms || 0}
          sessionStart={flow.data?.session?.started}
          loading={flow.loading}
          error={flow.error}
        />
      </div>
    </div>
  );
};

export default SessionDetail;