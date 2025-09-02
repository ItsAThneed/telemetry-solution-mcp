#!/usr/bin/env node

/**
 * Telemetry Solution MCP Server
 * 
 * Production-ready MCP server providing secure read-only access to telemetry analytics data.
 * Implements the four core analytics tools with proper authentication, validation, and security.
 * 
 * Features:
 * - Bearer token authentication with rate limiting
 * - Comprehensive error handling and logging
 * - Integration with existing Prisma database models
 * - Production-ready security measures
 * - Testable with MCP Inspector tool
 */

import { Server } from '@modelcontextprotocol/sdk/server/index.js';
import { StdioServerTransport } from '@modelcontextprotocol/sdk/server/stdio.js';
import { CallToolRequestSchema, ListToolsRequestSchema } from '@modelcontextprotocol/sdk/types.js';
import dotenv from 'dotenv';
import { fileURLToPath } from 'url';
import { dirname, resolve } from 'path';

// Import our custom modules
import { PrismaService } from './services/prismaService.js';
import { AuthService } from './services/authService.js';
import { AnalyticsService } from './services/analyticsService.js';
import { Logger } from './utils/logger.js';
import { ValidationService } from './utils/validation.js';

// Load environment variables from root directory
const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);
dotenv.config({ path: resolve(__dirname, '../../.env') });

/**
 * Main MCP Server class
 */
class TelemetryMCPServer {
  constructor() {
    this.server = new Server(
      {
        name: 'telemetry-mcp-server',
        version: '1.0.0',
      },
      {
        capabilities: {
          tools: {},
        },
      }
    );

    // Initialize services
    this.prismaService = new PrismaService();
    this.authService = new AuthService();
    this.analyticsService = new AnalyticsService(this.prismaService);
    this.validationService = new ValidationService();
    this.logger = new Logger('TelemetryMCPServer');

    // Bind methods to preserve 'this' context
    this.handleListTools = this.handleListTools.bind(this);
    this.handleCallTool = this.handleCallTool.bind(this);

    this.setupErrorHandling();
    this.setupToolHandlers();
  }

  /**
   * Setup global error handling for the server
   */
  setupErrorHandling() {
    process.on('uncaughtException', (error) => {
      this.logger.error('Uncaught Exception:', error);
      process.exit(1);
    });

    process.on('unhandledRejection', (reason, promise) => {
      this.logger.error('Unhandled Rejection at:', promise, 'reason:', reason);
      process.exit(1);
    });
  }

  /**
   * Setup MCP tool handlers
   */
  setupToolHandlers() {
    this.server.setRequestHandler(ListToolsRequestSchema, this.handleListTools);
    this.server.setRequestHandler(CallToolRequestSchema, this.handleCallTool);
  }

  /**
   * Handle list tools request - returns all available tools
   */
  async handleListTools() {
    this.logger.info('Handling list tools request');
    
    return {
      tools: [
        {
          name: 'list_apps',
          description: 'List all available apps in the telemetry system with their IDs and names',
          inputSchema: {
            type: 'object',
            properties: {},
            additionalProperties: false
          }
        },
        {
          name: 'query_app_analytics',
          description: 'Query comprehensive analytics data for a specific app including sessions, actions, errors, and user behavior patterns',
          inputSchema: {
            type: 'object',
            properties: {
              app_id: {
                type: 'string',
                description: 'The UUID of the app to query analytics for',
                pattern: '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'
              },
              date_range: {
                type: 'object',
                properties: {
                  start_date: {
                    type: 'string',
                    format: 'date-time',
                    description: 'Start date for analytics query (ISO 8601 format)'
                  },
                  end_date: {
                    type: 'string',
                    format: 'date-time',
                    description: 'End date for analytics query (ISO 8601 format)'
                  }
                },
                required: ['start_date', 'end_date']
              },
              metrics: {
                type: 'array',
                items: {
                  type: 'string',
                  enum: ['sessions', 'actions', 'errors', 'users', 'versions', 'performance']
                },
                description: 'Specific metrics to include in the analytics query'
              }
            },
            required: ['app_id', 'date_range']
          }
        },
        {
          name: 'query_user_behavior',
          description: 'Analyze user behavior patterns for a specific identity (supports both UUID and hardware signature) including session patterns, action sequences, usage trends, and detailed app usage',
          inputSchema: {
            type: 'object',
            properties: {
              identity_id: {
                type: 'string',
                description: 'The UUID or hardware signature of the identity to analyze behavior for'
              },
              date_range: {
                type: 'object',
                properties: {
                  start_date: {
                    type: 'string',
                    format: 'date-time',
                    description: 'Start date for behavior analysis (ISO 8601 format)'
                  },
                  end_date: {
                    type: 'string',
                    format: 'date-time',
                    description: 'End date for behavior analysis (ISO 8601 format)'
                  }
                },
                required: ['start_date', 'end_date']
              }
            },
            required: ['identity_id', 'date_range']
          }
        },
        {
          name: 'get_recent_sessions',
          description: 'Get recent sessions for an app with their IDs, users, and basic details to enable specific session analysis',
          inputSchema: {
            type: 'object',
            properties: {
              app_id: {
                type: 'string',
                description: 'The UUID of the app to get recent sessions for',
                pattern: '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'
              },
              limit: {
                type: 'integer',
                description: 'Number of recent sessions to return (default: 10, max: 50)',
                minimum: 1,
                maximum: 50
              }
            },
            required: ['app_id']
          }
        },
        {
          name: 'generate_session_flow',
          description: 'Generate a detailed flow analysis of actions and events within a specific session',
          inputSchema: {
            type: 'object',
            properties: {
              session_id: {
                type: 'string',
                description: 'The UUID of the session to generate flow analysis for',
                pattern: '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'
              }
            },
            required: ['session_id']
          }
        },
        {
          name: 'get_session_actions',
          description: 'Get all actions logged in a specific session with full details including category, subcategory, and data',
          inputSchema: {
            type: 'object',
            properties: {
              session_id: {
                type: 'string',
                description: 'The UUID of the session to get actions for',
                pattern: '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'
              }
            },
            required: ['session_id']
          }
        },
        {
          name: 'get_session_feedback',
          description: 'Get all user feedback submitted in a specific session including the feedback text and category',
          inputSchema: {
            type: 'object',
            properties: {
              session_id: {
                type: 'string',
                description: 'The UUID of the session to get feedback for',
                pattern: '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'
              }
            },
            required: ['session_id']
          }
        },
        {
          name: 'analyze_error_patterns',
          description: 'Analyze error patterns for an app including frequency, types, and trends over time',
          inputSchema: {
            type: 'object',
            properties: {
              app_id: {
                type: 'string',
                description: 'The UUID of the app to analyze error patterns for',
                pattern: '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'
              },
              date_range: {
                type: 'object',
                properties: {
                  start_date: {
                    type: 'string',
                    format: 'date-time',
                    description: 'Start date for error pattern analysis (ISO 8601 format)'
                  },
                  end_date: {
                    type: 'string',
                    format: 'date-time',
                    description: 'End date for error pattern analysis (ISO 8601 format)'
                  }
                },
                required: ['start_date', 'end_date']
              }
            },
            required: ['app_id', 'date_range']
          }
        }
      ]
    };
  }

  /**
   * Handle call tool request - routes to specific tool implementations
   */
  async handleCallTool(request) {
    const { name, arguments: args } = request.params;
    
    this.logger.info(`Handling tool call: ${name}`, { args });

    try {
      // Authenticate the request
      await this.authService.authenticate(request);

      // Validate input arguments
      this.validationService.validateToolArguments(name, args);

      // Route to appropriate tool handler
      switch (name) {
        case 'list_apps':
          return await this.handleListApps(args);
        case 'query_app_analytics':
          return await this.handleQueryAppAnalytics(args);
        case 'query_user_behavior':
          return await this.handleQueryUserBehavior(args);
        case 'get_recent_sessions':
          return await this.handleGetRecentSessions(args);
        case 'generate_session_flow':
          return await this.handleGenerateSessionFlow(args);
        case 'get_session_actions':
          return await this.handleGetSessionActions(args);
        case 'get_session_feedback':
          return await this.handleGetSessionFeedback(args);
        case 'analyze_error_patterns':
          return await this.handleAnalyzeErrorPatterns(args);
        default:
          throw new Error(`Unknown tool: ${name}`);
      }
    } catch (error) {
      this.logger.error(`Error handling tool call ${name}:`, error);
      
      return {
        content: [
          {
            type: 'text',
            text: JSON.stringify({
              success: false,
              error: error.message,
              details: process.env.NODE_ENV === 'development' ? error.stack : undefined
            }, null, 2)
          }
        ]
      };
    }
  }

  /**
   * Handle list_apps tool
   */
  async handleListApps(args) {
    this.logger.info('Executing list_apps');
    
    const apps = await this.analyticsService.getAppsList();

    return {
      content: [
        {
          type: 'text',
          text: JSON.stringify({
            success: true,
            data: apps,
            timestamp: new Date().toISOString()
          }, null, 2)
        }
      ]
    };
  }

  /**
   * Handle query_app_analytics tool
   */
  async handleQueryAppAnalytics(args) {
    this.logger.info('Executing query_app_analytics', { app_id: args.app_id });
    
    const analytics = await this.analyticsService.getAppAnalytics(
      args.app_id,
      args.date_range,
      args.metrics
    );

    return {
      content: [
        {
          type: 'text',
          text: JSON.stringify({
            success: true,
            data: analytics,
            timestamp: new Date().toISOString()
          }, null, 2)
        }
      ]
    };
  }

  /**
   * Handle query_user_behavior tool
   */
  async handleQueryUserBehavior(args) {
    this.logger.info('Executing query_user_behavior', { identity_id: args.identity_id });
    
    const behavior = await this.analyticsService.getUserBehavior(
      args.identity_id,
      args.date_range
    );

    return {
      content: [
        {
          type: 'text',
          text: JSON.stringify({
            success: true,
            data: behavior,
            timestamp: new Date().toISOString()
          }, null, 2)
        }
      ]
    };
  }

  /**
   * Handle get_recent_sessions tool
   */
  async handleGetRecentSessions(args) {
    this.logger.info('Executing get_recent_sessions', { app_id: args.app_id });
    
    const sessions = await this.analyticsService.getRecentSessions(
      args.app_id,
      args.limit || 10
    );

    return {
      content: [
        {
          type: 'text',
          text: JSON.stringify({
            success: true,
            data: sessions,
            timestamp: new Date().toISOString()
          }, null, 2)
        }
      ]
    };
  }

  /**
   * Handle generate_session_flow tool
   */
  async handleGenerateSessionFlow(args) {
    this.logger.info('Executing generate_session_flow', { session_id: args.session_id });
    
    const sessionFlow = await this.analyticsService.getSessionFlow(args.session_id);

    return {
      content: [
        {
          type: 'text',
          text: JSON.stringify({
            success: true,
            data: sessionFlow,
            timestamp: new Date().toISOString()
          }, null, 2)
        }
      ]
    };
  }

  /**
   * Handle get_session_actions tool
   */
  async handleGetSessionActions(args) {
    this.logger.info('Executing get_session_actions', { session_id: args.session_id });
    
    const actions = await this.analyticsService.getSessionActions(args.session_id);

    return {
      content: [
        {
          type: 'text',
          text: JSON.stringify({
            success: true,
            data: actions,
            timestamp: new Date().toISOString()
          }, null, 2)
        }
      ]
    };
  }

  /**
   * Handle get_session_feedback tool
   */
  async handleGetSessionFeedback(args) {
    this.logger.info('Executing get_session_feedback', { session_id: args.session_id });
    
    const feedback = await this.analyticsService.getSessionFeedback(args.session_id);

    return {
      content: [
        {
          type: 'text',
          text: JSON.stringify({
            success: true,
            data: feedback,
            timestamp: new Date().toISOString()
          }, null, 2)
        }
      ]
    };
  }

  /**
   * Handle analyze_error_patterns tool
   */
  async handleAnalyzeErrorPatterns(args) {
    this.logger.info('Executing analyze_error_patterns', { app_id: args.app_id });
    
    const errorPatterns = await this.analyticsService.getErrorPatterns(
      args.app_id,
      args.date_range
    );

    return {
      content: [
        {
          type: 'text',
          text: JSON.stringify({
            success: true,
            data: errorPatterns,
            timestamp: new Date().toISOString()
          }, null, 2)
        }
      ]
    };
  }

  /**
   * Start the MCP server
   */
  async start() {
    const transport = new StdioServerTransport();
    
    this.logger.info('Starting Telemetry MCP Server...');
    
    try {
      await this.prismaService.connect();
      this.logger.info('Database connection established');
      
      await this.server.connect(transport);
      this.logger.info('MCP Server started successfully');
      
    } catch (error) {
      this.logger.error('Failed to start MCP Server:', error);
      process.exit(1);
    }
  }

  /**
   * Graceful shutdown
   */
  async shutdown() {
    this.logger.info('Shutting down MCP Server...');
    
    try {
      await this.prismaService.disconnect();
      this.logger.info('Database connection closed');
      
      // The MCP SDK handles transport cleanup automatically
      this.logger.info('MCP Server shutdown complete');
      
    } catch (error) {
      this.logger.error('Error during shutdown:', error);
    }
  }
}

// Handle graceful shutdown
const mcpServer = new TelemetryMCPServer();

process.on('SIGINT', async () => {
  await mcpServer.shutdown();
  process.exit(0);
});

process.on('SIGTERM', async () => {
  await mcpServer.shutdown();
  process.exit(0);
});

// Start the server
mcpServer.start().catch((error) => {
  console.error('Failed to start MCP Server:', error);
  process.exit(1);
});