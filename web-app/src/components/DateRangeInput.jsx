import React from 'react';
import clsx from 'clsx';

/**
 * Reusable DateRangeInput component with validation styling
 * 
 * @param {Object} props
 * @param {Object} props.inputValues - Current input values
 * @param {Object} props.dateValidation - Validation state
 * @param {Function} props.handleDateInputChange - Input change handler
 * @param {string} props.className - Additional CSS classes
 * @param {boolean} props.showLabel - Whether to show the "Date Range:" label
 * @param {boolean} props.inline - Whether to use inline layout
 * @param {string} props.variant - Layout variant: 'default', 'columns'
 */
const DateRangeInput = ({
  inputValues,
  dateValidation,
  handleDateInputChange,
  className = '',
  showLabel = true,
  inline = false,
  variant = 'default'
}) => {
  const wrapperClass = inline 
    ? 'flex flex-wrap items-center gap-4'
    : 'bg-white p-4 rounded-lg border shadow-sm';

  // Column layout variant
  if (variant === 'columns') {
    // For inline columns, don't add extra wrapper styling
    const columnWrapperClass = inline ? '' : 'bg-white p-4 rounded-lg border shadow-sm';
    
    return (
      <div className={clsx(columnWrapperClass, className)}>
        {showLabel && (
          <h3 className="text-sm font-medium text-gray-700 mb-3">Date Range:</h3>
        )}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {/* From Date Column */}
          <div className="space-y-2">
            <label className="block text-sm font-medium text-gray-700">From:</label>
            <input
              type="date"
              value={inputValues.from}
              onChange={(e) => handleDateInputChange('from', e.target.value)}
              className={clsx(
                'input text-sm w-full',
                !dateValidation.fromValid && 'border-red-500 focus:border-red-500 focus:ring-red-200'
              )}
            />
          </div>
          
          {/* To Date Column */}
          <div className="space-y-2">
            <label className="block text-sm font-medium text-gray-700">To:</label>
            <input
              type="date"
              value={inputValues.to}
              onChange={(e) => handleDateInputChange('to', e.target.value)}
              className={clsx(
                'input text-sm w-full',
                !dateValidation.toValid && 'border-red-500 focus:border-red-500 focus:ring-red-200'
              )}
            />
          </div>
        </div>
        
        {/* Error message spans both columns */}
        {dateValidation.errorMessage && (
          <div className="mt-3 text-sm text-red-600 bg-red-50 px-3 py-2 rounded">
            {dateValidation.errorMessage}
          </div>
        )}
      </div>
    );
  }

  // Default inline layout
  return (
    <div className={clsx(wrapperClass, className)}>
      <div className="flex flex-wrap items-center gap-4">
        {showLabel && (
          <label className="text-sm font-medium text-gray-700">Date Range:</label>
        )}
        <input
          type="date"
          value={inputValues.from}
          onChange={(e) => handleDateInputChange('from', e.target.value)}
          className={clsx(
            'input text-sm',
            !dateValidation.fromValid && 'border-red-500 focus:border-red-500 focus:ring-red-200'
          )}
        />
        <span className="text-gray-500">to</span>
        <input
          type="date"
          value={inputValues.to}
          onChange={(e) => handleDateInputChange('to', e.target.value)}
          className={clsx(
            'input text-sm',
            !dateValidation.toValid && 'border-red-500 focus:border-red-500 focus:ring-red-200'
          )}
        />
        {dateValidation.errorMessage && (
          <div className="text-sm text-red-600 bg-red-50 px-2 py-1 rounded">
            {dateValidation.errorMessage}
          </div>
        )}
      </div>
    </div>
  );
};

export default DateRangeInput;