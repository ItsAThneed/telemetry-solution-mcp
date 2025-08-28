import React, { useState } from 'react';
import { format, subDays } from 'date-fns';
import { useAnalytics } from '../hooks/useAnalytics';
import StatCard from '../components/StatCard';
import { SkeletonTable } from '../components/LoadingSpinner';
import Icon from '../components/Icon';

const ErrorsPage = () => {
  const [activeTab, setActiveTab] = useState('application'); // application | user-feedback
  const [dateRange, setDateRange] = useState({
    from: format(subDays(new Date(), 30), 'yyyy-MM-dd'),
    to: format(new Date(), 'yyyy-MM-dd')
  });

  // Use the useAnalytics hook to get overview data
  const { overview, loading, error } = useAnalytics({ dateRange });

  // Create compatibility objects for the existing code
  const applicationErrors = {
    data: overview ? { errors: [], total_errors: overview.overview?.total_errors || 0 } : null,
    loading: loading,
    error: error
  };

  const userFeedback = {
    data: overview ? { feedback: [], total_feedback: overview.overview?.total_feedback || 0 } : null,
    loading: loading,
    error: error
  };

  const currentData = activeTab === 'application' ? applicationErrors : userFeedback;

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">Error Monitoring</h1>
          <p className="mt-1 text-sm text-gray-500">
            Application errors and user feedback analysis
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
        </div>
      </div>

      {/* Stats */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <StatCard
          title="Application Errors"
          value={applicationErrors.data?.data?.pagination?.total}
          icon="bug"
          loading={applicationErrors.loading}
          error={applicationErrors.error}
          colorScheme="red"
        />
        <StatCard
          title="User Feedback"
          value={userFeedback.data?.data?.pagination?.total}
          icon="feedback"
          loading={userFeedback.loading}
          error={userFeedback.error}
          colorScheme="blue"
        />
        <StatCard
          title="Total Issues"
          value={
            (applicationErrors.data?.data?.pagination?.total || 0) + 
            (userFeedback.data?.data?.pagination?.total || 0)
          }
          icon="error"
          loading={applicationErrors.loading || userFeedback.loading}
          colorScheme="orange"
        />
      </div>

      {/* Tabs */}
      <div className="card">
        <div className="border-b border-gray-200">
          <nav className="-mb-px flex space-x-8 px-6">
            <button
              onClick={() => setActiveTab('application')}
              className={`py-4 px-1 border-b-2 font-medium text-sm ${
                activeTab === 'application'
                  ? 'border-primary-500 text-primary-600'
                  : 'border-transparent text-gray-500 hover:text-gray-700 hover:border-gray-300'
              }`}
            >
              Application Errors ({applicationErrors.data?.data?.pagination?.total || 0})
            </button>
            <button
              onClick={() => setActiveTab('user-feedback')}
              className={`py-4 px-1 border-b-2 font-medium text-sm ${
                activeTab === 'user-feedback'
                  ? 'border-primary-500 text-primary-600'
                  : 'border-transparent text-gray-500 hover:text-gray-700 hover:border-gray-300'
              }`}
            >
              User Feedback ({userFeedback.data?.data?.pagination?.total || 0})
            </button>
          </nav>
        </div>

        <div className="p-6">
          {currentData.loading ? (
            <SkeletonTable rows={10} cols={5} />
          ) : currentData.error ? (
            <div className="text-center py-8 text-red-600">
              <div className="flex justify-center mb-2">
                <Icon name="warning" size={48} />
              </div>
              <p>Error loading data</p>
              <p className="text-sm text-red-500">{currentData.error.message}</p>
            </div>
          ) : !currentData.data?.data?.[activeTab === 'application' ? 'errors' : 'feedback']?.length ? (
            <div className="text-center py-8 text-gray-500">
              <div className="flex justify-center mb-2">
                <Icon name={activeTab === 'application' ? 'bug' : 'feedback'} size={48} />
              </div>
              <p>No {activeTab === 'application' ? 'application errors' : 'user feedback'} found</p>
              <p className="text-sm">Data will appear here when apps log errors or users submit feedback</p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="table-auto">
                <thead>
                  <tr>
                    <th>{activeTab === 'application' ? 'Error' : 'Feedback'}</th>
                    <th>App</th>
                    <th>User</th>
                    <th>Timestamp</th>
                    <th>Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {(currentData.data.data[activeTab === 'application' ? 'errors' : 'feedback'] || []).map((item) => (
                    <tr key={item.id} className="hover:bg-gray-50">
                      <td>
                        <div className="max-w-sm">
                          <p className="font-medium text-gray-900 truncate">
                            {activeTab === 'application' ? item.description : item.description}
                          </p>
                          {activeTab === 'user-feedback' && (
                            <span className={`badge ${
                              item.category === 'Error' ? 'badge-danger' : 'badge-success'
                            }`}>
                              {item.category}
                            </span>
                          )}
                          {activeTab === 'application' && item.has_supporting_data && (
                            <span className="badge badge-secondary ml-2">Has Details</span>
                          )}
                        </div>
                      </td>
                      <td>
                        <span className="font-medium">{item.app_name}</span>
                      </td>
                      <td>
                        {item.user_id ? (
                          <span className="text-primary-600">{item.user_id}</span>
                        ) : (
                          <span className="text-gray-400">Anonymous</span>
                        )}
                      </td>
                      <td>
                        <div className="text-sm">
                          {format(new Date(item.timestamp), 'MMM dd, HH:mm')}
                        </div>
                        <div className="text-xs text-gray-500">
                          {format(new Date(item.timestamp), 'yyyy')}
                        </div>
                      </td>
                      <td>
                        <button className="btn-outline text-sm">
                          View Details
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

export default ErrorsPage;