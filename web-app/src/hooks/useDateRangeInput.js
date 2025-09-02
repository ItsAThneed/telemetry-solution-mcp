import { useState, useEffect, useCallback } from 'react';
import { format, subDays, isValid, parseISO } from 'date-fns';
import { useDateRangeContext } from '../contexts/DateRangeContext';

/**
 * Custom hook for managing date range inputs with validation and debouncing
 * Prevents API calls during typing and validates date inputs
 * Now integrates with global date range context to preserve state across pages
 * 
 * @param {Object} options - Configuration options
 * @param {number} options.defaultDays - Default number of days to look back (default: 30)
 * @param {number} options.debounceMs - Debounce delay in milliseconds (default: 500)
 * @param {boolean} options.useGlobalState - Whether to use global context (default: true)
 * @returns {Object} Hook state and handlers
 */
export const useDateRangeInput = (options = {}) => {
  const { 
    defaultDays = 30, 
    debounceMs = 500,
    useGlobalState = true 
  } = options;

  // Get global date range context
  const { globalDateRange, updateGlobalDateRange } = useDateRangeContext();

  // Initialize with global state if available and useGlobalState is true
  const initialDateRange = useGlobalState ? globalDateRange : {
    from: format(subDays(new Date(), defaultDays), 'yyyy-MM-dd'),
    to: format(new Date(), 'yyyy-MM-dd')
  };

  // Separate state for input values and validated date range
  const [inputValues, setInputValues] = useState(initialDateRange);
  const [dateRange, setDateRange] = useState(initialDateRange);
  
  const [dateValidation, setDateValidation] = useState({
    fromValid: true,
    toValid: true,
    rangeValid: true,
    errorMessage: null
  });

  // Validate date inputs and update dateRange if valid
  const validateAndUpdateDateRange = useCallback((newInputValues) => {
    const fromDate = parseISO(newInputValues.from);
    const toDate = parseISO(newInputValues.to);
    
    const fromValid = isValid(fromDate) && newInputValues.from.length === 10;
    const toValid = isValid(toDate) && newInputValues.to.length === 10;
    const rangeValid = fromValid && toValid ? fromDate <= toDate : true;
    
    let errorMessage = null;
    if (!fromValid) {
      errorMessage = 'Invalid start date';
    } else if (!toValid) {
      errorMessage = 'Invalid end date';
    } else if (!rangeValid) {
      errorMessage = 'Start date must be before or equal to end date';
    }
    
    const allValid = fromValid && toValid && rangeValid;
    
    setDateValidation({
      fromValid,
      toValid,
      rangeValid,
      errorMessage
    });
    
    // Only update dateRange if all validations pass
    if (allValid) {
      setDateRange(newInputValues);
      // Also update global context if using global state
      if (useGlobalState) {
        updateGlobalDateRange(newInputValues);
      }
    }
  }, [useGlobalState, updateGlobalDateRange]);
  
  // Sync with global state when it changes (e.g., when navigating between pages)
  useEffect(() => {
    if (useGlobalState && globalDateRange) {
      setInputValues(globalDateRange);
      setDateRange(globalDateRange);
    }
  }, [globalDateRange, useGlobalState]);

  // Debounced validation effect
  useEffect(() => {
    const timeoutId = setTimeout(() => {
      validateAndUpdateDateRange(inputValues);
    }, debounceMs);
    
    return () => clearTimeout(timeoutId);
  }, [inputValues, validateAndUpdateDateRange, debounceMs]);
  
  // Handle input changes (only update input state, not dateRange)
  const handleDateInputChange = (field, value) => {
    setInputValues(prev => ({ ...prev, [field]: value }));
  };

  // Reset to default values
  const resetDateRange = useCallback(() => {
    const defaultValues = {
      from: format(subDays(new Date(), defaultDays), 'yyyy-MM-dd'),
      to: format(new Date(), 'yyyy-MM-dd')
    };
    setInputValues(defaultValues);
    setDateRange(defaultValues);
    setDateValidation({
      fromValid: true,
      toValid: true,
      rangeValid: true,
      errorMessage: null
    });
  }, [defaultDays]);

  return {
    // Current input values (for the input fields)
    inputValues,
    
    // Validated date range (for API calls)
    dateRange,
    
    // Validation state
    dateValidation,
    
    // Handlers
    handleDateInputChange,
    resetDateRange,
    
    // Helper to check if currently valid
    isValid: dateValidation.fromValid && dateValidation.toValid && dateValidation.rangeValid
  };
};