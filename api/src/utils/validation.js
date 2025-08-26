/**
 * Input Validation Utilities
 * 
 * Provides comprehensive input validation and sanitization for all API endpoints.
 * Implements security requirements for SQL injection prevention and data integrity.
 */

const { body, param, query, validationResult } = require('express-validator');
const { createError } = require('../middleware/errorHandler');

/**
 * Validation result handler middleware
 * 
 * Checks validation results and returns errors if validation failed.
 * 
 * @param {Request} req - Express request object
 * @param {Response} res - Express response object
 * @param {Function} next - Express next function
 */
const handleValidationErrors = (req, res, next) => {
  const errors = validationResult(req);
  
  if (!errors.isEmpty()) {
    const errorDetails = errors.array().map(err => ({
      field: err.param || err.path,
      message: err.msg,
      value: err.value,
      location: err.location
    }));
    
    return res.status(400).json({
      success: false,
      error: 'Request validation failed',
      code: 'VALIDATION_ERROR',
      details: errorDetails,
      timestamp: new Date().toISOString()
    });
  }
  
  next();
};

/**
 * Common validation rules
 */

// UUID validation
const validateUUID = (field, optional = false) => {
  const validator = param(field)
    .matches(/^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i)
    .withMessage(`${field} must be a valid UUID`);
    
  return optional ? validator.optional() : validator;
};

// Hardware signature validation
const validateHardwareSignature = () => {
  return body('identity')
    .isString()
    .isLength({ min: 10, max: 500 })
    .trim()
    .escape()
    .withMessage('Hardware signature must be a string between 10 and 500 characters');
};

// App name validation
const validateAppName = () => {
  return body('app_name')
    .isString()
    .isLength({ min: 1, max: 255 })
    .trim()
    .escape()
    .withMessage('App name must be a string between 1 and 255 characters');
};

// App version validation
const validateAppVersion = () => {
  return body('app_version')
    .optional()
    .isString()
    .isLength({ max: 100 })
    .trim()
    .escape()
    .withMessage('App version must be a string up to 100 characters');
};

// User ID validation
const validateUserId = () => {
  return body('user_id')
    .optional()
    .isString()
    .isLength({ min: 1, max: 255 })
    .trim()
    .escape()
    .withMessage('User ID must be a string between 1 and 255 characters');
};

// Session token validation (for security)
const validateSessionToken = () => {
  return body('session_token')
    .optional()
    .isString()
    .isLength({ min: 32, max: 128 })
    .matches(/^[a-f0-9]+$/i)
    .withMessage('Session token must be a valid hexadecimal string');
};

// Identity validation for security (device signature in requests)
const validateIdentityForSecurity = () => {
  return body('identity')
    .optional()
    .isString()
    .isLength({ min: 10, max: 500 })
    .trim()
    .escape()
    .withMessage('Identity must be a string between 10 and 500 characters for security validation');
};

// Category validation
const validateCategory = () => {
  return body('category')
    .isString()
    .isLength({ min: 1, max: 100 })
    .trim()
    .escape()
    .withMessage('Category must be a string between 1 and 100 characters');
};

// Subcategory validation
const validateSubcategory = () => {
  return body('subcategory')
    .optional()
    .isString()
    .isLength({ max: 255 })
    .trim()
    .escape()
    .withMessage('Subcategory must be a string up to 255 characters');
};

// Data type validation
const validateDataType = () => {
  return body('data_type')
    .optional()
    .isIn(['text', 'integer', 'boolean'])
    .withMessage('Data type must be one of: text, integer, boolean');
};

// Data value validation
const validateDataValue = () => {
  return body('data_value')
    .optional()
    .custom((value, { req }) => {
      if (value === null || value === undefined) return true;
      
      const dataType = req.body.data_type;
      
      if (dataType === 'integer') {
        if (!Number.isInteger(Number(value))) {
          throw new Error('Data value must be an integer when data_type is integer');
        }
      } else if (dataType === 'boolean') {
        if (typeof value !== 'boolean' && value !== 'true' && value !== 'false') {
          throw new Error('Data value must be a boolean when data_type is boolean');
        }
      }
      
      // Convert to string and limit length
      const stringValue = String(value);
      if (stringValue.length > 10000) {
        throw new Error('Data value cannot exceed 10,000 characters');
      }
      
      return true;
    });
};

// Data description validation
const validateDataDescription = () => {
  return body('data_description')
    .optional()
    .isString()
    .isLength({ max: 1000 })
    .trim()
    .escape()
    .withMessage('Data description must be a string up to 1000 characters');
};

// Error description validation
const validateErrorDescription = () => {
  return body('error_description')
    .isString()
    .isLength({ min: 1, max: 5000 })
    .trim()
    .customSanitizer(value => {
      // Remove potential SQL injection patterns while preserving error info
      return value.replace(/['";\\]/g, '');
    })
    .withMessage('Error description must be a string between 1 and 5000 characters');
};

// Supporting data validation
const validateSupportingData = () => {
  return body('supporting_data')
    .optional()
    .isString()
    .isLength({ max: 10000 })
    .trim()
    .customSanitizer(value => {
      // Remove potential SQL injection patterns
      return value ? value.replace(/['";\\]/g, '') : value;
    })
    .withMessage('Supporting data must be a string up to 10,000 characters');
};

// User feedback validation
const validateUserFeedback = () => {
  return [
    body('category')
      .isIn(['Feedback', 'Error'])
      .withMessage('Category must be either "Feedback" or "Error"'),
    body('description')
      .isString()
      .isLength({ min: 1, max: 5000 })
      .trim()
      .customSanitizer(value => {
        // Aggressive sanitization for user input
        return value
          .replace(/[<>'"&]/g, '') // Remove HTML/XML characters
          .replace(/['";\\]/g, '')  // Remove SQL injection characters
          .replace(/\s+/g, ' ')     // Normalize whitespace
          .trim();
      })
      .withMessage('Description must be a string between 1 and 5000 characters')
  ];
};

/**
 * Validation rule sets for different endpoints
 */

// Session start validation
const validateSessionStart = [
  validateHardwareSignature(),
  validateAppName(),
  validateAppVersion(),
  validateUserId(),
  handleValidationErrors
];

// Session end validation
const validateSessionEnd = [
  validateUUID('session_id'),
  handleValidationErrors
];

// Action logging validation
const validateActionLogging = [
  validateUUID('iau_id'),
  validateUUID('session_id'),
  validateSessionToken(),
  validateIdentityForSecurity(),
  validateCategory(),
  validateSubcategory(),
  validateDataType(),
  validateDataValue(),
  validateDataDescription(),
  handleValidationErrors
];

// Application error validation
const validateApplicationError = [
  validateUUID('iau_id'),
  validateUUID('session_id'),
  validateSessionToken(),
  validateIdentityForSecurity(),
  validateErrorDescription(),
  validateSupportingData(),
  handleValidationErrors
];

// User feedback validation
const validateUserFeedbackRules = [
  validateUUID('iau_id'),
  validateUUID('session_id'),
  validateSessionToken(),
  validateIdentityForSecurity(),
  ...validateUserFeedback(),
  handleValidationErrors
];

// Analytics query validation
const validateAnalyticsQuery = [
  query('app_id')
    .optional()
    .matches(/^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i)
    .withMessage('app_id must be a valid UUID'),
  query('identity_id')
    .optional()
    .matches(/^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i)
    .withMessage('identity_id must be a valid UUID'),
  query('date_from')
    .optional()
    .isISO8601()
    .withMessage('date_from must be a valid ISO 8601 date'),
  query('date_to')
    .optional()
    .isISO8601()
    .withMessage('date_to must be a valid ISO 8601 date'),
  query('limit')
    .optional()
    .isInt({ min: 1, max: 1000 })
    .withMessage('limit must be an integer between 1 and 1000'),
  handleValidationErrors
];

/**
 * Custom sanitization functions
 */

/**
 * Sanitizes user input to prevent XSS and SQL injection
 * 
 * @param {string} input - Input string to sanitize
 * @returns {string} - Sanitized string
 */
const sanitizeUserInput = (input) => {
  if (typeof input !== 'string') {
    return input;
  }
  
  return input
    .replace(/[<>'"&]/g, '') // Remove HTML/XML characters
    .replace(/['";\\]/g, '')  // Remove SQL injection characters
    .replace(/\s+/g, ' ')     // Normalize whitespace
    .trim();
};

/**
 * Validates and sanitizes telemetry data
 * 
 * @param {object} data - Telemetry data to validate
 * @returns {object} - Validated and sanitized data
 */
const validateTelemetryData = (data) => {
  const sanitized = { ...data };
  
  // Sanitize string fields
  const stringFields = [
    'identity', 'app_name', 'app_version', 'user_id',
    'category', 'subcategory', 'data_description',
    'error_description', 'supporting_data', 'description'
  ];
  
  stringFields.forEach(field => {
    if (sanitized[field] && typeof sanitized[field] === 'string') {
      sanitized[field] = sanitizeUserInput(sanitized[field]);
    }
  });
  
  return sanitized;
};

module.exports = {
  handleValidationErrors,
  validateUUID,
  validateSessionStart,
  validateSessionEnd,
  validateActionLogging,
  validateApplicationError,
  validateUserFeedbackRules,
  validateAnalyticsQuery,
  sanitizeUserInput,
  validateTelemetryData
};