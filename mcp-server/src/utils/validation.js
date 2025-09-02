import { Logger } from './logger.js';

/**
 * ValidationService - Input validation and sanitization for MCP tools
 * 
 * Provides comprehensive validation for all MCP tool arguments including
 * UUID validation, date range validation, and input sanitization.
 */
export class ValidationService {
  constructor() {
    this.logger = new Logger('ValidationService');
    
    // UUID regex pattern
    this.uuidPattern = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
    
    // Valid metrics for app analytics
    this.validMetrics = ['sessions', 'actions', 'errors', 'users', 'versions', 'performance'];
    
    // Date validation constraints
    this.maxDateRangeDays = 365; // Maximum 1 year range
    this.minDate = new Date('2020-01-01'); // Minimum allowed date
    // Note: maxDate is calculated dynamically in validateDateRange to always be current
  }

  /**
   * Validate tool arguments based on tool name
   * 
   * @param {string} toolName - Name of the tool being called
   * @param {Object} args - Arguments provided to the tool
   * @throws {Error} If validation fails
   */
  validateToolArguments(toolName, args) {
    this.logger.debug('Validating tool arguments', { toolName, args });

    if (!args || typeof args !== 'object') {
      throw new Error('Tool arguments must be an object');
    }

    switch (toolName) {
      case 'list_apps':
        this.validateListAppsArgs(args);
        break;
      case 'query_app_analytics':
        this.validateAppAnalyticsArgs(args);
        break;
      case 'query_user_behavior':
        this.validateUserBehaviorArgs(args);
        break;
      case 'get_recent_sessions':
        this.validateGetRecentSessionsArgs(args);
        break;
      case 'generate_session_flow':
        this.validateSessionFlowArgs(args);
        break;
      case 'get_session_actions':
        this.validateSessionActionsArgs(args);
        break;
      case 'get_session_feedback':
        this.validateSessionFeedbackArgs(args);
        break;
      case 'analyze_error_patterns':
        this.validateErrorPatternsArgs(args);
        break;
      default:
        throw new Error(`Unknown tool: ${toolName}`);
    }

    this.logger.debug('Tool arguments validation passed', { toolName });
  }

  /**
   * Validate arguments for query_app_analytics tool
   * 
   * @param {Object} args - Tool arguments
   * @throws {Error} If validation fails
   */
  validateAppAnalyticsArgs(args) {
    // Validate app_id
    this.validateUUID(args.app_id, 'app_id');
    
    // Validate date_range
    this.validateDateRange(args.date_range);
    
    // Validate metrics (optional)
    if (args.metrics !== undefined) {
      this.validateMetrics(args.metrics);
    }
  }

  /**
   * Validate arguments for query_user_behavior tool
   * 
   * @param {Object} args - Tool arguments
   * @throws {Error} If validation fails
   */
  validateUserBehaviorArgs(args) {
    // Validate identity_id
    this.validateUUID(args.identity_id, 'identity_id');
    
    // Validate date_range
    this.validateDateRange(args.date_range);
  }

  /**
   * Validate arguments for get_recent_sessions tool
   * 
   * @param {Object} args - Tool arguments
   * @throws {Error} If validation fails
   */
  validateGetRecentSessionsArgs(args) {
    // Validate app_id
    this.validateUUID(args.app_id, 'app_id');
    
    // Validate limit if provided
    if (args.limit !== undefined) {
      if (!Number.isInteger(args.limit)) {
        throw new Error('limit must be an integer');
      }
      if (args.limit < 1 || args.limit > 50) {
        throw new Error('limit must be between 1 and 50');
      }
    }
  }

  /**
   * Validate arguments for generate_session_flow tool
   * 
   * @param {Object} args - Tool arguments
   * @throws {Error} If validation fails
   */
  validateSessionFlowArgs(args) {
    // Validate session_id
    this.validateUUID(args.session_id, 'session_id');
  }

  /**
   * Validate arguments for get_session_actions tool
   * 
   * @param {Object} args - Tool arguments
   * @throws {Error} If validation fails
   */
  validateSessionActionsArgs(args) {
    // Validate session_id
    this.validateUUID(args.session_id, 'session_id');
  }

  /**
   * Validate arguments for get_session_feedback tool
   * 
   * @param {Object} args - Tool arguments
   * @throws {Error} If validation fails
   */
  validateSessionFeedbackArgs(args) {
    // Validate session_id
    this.validateUUID(args.session_id, 'session_id');
  }

  /**
   * Validate arguments for analyze_error_patterns tool
   * 
   * @param {Object} args - Tool arguments
   * @throws {Error} If validation fails
   */
  validateErrorPatternsArgs(args) {
    // Validate app_id
    this.validateUUID(args.app_id, 'app_id');
    
    // Validate date_range
    this.validateDateRange(args.date_range);
  }

  /**
   * Validate UUID format
   * 
   * @param {string} uuid - UUID to validate
   * @param {string} fieldName - Name of field being validated
   * @throws {Error} If UUID is invalid
   */
  validateUUID(uuid, fieldName = 'UUID') {
    if (!uuid) {
      throw new Error(`${fieldName} is required`);
    }

    if (typeof uuid !== 'string') {
      throw new Error(`${fieldName} must be a string`);
    }

    if (!this.uuidPattern.test(uuid)) {
      throw new Error(`${fieldName} must be a valid UUID format`);
    }

    // Check for obvious invalid UUIDs
    if (uuid === '00000000-0000-0000-0000-000000000000') {
      throw new Error(`${fieldName} cannot be null UUID`);
    }
  }

  /**
   * Validate date range object
   * 
   * @param {Object} dateRange - Date range to validate
   * @throws {Error} If date range is invalid
   */
  validateDateRange(dateRange) {
    if (!dateRange || typeof dateRange !== 'object') {
      throw new Error('date_range is required and must be an object');
    }

    const { start_date, end_date } = dateRange;

    // Validate required fields
    if (!start_date) {
      throw new Error('start_date is required in date_range');
    }

    if (!end_date) {
      throw new Error('end_date is required in date_range');
    }

    // Validate date formats
    const startDate = this.validateAndParseDate(start_date, 'start_date');
    const endDate = this.validateAndParseDate(end_date, 'end_date');

    // Validate date logic
    if (startDate >= endDate) {
      throw new Error('start_date must be before end_date');
    }

    // Validate date range duration
    const rangeDays = (endDate - startDate) / (1000 * 60 * 60 * 24);
    if (rangeDays > this.maxDateRangeDays) {
      throw new Error(`Date range cannot exceed ${this.maxDateRangeDays} days`);
    }

    // Validate date bounds
    if (startDate < this.minDate) {
      throw new Error(`start_date cannot be before ${this.minDate.toISOString()}`);
    }

    // Check if end_date is in the future (using current time, not server start time)
    const now = new Date();
    if (endDate > now) {
      throw new Error('end_date cannot be in the future');
    }
  }

  /**
   * Validate and parse date string
   * 
   * @param {string} dateString - Date string to validate
   * @param {string} fieldName - Name of field being validated
   * @returns {Date} Parsed date object
   * @throws {Error} If date is invalid
   */
  validateAndParseDate(dateString, fieldName) {
    if (typeof dateString !== 'string') {
      throw new Error(`${fieldName} must be a string`);
    }

    // Try to parse the date
    const date = new Date(dateString);
    
    if (isNaN(date.getTime())) {
      throw new Error(`${fieldName} must be a valid ISO 8601 date string`);
    }

    // Validate ISO 8601 format more strictly
    if (!this.isValidISO8601(dateString)) {
      throw new Error(`${fieldName} must be in ISO 8601 format (YYYY-MM-DDTHH:mm:ss.sssZ)`);
    }

    return date;
  }

  /**
   * Validate metrics array
   * 
   * @param {Array} metrics - Metrics array to validate
   * @throws {Error} If metrics are invalid
   */
  validateMetrics(metrics) {
    if (!Array.isArray(metrics)) {
      throw new Error('metrics must be an array');
    }

    if (metrics.length === 0) {
      throw new Error('metrics array cannot be empty');
    }

    // Check for duplicates
    const uniqueMetrics = new Set(metrics);
    if (uniqueMetrics.size !== metrics.length) {
      throw new Error('metrics array cannot contain duplicates');
    }

    // Validate each metric
    for (const metric of metrics) {
      if (typeof metric !== 'string') {
        throw new Error('All metrics must be strings');
      }

      if (!this.validMetrics.includes(metric)) {
        throw new Error(`Invalid metric: ${metric}. Valid metrics are: ${this.validMetrics.join(', ')}`);
      }
    }
  }

  /**
   * Check if string is valid ISO 8601 format
   * 
   * @param {string} dateString - Date string to check
   * @returns {boolean} Whether string is valid ISO 8601
   */
  isValidISO8601(dateString) {
    // Basic ISO 8601 pattern check
    const iso8601Pattern = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(\.\d{3})?Z?$/;
    return iso8601Pattern.test(dateString);
  }

  /**
   * Sanitize string input to prevent injection attacks
   * 
   * @param {string} input - String to sanitize
   * @param {Object} options - Sanitization options
   * @returns {string} Sanitized string
   */
  sanitizeString(input, options = {}) {
    if (typeof input !== 'string') {
      return input;
    }

    let sanitized = input;

    // Remove or escape potentially dangerous characters
    if (options.removeHtml !== false) {
      // Remove HTML tags
      sanitized = sanitized.replace(/<[^>]*>/g, '');
    }

    if (options.removeScripts !== false) {
      // Remove script-like content
      sanitized = sanitized.replace(/javascript:/gi, '');
      sanitized = sanitized.replace(/vbscript:/gi, '');
      sanitized = sanitized.replace(/onload=/gi, '');
      sanitized = sanitized.replace(/onerror=/gi, '');
    }

    if (options.removeSql !== false) {
      // Remove obvious SQL injection attempts
      const sqlPatterns = [
        /(\b(SELECT|INSERT|UPDATE|DELETE|DROP|CREATE|ALTER|EXEC|EXECUTE)\b)/gi,
        /(UNION\s+SELECT)/gi,
        /('\s*OR\s*'1'\s*=\s*'1)/gi,
        /(--|\#|\/\*)/g
      ];

      sqlPatterns.forEach(pattern => {
        sanitized = sanitized.replace(pattern, '');
      });
    }

    // Trim whitespace
    sanitized = sanitized.trim();

    // Limit length if specified
    if (options.maxLength && sanitized.length > options.maxLength) {
      sanitized = sanitized.substring(0, options.maxLength);
    }

    return sanitized;
  }

  /**
   * Validate pagination parameters
   * 
   * @param {Object} pagination - Pagination parameters
   * @throws {Error} If pagination is invalid
   */
  validatePagination(pagination) {
    if (!pagination) return;

    const { page, limit, offset } = pagination;

    if (page !== undefined) {
      if (!Number.isInteger(page) || page < 1) {
        throw new Error('page must be a positive integer');
      }
      
      if (page > 10000) {
        throw new Error('page number too large (max 10000)');
      }
    }

    if (limit !== undefined) {
      if (!Number.isInteger(limit) || limit < 1) {
        throw new Error('limit must be a positive integer');
      }
      
      if (limit > 1000) {
        throw new Error('limit too large (max 1000)');
      }
    }

    if (offset !== undefined) {
      if (!Number.isInteger(offset) || offset < 0) {
        throw new Error('offset must be a non-negative integer');
      }
    }
  }

  /**
   * Validate sort parameters
   * 
   * @param {Object} sort - Sort parameters
   * @param {Array<string>} allowedFields - Fields allowed for sorting
   * @throws {Error} If sort parameters are invalid
   */
  validateSort(sort, allowedFields = []) {
    if (!sort) return;

    const { field, direction } = sort;

    if (field !== undefined) {
      if (typeof field !== 'string') {
        throw new Error('sort field must be a string');
      }

      if (allowedFields.length > 0 && !allowedFields.includes(field)) {
        throw new Error(`Invalid sort field: ${field}. Allowed fields: ${allowedFields.join(', ')}`);
      }
    }

    if (direction !== undefined) {
      if (!['asc', 'desc', 'ASC', 'DESC'].includes(direction)) {
        throw new Error('sort direction must be "asc" or "desc"');
      }
    }
  }

  /**
   * Validate filter parameters
   * 
   * @param {Object} filters - Filter parameters
   * @param {Array<string>} allowedFields - Fields allowed for filtering
   * @throws {Error} If filter parameters are invalid
   */
  validateFilters(filters, allowedFields = []) {
    if (!filters || typeof filters !== 'object') return;

    for (const [field, value] of Object.entries(filters)) {
      if (allowedFields.length > 0 && !allowedFields.includes(field)) {
        throw new Error(`Invalid filter field: ${field}. Allowed fields: ${allowedFields.join(', ')}`);
      }

      // Basic validation - can be extended based on field types
      if (value === null || value === undefined) {
        throw new Error(`Filter value for ${field} cannot be null or undefined`);
      }

      // Sanitize string filters
      if (typeof value === 'string') {
        filters[field] = this.sanitizeString(value);
      }
    }
  }

  /**
   * Validate list_apps arguments
   * 
   * @param {Object} args - Arguments to validate
   * @throws {Error} If validation fails
   */
  validateListAppsArgs(args) {
    // list_apps takes no arguments, so just ensure it's an empty object
    const allowedKeys = [];
    const providedKeys = Object.keys(args);
    
    const invalidKeys = providedKeys.filter(key => !allowedKeys.includes(key));
    if (invalidKeys.length > 0) {
      throw new Error(`Invalid arguments for list_apps: ${invalidKeys.join(', ')}. No arguments are required.`);
    }
  }
}