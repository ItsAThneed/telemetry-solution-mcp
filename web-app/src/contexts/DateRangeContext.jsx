import React, { createContext, useContext, useState } from 'react';
import { format, subDays } from 'date-fns';

/**
 * Global Date Range Context
 * Preserves date range selection across all pages in the application
 */
const DateRangeContext = createContext();

/**
 * DateRangeProvider component
 * Wraps the application to provide global date range state
 */
export const DateRangeProvider = ({ children }) => {
  // Global date range state - default to last 30 days
  const [globalDateRange, setGlobalDateRange] = useState({
    from: format(subDays(new Date(), 30), 'yyyy-MM-dd'),
    to: format(new Date(), 'yyyy-MM-dd')
  });

  // Function to update the global date range
  const updateGlobalDateRange = (newDateRange) => {
    setGlobalDateRange(newDateRange);
  };

  // Reset to default (last 30 days)
  const resetGlobalDateRange = () => {
    setGlobalDateRange({
      from: format(subDays(new Date(), 30), 'yyyy-MM-dd'),
      to: format(new Date(), 'yyyy-MM-dd')
    });
  };

  const value = {
    globalDateRange,
    updateGlobalDateRange,
    resetGlobalDateRange
  };

  return (
    <DateRangeContext.Provider value={value}>
      {children}
    </DateRangeContext.Provider>
  );
};

/**
 * Custom hook to use the DateRange context
 * @returns {Object} Date range context value
 */
export const useDateRangeContext = () => {
  const context = useContext(DateRangeContext);
  
  if (context === undefined) {
    throw new Error('useDateRangeContext must be used within a DateRangeProvider');
  }
  
  return context;
};