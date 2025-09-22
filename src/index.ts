import { Server } from '@modelcontextprotocol/sdk/server/index.js';
import { StdioServerTransport } from '@modelcontextprotocol/sdk/server/stdio.js';
import {
  CallToolRequestSchema,
  ListResourcesRequestSchema,
  ReadResourceRequestSchema,
  ListToolsRequestSchema,
} from '@modelcontextprotocol/sdk/types.js';

import { ResourceHandler } from './handlers/resource-handler.js';
import { ToolHandler } from './handlers/tool-handler.js';
import { validateConfig, serverConfig } from './utils/config.js';
import { SAPAuthService } from './services/sap-auth.js';

// Suppress all console output except MCP protocol messages
const originalConsoleLog = console.log;
const originalConsoleError = console.error;
const originalConsoleWarn = console.warn;
const originalConsoleInfo = console.info;

// Redirect all logging to stderr to avoid interfering with MCP protocol
console.log = (...args: any[]) => originalConsoleError('[LOG]', ...args);
console.warn = (...args: any[]) => originalConsoleError('[WARN]', ...args);
console.info = (...args: any[]) => originalConsoleError('[INFO]', ...args);
console.error = (...args: any[]) => originalConsoleError('[ERROR]', ...args);

class SAPODataMCPServer {
  private server: Server;
  private resourceHandler: ResourceHandler;
  private toolHandler: ToolHandler;

  constructor() {
    this.server = new Server(
      {
        name: serverConfig.name,
        version: serverConfig.version,
      },
      {
        capabilities: {
          resources: {},
          tools: {},
        },
      }
    );

    this.resourceHandler = new ResourceHandler();
    this.toolHandler = new ToolHandler();

    this.setupHandlers();
  }

  private setupHandlers(): void {
    // Resource handlers
    this.server.setRequestHandler(ListResourcesRequestSchema, async () => {
      try {
        const resources = await this.resourceHandler.listResources();
        return { resources };
      } catch (error) {
        return { resources: [] };
      }
    });

    this.server.setRequestHandler(ReadResourceRequestSchema, async (request: any) => {
      try {
        const content = await this.resourceHandler.readResource(request.params.uri);
        return {
          contents: [
            {
              uri: request.params.uri,
              mimeType: 'application/json',
              text: content,
            },
          ],
        };
      } catch (error) {
        return {
          contents: [
            {
              uri: request.params.uri,
              mimeType: 'text/plain',
              text: `Error reading resource: ${error instanceof Error ? error.message : 'Unknown error'}`,
            },
          ],
        };
      }
    });

    // Tool handlers
    this.server.setRequestHandler(ListToolsRequestSchema, async () => {
      try {
        const tools = this.toolHandler.getAvailableTools();
        return { tools };
      } catch (error) {
        return { tools: [] };
      }
    });

    this.server.setRequestHandler(CallToolRequestSchema, async (request: any) => {
      try {
        return await this.toolHandler.callTool(request);
      } catch (error) {
        return {
          content: [
            {
              type: 'text',
              text: `Error: ${error instanceof Error ? error.message : 'Unknown error occurred'}`
            }
          ],
          isError: true
        };
      }
    });

    // Error handling
    this.server.onerror = (error: unknown) => {
      // Suppress server errors to avoid breaking MCP protocol
    };
  }

  async start(): Promise<void> {
    try {
      // Validate configuration
      validateConfig();

      // Test SAP connection (but don't fail if it doesn't work)
      try {
        const authService = new SAPAuthService();
        await authService.testConnection();
      } catch (error) {
        // Ignore connection errors for now
      }

      // Start the server
      const transport = new StdioServerTransport();
      await this.server.connect(transport);

    } catch (error) {
      process.exit(1);
    }
  }
}

// Handle uncaught exceptions
process.on('uncaughtException', () => {
  process.exit(1);
});

process.on('unhandledRejection', () => {
  process.exit(1);
});

// Start the server
const server = new SAPODataMCPServer();
server.start().catch(() => {
  process.exit(1);
});