import { PrismaClient } from '@prisma/client';
import { Logger } from '../utils/logger.js';

/**
 * PrismaService - Handles database connections and operations
 * 
 * This service provides a centralized way to interact with the database
 * using Prisma ORM. It includes connection management, error handling,
 * and performance monitoring.
 */
export class PrismaService {
  constructor() {
    this.prisma = null;
    this.logger = new Logger('PrismaService');
    this.isConnected = false;
  }

  /**
   * Initialize and connect to the database
   */
  async connect() {
    if (this.isConnected) {
      this.logger.warn('Database already connected');
      return;
    }

    try {
      this.logger.info('Connecting to database...');
      
      // Disable Prisma logs for MCP to prevent stdout interference
      this.prisma = new PrismaClient({
        log: ['error'], // Only log errors, no query/info logs that interfere with MCP stdio
        errorFormat: 'minimal',
      });

      // Test the connection
      await this.prisma.$connect();
      
      // Verify database is accessible
      await this.prisma.$queryRaw`SELECT 1`;
      
      this.isConnected = true;
      this.logger.info('Database connection established successfully');
      
    } catch (error) {
      this.logger.error('Failed to connect to database:', error);
      throw new Error(`Database connection failed: ${error.message}`);
    }
  }

  /**
   * Disconnect from the database
   */
  async disconnect() {
    if (!this.isConnected || !this.prisma) {
      this.logger.warn('Database not connected');
      return;
    }

    try {
      await this.prisma.$disconnect();
      this.isConnected = false;
      this.logger.info('Database connection closed');
      
    } catch (error) {
      this.logger.error('Error disconnecting from database:', error);
      throw error;
    }
  }

  /**
   * Get the Prisma client instance
   * 
   * @returns {PrismaClient} The Prisma client instance
   * @throws {Error} If not connected to database
   */
  getClient() {
    if (!this.isConnected || !this.prisma) {
      throw new Error('Database not connected. Call connect() first.');
    }
    
    return this.prisma;
  }

  /**
   * Execute a transaction with retry logic
   * 
   * @param {Function} transactionFn - Function that receives prisma transaction client
   * @param {Object} options - Transaction options
   * @returns {Promise<any>} Transaction result
   */
  async executeTransaction(transactionFn, options = {}) {
    if (!this.isConnected || !this.prisma) {
      throw new Error('Database not connected');
    }

    const maxRetries = options.maxRetries || 3;
    const timeout = options.timeout || 5000;

    for (let attempt = 1; attempt <= maxRetries; attempt++) {
      try {
        this.logger.debug(`Executing transaction attempt ${attempt}/${maxRetries}`);
        
        const result = await this.prisma.$transaction(transactionFn, {
          timeout,
          isolationLevel: options.isolationLevel || 'ReadCommitted',
        });

        this.logger.debug(`Transaction completed successfully on attempt ${attempt}`);
        return result;
        
      } catch (error) {
        this.logger.warn(`Transaction attempt ${attempt} failed:`, error.message);
        
        if (attempt === maxRetries) {
          this.logger.error(`Transaction failed after ${maxRetries} attempts:`, error);
          throw error;
        }
        
        // Wait before retry with exponential backoff
        const delay = Math.min(1000 * Math.pow(2, attempt - 1), 5000);
        await new Promise(resolve => setTimeout(resolve, delay));
      }
    }
  }

  /**
   * Health check - verify database connectivity
   * 
   * @returns {Promise<Object>} Health status object
   */
  async healthCheck() {
    const startTime = Date.now();
    
    try {
      if (!this.isConnected || !this.prisma) {
        return {
          status: 'unhealthy',
          error: 'Database not connected',
          responseTime: Date.now() - startTime
        };
      }

      // Simple query to test connectivity
      await this.prisma.$queryRaw`SELECT 1 as health_check`;
      
      const responseTime = Date.now() - startTime;
      
      return {
        status: 'healthy',
        responseTime,
        connection: 'active'
      };
      
    } catch (error) {
      const responseTime = Date.now() - startTime;
      
      this.logger.error('Database health check failed:', error);
      
      return {
        status: 'unhealthy',
        error: error.message,
        responseTime
      };
    }
  }

  /**
   * Get database statistics and metrics
   * 
   * @returns {Promise<Object>} Database statistics
   */
  async getStats() {
    if (!this.isConnected || !this.prisma) {
      throw new Error('Database not connected');
    }

    try {
      const stats = await this.prisma.$queryRaw`
        SELECT 
          schemaname,
          tablename,
          n_tup_ins as inserts,
          n_tup_upd as updates,
          n_tup_del as deletes,
          n_live_tup as live_rows,
          n_dead_tup as dead_rows
        FROM pg_stat_user_tables
        ORDER BY schemaname, tablename
      `;

      return {
        tables: stats,
        connection_status: this.isConnected ? 'connected' : 'disconnected',
        timestamp: new Date().toISOString()
      };
      
    } catch (error) {
      this.logger.error('Failed to get database stats:', error);
      throw error;
    }
  }
}