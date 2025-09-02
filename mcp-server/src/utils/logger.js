/**
 * Logger utility for structured logging throughout the MCP server
 * 
 * Provides consistent logging with different levels, structured output,
 * and performance monitoring capabilities.
 */
export class Logger {
  constructor(context = 'MCPServer') {
    this.context = context;
    this.logLevel = process.env.LOG_LEVEL || 'info';
    this.enableStructuredLogs = process.env.STRUCTURED_LOGS === 'true';
    
    // Log levels in order of verbosity
    this.levels = {
      error: 0,
      warn: 1,
      info: 2,
      debug: 3
    };
  }

  /**
   * Check if log level should be output
   * 
   * @param {string} level - Log level to check
   * @returns {boolean} Whether to output this level
   */
  shouldLog(level) {
    return this.levels[level] <= this.levels[this.logLevel];
  }

  /**
   * Format log message for output
   * 
   * @param {string} level - Log level
   * @param {string} message - Log message
   * @param {Object} metadata - Additional metadata
   * @returns {string} Formatted log message
   */
  formatMessage(level, message, metadata = {}) {
    const timestamp = new Date().toISOString();
    
    if (this.enableStructuredLogs) {
      return JSON.stringify({
        timestamp,
        level: level.toUpperCase(),
        context: this.context,
        message,
        ...metadata
      });
    }
    
    // Human-readable format for development
    const metaStr = Object.keys(metadata).length > 0 
      ? ` | ${JSON.stringify(metadata)}`
      : '';
    
    return `[${timestamp}] ${level.toUpperCase()} [${this.context}] ${message}${metaStr}`;
  }

  /**
   * Log error message
   * 
   * @param {string} message - Error message
   * @param {Error|Object} error - Error object or metadata
   */
  error(message, error = {}) {
    if (!this.shouldLog('error')) return;
    
    const metadata = error instanceof Error 
      ? { 
          error: error.message, 
          stack: error.stack,
          code: error.code
        }
      : error;
    
    // Always use stderr for MCP compatibility
    process.stderr.write(this.formatMessage('error', message, metadata) + '\n');
  }

  /**
   * Log warning message
   * 
   * @param {string} message - Warning message
   * @param {Object} metadata - Additional metadata
   */
  warn(message, metadata = {}) {
    if (!this.shouldLog('warn')) return;
    
    // Always use stderr for MCP compatibility
    process.stderr.write(this.formatMessage('warn', message, metadata) + '\n');
  }

  /**
   * Log info message
   * 
   * @param {string} message - Info message
   * @param {Object} metadata - Additional metadata
   */
  info(message, metadata = {}) {
    if (!this.shouldLog('info')) return;
    
    // Always use stderr for MCP compatibility
    process.stderr.write(this.formatMessage('info', message, metadata) + '\n');
  }

  /**
   * Log debug message
   * 
   * @param {string} message - Debug message
   * @param {Object} metadata - Additional metadata
   */
  debug(message, metadata = {}) {
    if (!this.shouldLog('debug')) return;
    
    // Always use stderr for MCP compatibility
    process.stderr.write(this.formatMessage('debug', message, metadata) + '\n');
  }

  /**
   * Time a function execution and log the results
   * 
   * @param {string} operation - Name of operation being timed
   * @param {Function} fn - Function to execute and time
   * @returns {Promise<any>} Function result
   */
  async timeAsync(operation, fn) {
    const start = Date.now();
    this.debug(`Starting ${operation}`);
    
    try {
      const result = await fn();
      const duration = Date.now() - start;
      
      this.info(`Completed ${operation}`, { 
        duration_ms: duration,
        success: true 
      });
      
      return result;
    } catch (error) {
      const duration = Date.now() - start;
      
      this.error(`Failed ${operation}`, { 
        duration_ms: duration,
        error: error.message,
        success: false 
      });
      
      throw error;
    }
  }

  /**
   * Time a synchronous function execution and log the results
   * 
   * @param {string} operation - Name of operation being timed
   * @param {Function} fn - Function to execute and time
   * @returns {any} Function result
   */
  timeSync(operation, fn) {
    const start = Date.now();
    this.debug(`Starting ${operation}`);
    
    try {
      const result = fn();
      const duration = Date.now() - start;
      
      this.info(`Completed ${operation}`, { 
        duration_ms: duration,
        success: true 
      });
      
      return result;
    } catch (error) {
      const duration = Date.now() - start;
      
      this.error(`Failed ${operation}`, { 
        duration_ms: duration,
        error: error.message,
        success: false 
      });
      
      throw error;
    }
  }

  /**
   * Create a child logger with additional context
   * 
   * @param {string} childContext - Additional context to append
   * @returns {Logger} New logger instance
   */
  child(childContext) {
    return new Logger(`${this.context}:${childContext}`);
  }

  /**
   * Log performance metrics
   * 
   * @param {string} metric - Metric name
   * @param {number} value - Metric value
   * @param {string} unit - Unit of measurement
   * @param {Object} metadata - Additional metadata
   */
  metric(metric, value, unit = 'ms', metadata = {}) {
    this.info(`METRIC: ${metric}`, {
      metric,
      value,
      unit,
      ...metadata
    });
  }

  /**
   * Log audit events for security monitoring
   * 
   * @param {string} action - Action being audited
   * @param {Object} details - Audit details
   */
  audit(action, details = {}) {
    this.info(`AUDIT: ${action}`, {
      audit: true,
      action,
      timestamp: new Date().toISOString(),
      ...details
    });
  }

  /**
   * Log security events
   * 
   * @param {string} event - Security event type
   * @param {Object} details - Event details
   */
  security(event, details = {}) {
    this.warn(`SECURITY: ${event}`, {
      security: true,
      event,
      timestamp: new Date().toISOString(),
      ...details
    });
  }
}