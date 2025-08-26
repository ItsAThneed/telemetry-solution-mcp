import React from 'react';
import { useParams, Link } from 'react-router-dom';
import { format } from 'date-fns';
import { useSessionFlow } from '../hooks/useAnalytics';
import StatCard from '../components/StatCard';

const SessionDetail = () => {
  const { sessionId } = useParams();
  const { flow } = useSessionFlow(sessionId);

  const formatDuration = (ms) => {
    if (!ms || ms < 1000) return '< 1s';
    if (ms < 60000) return `${(ms / 1000).toFixed(1)}s`;
    if (ms < 3600000) return `${(ms / 60000).toFixed(1)}m`;
    return `${(ms / 3600000).toFixed(1)}h`;
  };

  return (
    <div className="space-y-6">
      {/* Breadcrumb */}
      <nav className="flex items-center space-x-2 text-sm text-gray-500">
        <Link to="/dashboard" className="hover:text-gray-700">Dashboard</Link>
        <span>→</span>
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
          value={flow.data?.statistics?.total_events}
          icon="📊"
          loading={flow.loading}
          error={flow.error}
        />
        <StatCard
          title="Actions"
          value={flow.data?.statistics?.actions}
          icon="🎮"
          loading={flow.loading}
          error={flow.error}
        />
        <StatCard
          title="Errors"
          value={flow.data?.statistics?.errors}
          icon="⚠️"
          loading={flow.loading}
          error={flow.error}
        />
        <StatCard
          title="Duration"
          value={formatDuration(flow.data?.session?.duration_ms)}
          icon="⏱️"
          loading={flow.loading}
          error={flow.error}
        />
      </div>

      {/* Event Flow Timeline */}
      <div className="card">
        <div className="card-header">
          <h3 className="text-lg font-semibold">Event Timeline</h3>
        </div>

        {flow.loading ? (
          <div className="animate-pulse space-y-4">
            {Array.from({ length: 5 }).map((_, i) => (
              <div key={i} className="flex items-center space-x-4">
                <div className="w-8 h-8 bg-gray-200 rounded-full"></div>
                <div className="flex-1 space-y-2">
                  <div className="h-4 bg-gray-200 rounded w-3/4"></div>
                  <div className="h-3 bg-gray-200 rounded w-1/2"></div>
                </div>
              </div>
            ))}
          </div>
        ) : flow.error ? (
          <div className="text-center py-8 text-red-600">
            <div className="text-4xl mb-2">⚠️</div>
            <p>Error loading session flow</p>
            <p className="text-sm text-red-500">{flow.error.message}</p>
          </div>
        ) : !flow.data?.event_flow?.length ? (
          <div className="text-center py-8 text-gray-500">
            <div className="text-4xl mb-2">📊</div>
            <p>No events found for this session</p>
          </div>
        ) : (
          <div className="space-y-4">
            {flow.data.event_flow.map((event, index) => (
              <div key={index} className="flex items-start space-x-4 p-4 rounded-lg hover:bg-gray-50">
                <div className={`w-8 h-8 rounded-full flex items-center justify-center text-white ${event.eventTypeColor}`}>
                  {event.eventTypeIcon}
                </div>
                
                <div className="flex-1">
                  <div className="flex items-center justify-between">
                    <h4 className="font-medium text-gray-900 capitalize">
                      {event.type} {event.category && `- ${event.category}`}
                      {event.subcategory && ` / ${event.subcategory}`}
                    </h4>
                    <span className="text-sm text-gray-500">
                      {event.formattedTime}
                    </span>
                  </div>
                  
                  {event.description && (
                    <p className="text-sm text-gray-600 mt-1">{event.description}</p>
                  )}
                  
                  {event.data_description && (
                    <p className="text-sm text-gray-600 mt-1">{event.data_description}</p>
                  )}
                  
                  <div className="flex items-center space-x-4 mt-2 text-xs text-gray-500">
                    <span>Step {event.stepNumber}</span>
                    {event.timeSincePrevious > 0 && (
                      <span>+{formatDuration(event.timeSincePrevious)}</span>
                    )}
                    {event.data_type && event.data_value && (
                      <span>{event.data_type}: {event.data_value}</span>
                    )}
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};

export default SessionDetail;