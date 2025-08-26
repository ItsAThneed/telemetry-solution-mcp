#!/usr/bin/env node

/**
 * Test MCP Server for Inspector Testing
 * 
 * This is a simplified version of the MCP server that uses mock data
 * instead of requiring a database connection. Perfect for demonstrating
 * MCP Inspector functionality without database setup.
 */

import { Server } from '@modelcontextprotocol/sdk/server/index.js';
import { StdioServerTransport } from '@modelcontextprotocol/sdk/server/stdio.js';
import { CallToolRequestSchema, ListToolsRequestSchema } from '@modelcontextprotocol/sdk/types.js';
import dotenv from 'dotenv';

// Load test environment variables
dotenv.config({ path: '.env.test' });

/**
 * Mock Analytics Service for Testing
 */
class MockAnalyticsService {
  async getAppAnalytics(appId, dateRange, metrics = []) {
    return {
      app: {
        id: appId,
        appName: "Demo Mobile App",
        createdAt: "2023-12-01T00:00:00.000Z"
      },
      sessions: {
        totalSessions: 15420,
        averageDurationMs: 324000,
        endReasons: {
          "explicit": 12330,
          "timeout": 3090
        },
        sessionsPerDay: [
          { date: "2024-01-01", sessions: 520 },
          { date: "2024-01-02", sessions: 487 },
          { date: "2024-01-03", sessions: 612 }
        ]
      },
      actions: {
        totalActions: 89342,
        categories: {
          "Button Press": 34521,
          "Navigation": 28904,
          "Search": 14567,
          "Form Submit": 11350
        },
        actionsPerDay: [
          { date: "2024-01-01", actions: 2840 },
          { date: "2024-01-02", actions: 2654 },
          { date: "2024-01-03", actions: 3125 }
        ]
      },
      errors: {
        totalErrors: 234,
        uniqueErrors: 45,
        topErrors: [
          { error: "Network timeout", count: 89 },
          { error: "Invalid input validation", count: 67 },
          { error: "Authentication failed", count: 34 },
          { error: "Resource not found", count: 28 }
        ],
        errorsPerDay: [
          { date: "2024-01-01", errors: 12 },
          { date: "2024-01-02", errors: 8 },
          { date: "2024-01-03", errors: 15 }
        ]
      },
      users: {
        totalIdentities: 8934,
        activeIdentities: 6712,
        registeredUsers: 4523,
        anonymousUsers: 4411
      },
      versions: {
        versions: {
          "1.2.3": 8234,
          "1.2.2": 4561,
          "1.2.1": 2625
        },
        totalVersions: 3
      },
      performance: {
        averageSessionDuration: 324000,
        medianSessionDuration: 280000,
        shortSessions: 1234,
        longSessions: 567
      }
    };
  }

  async getUserBehavior(identityId, dateRange) {
    return {
      identity: {
        id: identityId,
        hardwareSignature: "hw_sig_abc123...",
        createdAt: "2023-11-15T00:00:00.000Z"
      },
      iauCombinations: 3,
      sessionPatterns: {
        totalSessions: 45,
        averageDuration: 412000,
        sessionFrequency: {
          averageDaysBetween: 2.3,
          frequency: "weekly"
        },
        preferredTimes: {
          mostActiveHours: [
            { hour: 14, sessions: 12 },
            { hour: 20, sessions: 10 },
            { hour: 9, sessions: 8 }
          ]
        }
      },
      actionSequences: {
        totalActions: 234,
        commonSequences: [
          { sequence: "Login -> Dashboard", count: 23 },
          { sequence: "Search -> Results", count: 19 },
          { sequence: "Navigation -> Details", count: 16 }
        ],
        actionCategories: {
          "Button Press": 89,
          "Navigation": 67,
          "Search": 45,
          "Form Submit": 33
        }
      },
      appUsage: [
        {
          appName: "Demo Mobile App",
          sessions: 32,
          totalTime: 13248000
        },
        {
          appName: "Demo Web App", 
          sessions: 13,
          totalTime: 5412000
        }
      ],
      errorPatterns: {
        totalErrors: 5,
        errorTypes: {
          "Network timeout": 3,
          "Invalid input": 2
        },
        errorFrequency: 0.11
      },
      usageTrends: {
        dailyActivity: [
          { date: "2024-01-01", sessions: 2, total_time_seconds: 1200 },
          { date: "2024-01-02", sessions: 1, total_time_seconds: 800 },
          { date: "2024-01-03", sessions: 3, total_time_seconds: 1800 }
        ],
        growthTrend: "increasing"
      }
    };
  }

  async getSessionFlow(sessionId) {
    return {
      session: {
        id: sessionId,
        start: "2024-01-15T14:30:00.000Z",
        end: "2024-01-15T14:45:30.000Z",
        duration: 930000,
        endReason: "explicit",
        appVersion: "1.2.3"
      },
      context: {
        app: "Demo Mobile App",
        identity: "hw_sig_abc...",
        user: "demo_user_123"
      },
      timeline: [
        {
          type: "session_start",
          timestamp: "2024-01-15T14:30:00.000Z",
          data: { appVersion: "1.2.3" }
        },
        {
          type: "action",
          timestamp: "2024-01-15T14:30:15.000Z",
          data: {
            category: "Navigation",
            subcategory: "Menu Open",
            dataType: "text",
            dataValue: "main_menu",
            dataDescription: "User opened main navigation menu"
          }
        },
        {
          type: "action",
          timestamp: "2024-01-15T14:31:22.000Z",
          data: {
            category: "Button Press",
            subcategory: "Search",
            dataType: "text",
            dataValue: "product search",
            dataDescription: "User initiated product search"
          }
        },
        {
          type: "action",
          timestamp: "2024-01-15T14:33:45.000Z",
          data: {
            category: "Form Submit",
            subcategory: "Search Query",
            dataType: "text",
            dataValue: "wireless headphones",
            dataDescription: "Search query submitted"
          }
        },
        {
          type: "error",
          timestamp: "2024-01-15T14:34:12.000Z",
          data: {
            errorDescription: "Network timeout during search",
            supportingData: "Connection timeout after 30s, retry count: 1"
          }
        },
        {
          type: "action",
          timestamp: "2024-01-15T14:34:45.000Z",
          data: {
            category: "Button Press",
            subcategory: "Retry",
            dataType: "text",
            dataValue: "retry_search",
            dataDescription: "User retried failed search"
          }
        },
        {
          type: "feedback",
          timestamp: "2024-01-15T14:44:30.000Z",
          data: {
            category: "Feedback",
            description: "Search is sometimes slow, but overall good app"
          }
        },
        {
          type: "session_end",
          timestamp: "2024-01-15T14:45:30.000Z",
          data: { endReason: "explicit" }
        }
      ],
      statistics: {
        totalActions: 4,
        totalErrors: 1,
        totalFeedback: 1,
        actionCategories: {
          "Navigation": 1,
          "Button Press": 2,
          "Form Submit": 1
        },
        errorTypes: {
          "Network timeout during search": 1
        },
        averageTimeBetweenActions: 82500
      }
    };
  }

  async getErrorPatterns(appId, dateRange) {
    return {
      app: {
        id: appId,
        appName: "Demo Mobile App"
      },
      frequency: {
        totalErrors: 234,
        uniqueErrors: 45,
        errorsPerDay: [
          { date: "2024-01-01", errors: 12 },
          { date: "2024-01-02", errors: 8 },
          { date: "2024-01-03", errors: 15 },
          { date: "2024-01-04", errors: 9 },
          { date: "2024-01-05", errors: 18 }
        ],
        trend: "stable"
      },
      errorTypes: {
        runtime: 89,
        network: 67,
        validation: 45,
        other: 33
      },
      versionImpact: {
        "1.2.3": 145,
        "1.2.2": 67,
        "1.2.1": 22
      },
      userImpact: {
        totalAffectedUsers: 167,
        userErrorCounts: {
          "anonymous": 145,
          "demo_user_123": 12,
          "test_user_456": 8,
          "power_user_789": 15
        }
      },
      timePatterns: {
        hourlyDistribution: {
          "9": 15,
          "10": 12,
          "14": 25,
          "15": 18,
          "20": 22,
          "21": 19
        },
        dayOfWeekDistribution: {
          "1": 32, // Monday
          "2": 28, // Tuesday  
          "3": 35, // Wednesday
          "4": 30, // Thursday
          "5": 25, // Friday
          "6": 18, // Saturday
          "0": 22  // Sunday
        }
      },
      topErrors: [
        { error: "Network timeout", count: 89 },
        { error: "Invalid input validation", count: 67 },
        { error: "Authentication failed", count: 34 },
        { error: "Resource not found", count: 28 },
        { error: "Database connection lost", count: 16 }
      ],
      recentCritical: [
        {
          id: "error_001",
          description: "Critical database connection failure",
          timestamp: "2024-01-15T10:30:00.000Z",
          appVersion: "1.2.3",
          user: "demo_user_123"
        },
        {
          id: "error_002",
          description: "Authentication service unavailable",
          timestamp: "2024-01-15T09:45:00.000Z",
          appVersion: "1.2.3",
          user: "anonymous"
        }
      ]
    };
  }
}

/**
 * Mock Authentication Service for Testing
 */
class MockAuthService {
  constructor() {
    this.validApiKeys = [
      'test-mcp-key-12345678901234567890123456789012',
      'inspector-test-key-12345678901234567890123456',
      'inspector-dev-token-12345678901234567890123456789012'
    ];
    this.adminApiKeys = [
      'admin-test-key-12345678901234567890123456789012'
    ];
    this.rateLimitMap = new Map();
  }

  async authenticate(request) {
    const token = this.extractBearerToken(request);
    
    if (!token) {
      throw new Error('Authentication required. Provide Bearer token in request.');
    }

    const isValidKey = this.validApiKeys.includes(token);
    const isAdminKey = this.adminApiKeys.includes(token);

    if (!isValidKey && !isAdminKey) {
      throw new Error('Invalid API key');
    }

    console.log(`✅ Authentication successful for key: ${token.substring(0, 20)}...`);

    return {
      isValid: true,
      isAdmin: isAdminKey,
      keyId: this.hashApiKey(token),
      permissions: this.getKeyPermissions(isAdminKey)
    };
  }

  extractBearerToken(request) {
    if (request.meta && request.meta.authorization) {
      const authHeader = request.meta.authorization;
      if (authHeader.startsWith('Bearer ')) {
        return authHeader.substring(7);
      }
    }

    // For development testing
    if (process.env.NODE_ENV === 'test' && process.env.MCP_DEV_TOKEN) {
      return process.env.MCP_DEV_TOKEN;
    }

    return null;
  }

  getKeyPermissions(isAdmin) {
    const basePermissions = [
      'query_app_analytics',
      'query_user_behavior',
      'generate_session_flow',
      'analyze_error_patterns'
    ];

    if (isAdmin) {
      return [...basePermissions, 'admin_analytics', 'system_health'];
    }

    return basePermissions;
  }

  hashApiKey(apiKey) {
    let hash = 0;
    for (let i = 0; i < apiKey.length; i++) {
      const char = apiKey.charCodeAt(i);
      hash = ((hash << 5) - hash) + char;
      hash = hash & hash;
    }
    return `key_${Math.abs(hash).toString(16)}`;
  }
}

/**
 * Test MCP Server Implementation
 */
class TestMCPServer {
  constructor() {
    this.server = new Server(
      {
        name: 'telemetry-mcp-server-test',
        version: '1.0.0-test',
      },
      {
        capabilities: {
          tools: {},
        },
      }
    );

    this.authService = new MockAuthService();
    this.analyticsService = new MockAnalyticsService();

    this.setupToolHandlers();
  }

  setupToolHandlers() {
    this.server.setRequestHandler(ListToolsRequestSchema, this.handleListTools.bind(this));
    this.server.setRequestHandler(CallToolRequestSchema, this.handleCallTool.bind(this));
  }

  async handleListTools() {
    console.log('📋 Handling list tools request');
    
    return {
      tools: [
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
          description: 'Analyze user behavior patterns for a specific identity including session patterns, action sequences, and usage trends',
          inputSchema: {
            type: 'object',
            properties: {
              identity_id: {
                type: 'string',
                description: 'The UUID of the identity to analyze behavior for',
                pattern: '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'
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

  async handleCallTool(request) {
    const { name, arguments: args } = request.params;
    
    console.log(`🔧 Handling tool call: ${name}`);
    console.log(`   Arguments:`, JSON.stringify(args, null, 2));

    try {
      // Authenticate the request
      await this.authService.authenticate(request);

      // Basic validation (simplified for testing)
      if (!args || typeof args !== 'object') {
        throw new Error('Tool arguments must be an object');
      }

      // Route to appropriate tool handler
      switch (name) {
        case 'query_app_analytics':
          return await this.handleQueryAppAnalytics(args);
        case 'query_user_behavior':
          return await this.handleQueryUserBehavior(args);
        case 'generate_session_flow':
          return await this.handleGenerateSessionFlow(args);
        case 'analyze_error_patterns':
          return await this.handleAnalyzeErrorPatterns(args);
        default:
          throw new Error(`Unknown tool: ${name}`);
      }
    } catch (error) {
      console.error(`❌ Error handling tool call ${name}:`, error.message);
      
      return {
        content: [
          {
            type: 'text',
            text: JSON.stringify({
              success: false,
              error: error.message,
              details: process.env.NODE_ENV === 'test' ? error.stack : undefined
            }, null, 2)
          }
        ]
      };
    }
  }

  async handleQueryAppAnalytics(args) {
    console.log('📊 Executing query_app_analytics');
    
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

  async handleQueryUserBehavior(args) {
    console.log('👤 Executing query_user_behavior');
    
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

  async handleGenerateSessionFlow(args) {
    console.log('🔄 Executing generate_session_flow');
    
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

  async handleAnalyzeErrorPatterns(args) {
    console.log('🚨 Executing analyze_error_patterns');
    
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

  async start() {
    const transport = new StdioServerTransport();
    
    console.log('🚀 Starting Test MCP Server for Inspector...');
    console.log('🔑 Authentication: Mock auth service with test API keys');
    console.log('📊 Analytics: Mock data service with realistic sample data');
    console.log('');
    
    try {
      await this.server.connect(transport);
      console.log('✅ Test MCP Server started successfully and ready for Inspector testing!');
      
    } catch (error) {
      console.error('❌ Failed to start Test MCP Server:', error);
      process.exit(1);
    }
  }
}

// Start the test server
const testServer = new TestMCPServer();
testServer.start().catch((error) => {
  console.error('❌ Failed to start Test MCP Server:', error);
  process.exit(1);
});