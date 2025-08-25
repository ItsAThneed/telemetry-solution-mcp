/**
 * Global Error Handler Middleware
 * 
 * Provides consistent error responses across all API endpoints.
 * Implements the API design pattern for consistent JSON response structure.
 */

/**
 * Global error handling middleware
 * 
 * Catches all unhandled errors and returns consistent JSON responses.
 * Logs detailed error information for debugging while providing
 * user-friendly messages to clients.
 * 
 * @param {Error} err - Error object
 * @param {Request} req - Express request object
 * @param {Response} res - Express response object
 * @param {Function} next - Express next function
 */
const errorHandler = (err, req, res, next) => {
  // Log error details for debugging
  console.error('🚨 API Error:', {
    message: err.message,
    stack: err.stack,
    url: req.originalUrl,
    method: req.method,
    body: req.body,
    headers: req.headers,
    timestamp: new Date().toISOString()
  });

  // Default error response
  let statusCode = 500;
  let errorMessage = 'Internal server error';
  let errorCode = 'INTERNAL_ERROR';
  let details = undefined;

  // Handle specific error types
  if (err.name === 'ValidationError') {
    statusCode = 400;
    errorMessage = 'Request validation failed';
    errorCode = 'VALIDATION_ERROR';
    details = err.details || err.message;
  } else if (err.name === 'PrismaClientKnownRequestError') {
    // Handle Prisma database errors
    statusCode = 400;
    errorCode = 'DATABASE_ERROR';
    
    switch (err.code) {
      case 'P2002':
        errorMessage = 'Duplicate entry - record already exists';
        errorCode = 'DUPLICATE_ENTRY';
        break;
      case 'P2025':
        errorMessage = 'Record not found';
        errorCode = 'NOT_FOUND';
        break;
      case 'P2003':
        errorMessage = 'Foreign key constraint failed';
        errorCode = 'CONSTRAINT_ERROR';
        break;
      default:
        errorMessage = 'Database operation failed';
    }
  } else if (err.name === 'PrismaClientValidationError') {
    statusCode = 400;
    errorMessage = 'Invalid data provided';
    errorCode = 'INVALID_DATA';
  } else if (err.statusCode || err.status) {
    // Handle HTTP errors (from express-validator, etc.)
    statusCode = err.statusCode || err.status;
    errorMessage = err.message || errorMessage;
    errorCode = err.code || errorCode;
    details = err.details;
  }

  // Prepare response
  const response = {
    success: false,
    error: errorMessage,
    code: errorCode
  };

  // Include details in development mode or for validation errors
  if (process.env.NODE_ENV === 'development' || statusCode === 400) {
    if (details) {
      response.details = details;
    }
    
    // Include stack trace in development
    if (process.env.NODE_ENV === 'development') {
      response.stack = err.stack;
    }
  }

  // Add request tracking
  response.timestamp = new Date().toISOString();
  response.requestId = req.id || req.headers['x-request-id'];

  res.status(statusCode).json(response);
};

/**
 * Async error wrapper
 * 
 * Wraps async route handlers to catch promise rejections
 * and pass them to the error handler.
 * 
 * @param {Function} fn - Async function to wrap
 * @returns {Function} - Wrapped function
 */
const asyncErrorHandler = (fn) => {
  return (req, res, next) => {
    Promise.resolve(fn(req, res, next)).catch(next);
  };
};

/**
 * Creates a custom error with additional properties
 * 
 * @param {string} message - Error message
 * @param {number} statusCode - HTTP status code
 * @param {string} code - Error code
 * @param {any} details - Additional error details
 * @returns {Error} - Custom error object
 */
const createError = (message, statusCode = 500, code = 'INTERNAL_ERROR', details = null) => {
  const error = new Error(message);
  error.statusCode = statusCode;
  error.code = code;
  error.details = details;
  return error;
};

/**
 * Input validation error creator
 * 
 * @param {string} field - Field that failed validation
 * @param {string} message - Validation error message
 * @param {any} value - Invalid value (optional)
 * @returns {Error} - Validation error
 */
const validationError = (field, message, value = undefined) => {
  const details = {
    field,
    message,
    ...(value !== undefined && { value })
  };
  
  return createError(
    `Validation failed for field: ${field}`,
    400,
    'VALIDATION_ERROR',
    details
  );
};

module.exports = {
  errorHandler,
  asyncErrorHandler,
  createError,
  validationError
};