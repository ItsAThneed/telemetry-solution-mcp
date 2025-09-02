import React, { useState, useMemo } from 'react';
import { format, subDays } from 'date-fns';
import { useAnalytics } from '../hooks/useAnalytics';
import { useAsync } from '../hooks/useAsync';
import { useDateRangeInput } from '../hooks/useDateRangeInput';
import StatCard from '../components/StatCard';
import DateRangeInput from '../components/DateRangeInput';
import { SkeletonTable } from '../components/LoadingSpinner';
import Icon from '../components/Icon';

// Pagination Controls Component
const PaginationControls = ({ currentPage, totalPages, onPageChange, totalItems, itemsPerPage }) => {
  const startItem = (currentPage - 1) * itemsPerPage + 1;
  const endItem = Math.min(currentPage * itemsPerPage, totalItems);

  const getVisiblePages = () => {
    const pages = [];
    const maxVisible = 7; // Show max 7 page numbers
    let startPage = Math.max(1, currentPage - 3);
    let endPage = Math.min(totalPages, startPage + maxVisible - 1);
    
    // Adjust start if we're near the end
    if (endPage - startPage < maxVisible - 1) {
      startPage = Math.max(1, endPage - maxVisible + 1);
    }
    
    for (let i = startPage; i <= endPage; i++) {
      pages.push(i);
    }
    
    return pages;
  };

  if (totalPages <= 1) return null;

  return (
    <div className="flex items-center justify-between">
      <div className="flex-1 flex justify-between sm:hidden">
        {/* Mobile pagination */}
        <button
          onClick={() => onPageChange(currentPage - 1)}
          disabled={currentPage === 1}
          className="btn-outline disabled:opacity-50 disabled:cursor-not-allowed"
        >
          Previous
        </button>
        <button
          onClick={() => onPageChange(currentPage + 1)}
          disabled={currentPage === totalPages}
          className="btn-outline disabled:opacity-50 disabled:cursor-not-allowed"
        >
          Next
        </button>
      </div>
      
      <div className="hidden sm:flex-1 sm:flex sm:items-center sm:justify-between">
        <div>
          <p className="text-sm text-gray-700">
            Showing <span className="font-medium">{startItem}</span> to{' '}
            <span className="font-medium">{endItem}</span> of{' '}
            <span className="font-medium">{totalItems}</span> results
          </p>
        </div>
        <div>
          <nav className="relative z-0 inline-flex rounded-md shadow-sm -space-x-px" aria-label="Pagination">
            {/* Previous button */}
            <button
              onClick={() => onPageChange(currentPage - 1)}
              disabled={currentPage === 1}
              className="relative inline-flex items-center px-2 py-2 rounded-l-md border border-gray-300 bg-white text-sm font-medium text-gray-500 hover:bg-gray-50 disabled:opacity-50 disabled:cursor-not-allowed"
            >
              ←
            </button>
            
            {/* Page numbers */}
            {getVisiblePages().map((page) => (
              <button
                key={page}
                onClick={() => onPageChange(page)}
                className={`relative inline-flex items-center px-4 py-2 border text-sm font-medium ${
                  page === currentPage
                    ? 'z-10 bg-primary-50 border-primary-500 text-primary-600'
                    : 'bg-white border-gray-300 text-gray-500 hover:bg-gray-50'
                }`}
              >
                {page}
              </button>
            ))}
            
            {/* Next button */}
            <button
              onClick={() => onPageChange(currentPage + 1)}
              disabled={currentPage === totalPages}
              className="relative inline-flex items-center px-2 py-2 rounded-r-md border border-gray-300 bg-white text-sm font-medium text-gray-500 hover:bg-gray-50 disabled:opacity-50 disabled:cursor-not-allowed"
            >
              →
            </button>
          </nav>
        </div>
      </div>
    </div>
  );
};

const ErrorsPage = () => {
  const [activeTab, setActiveTab] = useState('application'); // application | user-feedback
  const [selectedItem, setSelectedItem] = useState(null); // For modal
  const [currentPage, setCurrentPage] = useState(1); // Pagination
  const itemsPerPage = 50;
  const {
    inputValues,
    dateRange,
    dateValidation,
    handleDateInputChange
  } = useDateRangeInput({ defaultDays: 30 });

  // Prepare pagination parameters
  const paginationParams = useMemo(() => ({
    page: currentPage,
    limit: itemsPerPage
  }), [currentPage, itemsPerPage]);

  // Use the useAnalytics hook to get data
  const { overview, errors, feedback } = useAnalytics({ 
    dateRange,
    errorPagination: paginationParams,
    feedbackPagination: paginationParams
  });

  // Create compatibility objects for the existing code
  const applicationErrors = {
    data: errors.data || null,
    loading: errors.loading,
    error: errors.error
  };

  const userFeedback = {
    data: feedback.data || null,
    loading: feedback.loading,
    error: feedback.error
  };

  const currentData = activeTab === 'application' ? applicationErrors : userFeedback;

  // Reset page when switching tabs
  const handleTabChange = (newTab) => {
    setActiveTab(newTab);
    setCurrentPage(1);
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">Error Monitoring</h1>
          <p className="mt-1 text-sm text-gray-500">
            Application errors and user reported issues analysis
          </p>
        </div>
      </div>

      {/* Date Range Filter */}
      <DateRangeInput
        inputValues={inputValues}
        dateValidation={dateValidation}
        handleDateInputChange={handleDateInputChange}
        variant="columns"
        showLabel={false}
      />

      {/* Stats */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <StatCard
          title="Application Errors"
          value={applicationErrors.data?.data?.pagination?.total || overview.data?.overview?.total_errors || 0}
          icon="bug"
          loading={applicationErrors.loading}
          error={applicationErrors.error}
          colorScheme="red"
        />
        <StatCard
          title="User Reported Issues"
          value={userFeedback.data?.data?.pagination?.total || overview.data?.overview?.total_feedback || 0}
          icon="feedback"
          loading={userFeedback.loading}
          error={userFeedback.error}
          colorScheme="blue"
        />
        <StatCard
          title="Total Issues"
          value={
            (applicationErrors.data?.data?.pagination?.total || overview.data?.overview?.total_errors || 0) + 
            (userFeedback.data?.data?.pagination?.total || overview.data?.overview?.total_feedback || 0)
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
              onClick={() => handleTabChange('application')}
              className={`py-4 px-1 border-b-2 font-medium text-sm ${
                activeTab === 'application'
                  ? 'border-primary-500 text-primary-600'
                  : 'border-transparent text-gray-500 hover:text-gray-700 hover:border-gray-300'
              }`}
            >
              Application Errors ({applicationErrors.data?.data?.pagination?.total || 0})
            </button>
            <button
              onClick={() => handleTabChange('user-feedback')}
              className={`py-4 px-1 border-b-2 font-medium text-sm ${
                activeTab === 'user-feedback'
                  ? 'border-primary-500 text-primary-600'
                  : 'border-transparent text-gray-500 hover:text-gray-700 hover:border-gray-300'
              }`}
            >
              User Reported Issues ({userFeedback.data?.data?.pagination?.total || 0})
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
              <p>No {activeTab === 'application' ? 'application errors' : 'user reported issues'} found</p>
              <p className="text-sm">Data will appear here when apps log errors or users submit feedback</p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="table-auto">
                <thead>
                  <tr>
                    <th>{activeTab === 'application' ? 'Error' : 'Issue'}</th>
                    <th>App</th>
                    <th>User</th>
                    <th>Timestamp</th>
                    <th>Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {(currentData.data?.data?.[activeTab === 'application' ? 'errors' : 'feedback'] || []).map((item) => (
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
                              {item.category === 'Error' ? 'Issue' : item.category}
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
                        <button 
                          className="btn-outline text-sm"
                          onClick={() => setSelectedItem(item)}
                        >
                          View Details
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          {/* Pagination Controls */}
          {currentData.data?.data?.pagination && (
            <div className="px-6 py-4 border-t border-gray-200">
              <PaginationControls
                currentPage={currentPage}
                totalPages={Math.ceil(currentData.data.data.pagination.total / itemsPerPage)}
                onPageChange={setCurrentPage}
                totalItems={currentData.data.data.pagination.total}
                itemsPerPage={itemsPerPage}
              />
            </div>
          )}
        </div>
      </div>

      {/* Details Modal */}
      {selectedItem && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
          <div className="bg-white rounded-lg p-6 max-w-2xl w-full max-h-[80vh] overflow-y-auto mx-4">
            <div className="flex justify-between items-center mb-4">
              <h3 className="text-xl font-bold text-gray-900">
                {activeTab === 'application' ? 'Error Details' : 'Issue Details'}
              </h3>
              <button
                onClick={() => setSelectedItem(null)}
                className="text-gray-400 hover:text-gray-600"
              >
                <Icon name="close" size={24} />
              </button>
            </div>
            
            <div className="space-y-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  {activeTab === 'application' ? 'Error Description' : 'Issue Description'}
                </label>
                <p className="text-gray-900 bg-gray-50 p-3 rounded border">
                  {selectedItem.description}
                </p>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">App Name</label>
                  <p className="text-gray-900">{selectedItem.app_name}</p>
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">User</label>
                  <p className="text-gray-900">
                    {selectedItem.user_id ? selectedItem.user_id : 'Anonymous'}
                  </p>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">Timestamp</label>
                  <p className="text-gray-900">
                    {format(new Date(selectedItem.timestamp), 'MMM dd, yyyy HH:mm:ss')}
                  </p>
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">Identity</label>
                  <p className="text-gray-900 font-mono text-xs">
                    {selectedItem.identity_signature}...
                  </p>
                </div>
              </div>

              {activeTab === 'user-feedback' && selectedItem.category && (
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">Category</label>
                  <span className={`badge ${
                    selectedItem.category === 'Error' ? 'badge-danger' : 'badge-success'
                  }`}>
                    {selectedItem.category === 'Error' ? 'Issue' : selectedItem.category}
                  </span>
                </div>
              )}

              {activeTab === 'application' && selectedItem.has_supporting_data && (
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">Supporting Data</label>
                  <p className="text-gray-600 text-sm">Additional technical details are available for this error.</p>
                </div>
              )}

              {selectedItem.session_id && (
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">Session</label>
                  <p className="text-gray-900 font-mono text-sm">{selectedItem.session_id}</p>
                  <p className="text-gray-500 text-xs">
                    Session started: {selectedItem.session_start ? format(new Date(selectedItem.session_start), 'MMM dd, HH:mm') : 'Unknown'}
                  </p>
                </div>
              )}
            </div>

            <div className="mt-6 flex justify-end">
              <button
                onClick={() => setSelectedItem(null)}
                className="btn-primary"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default ErrorsPage;