// Create src/http-server.ts
import express from 'express';
import cors from 'cors';
import { ResourceHandler } from './handlers/resource-handler.js';
import { ToolHandler } from './handlers/tool-handler.js';
import { validateConfig } from './utils/config.js';

const app = express();
const PORT = parseInt(process.env.HTTP_PORT || '3000', 10);

// Middleware
app.use(cors());
app.use(express.json());

// Initialize handlers
const resourceHandler = new ResourceHandler();
const toolHandler = new ToolHandler();

// Validate configuration on startup
try {
  validateConfig();
  console.log('Configuration validated successfully');
} catch (error) {
  console.error('Configuration validation failed:', error);
  process.exit(1);
}

// Health check endpoint
app.get('/health', (req, res) => {
  res.json({ status: 'ok', timestamp: new Date().toISOString() });
});

// Server-Sent Events endpoint for real-time MCP communication
app.get('/sse', (req, res) => {
  res.writeHead(200, {
    'Content-Type': 'text/event-stream',
    'Cache-Control': 'no-cache',
    'Connection': 'keep-alive',
    'Access-Control-Allow-Origin': '*',
    'Access-Control-Allow-Headers': 'Cache-Control'
  });
  
  res.write('data: {"type":"connected","message":"MCP SSE connection established"}\n\n');
  
  // Keep connection alive with heartbeat
  const keepAlive = setInterval(() => {
    res.write('data: {"type":"heartbeat","timestamp":"' + new Date().toISOString() + '"}\n\n');
  }, 30000);
  
  req.on('close', () => {
    clearInterval(keepAlive);
  });
});

// Handle trailing slash variant for SSE
app.get('/sse/', (req, res) => {
  // Instead of redirecting, handle the request directly
  res.writeHead(200, {
    'Content-Type': 'text/event-stream',
    'Cache-Control': 'no-cache',
    'Connection': 'keep-alive',
    'Access-Control-Allow-Origin': '*',
    'Access-Control-Allow-Headers': 'Cache-Control'
  });
  
  res.write('data: {"type":"connected","message":"MCP SSE connection established (trailing slash)"}\n\n');
  
  // Keep connection alive with heartbeat
  const keepAlive = setInterval(() => {
    res.write('data: {"type":"heartbeat","timestamp":"' + new Date().toISOString() + '"}\n\n');
  }, 30000);
  
  req.on('close', () => {
    clearInterval(keepAlive);
  });
});

// Alternative SSE endpoints that some clients might expect
app.get('/events', (req, res) => {
  res.writeHead(200, {
    'Content-Type': 'text/event-stream',
    'Cache-Control': 'no-cache',
    'Connection': 'keep-alive',
    'Access-Control-Allow-Origin': '*'
  });

  // SAP oData specific endpoints - Generic version
app.get('/sap/services', async (req, res) => {
  try {
    const result = await toolHandler.callTool({
      params: {
        name: 'list_services',
        arguments: {}
      }
    } as any);
    
    res.json(result);
  } catch (error) {
    res.status(500).json({
      error: 'Failed to list SAP services',
      message: error instanceof Error ? error.message : 'Unknown error'
    });
  }
});

// Get metadata for specific service
app.get('/sap/services/:serviceName/metadata', async (req, res) => {
  try {
    const { serviceName } = req.params;
    const result = await toolHandler.callTool({
      params: {
        name: 'get_service_metadata',
        arguments: { serviceName }
      }
    } as any);
    
    res.json(result);
  } catch (error) {
    res.status(500).json({
      error: 'Failed to get service metadata',
      message: error instanceof Error ? error.message : 'Unknown error'
    });
  }
});

// Get entity sets for specific service
app.get('/sap/services/:serviceName/entitysets', async (req, res) => {
  try {
    const { serviceName } = req.params;
    const result = await toolHandler.callTool({
      params: {
        name: 'get_service_entitysets',
        arguments: { serviceName }
      }
    } as any);
    
    res.json(result);
  } catch (error) {
    res.status(500).json({
      error: 'Failed to get service entity sets',
      message: error instanceof Error ? error.message : 'Unknown error'
    });
  }
});

// Query entities from specific service and entity set
app.get('/sap/services/:serviceName/entities/:entitySetName', async (req, res) => {
  try {
    const { serviceName, entitySetName } = req.params;
    const { top, skip, filter, select, expand } = req.query;

    const result = await toolHandler.callTool({
      params: {
        name: 'query_entityset',
        arguments: {
          serviceName,
          entitySetName,
          ...(top && { top: parseInt(top as string) }),
          ...(skip && { skip: parseInt(skip as string) }),
          ...(filter && { filter: filter as string }),
          ...(select && { select: select as string }),
          ...(expand && { expand: expand as string })
        }
      }
    } as any);

    res.json(result);
  } catch (error) {
    res.status(500).json({
      error: 'Failed to query entity set',
      message: error instanceof Error ? error.message : 'Unknown error'
    });
  }
});

// Backward compatibility - redirect old endpoints
app.get('/sap/entities/:entitySetName', (req, res) => {
  res.status(400).json({
    error: 'Service name required',
    message: 'Use /sap/services/{serviceName}/entities/{entitySetName} instead',
    example: '/sap/services/ZCMM_FRVISIT_REPORT_CDS/entities/ServiceOrders'
  });
});
  
  res.write('data: {"type":"connected","message":"Events SSE connection established"}\n\n');
  
  req.on('close', () => {
    res.end();
  });
});

app.get('/stream', (req, res) => {
  res.writeHead(200, {
    'Content-Type': 'text/event-stream',
    'Cache-Control': 'no-cache',
    'Connection': 'keep-alive',
    'Access-Control-Allow-Origin': '*'
  });
  
  res.write('data: {"type":"connected","message":"Stream SSE connection established"}\n\n');
  
  req.on('close', () => {
    res.end();
  });
});

// MCP protocol over HTTP endpoint
app.post('/mcp', express.json(), async (req, res) => {
  try {
    const { jsonrpc, method, params, id } = req.body;
    let result;

    switch (method) {
      case 'initialize':
        result = {
          protocolVersion: "2024-11-05",
          capabilities: {
            tools: {},
            resources: {}
          },
          serverInfo: {
            name: "sap-odata-mcp-server",
            version: "1.0.0"
          }
        };
        break;
      case 'tools/list':
        result = { tools: toolHandler.getAvailableTools() };
        break;
      case 'tools/call':
        result = await toolHandler.callTool({ params } as any);
        break;
      case 'resources/list':
        result = { resources: await resourceHandler.listResources() };
        break;
      case 'resources/read':
        const content = await resourceHandler.readResource(params.uri);
        result = { contents: [{ uri: params.uri, mimeType: 'application/json', text: content }] };
        break;
      default:
        throw new Error(`Unknown method: ${method}`);
    }

    res.json({
      jsonrpc: jsonrpc || '2.0',
      id,
      result
    });
  } catch (error) {
    res.status(500).json({
      jsonrpc: '2.0',
      id: req.body?.id || null,
      error: {
        code: -32603,
        message: error instanceof Error ? error.message : 'Internal error'
      }
    });
  }
});

// List available tools
app.get('/tools', async (req, res) => {
  try {
    const tools = toolHandler.getAvailableTools();
    res.json({ tools });
  } catch (error) {
    res.status(500).json({ 
      error: 'Failed to list tools', 
      message: error instanceof Error ? error.message : 'Unknown error' 
    });
  }
});

// Call a tool
app.post('/tools/:toolName', async (req, res) => {
  try {
    const { toolName } = req.params;
    const arguments_ = req.body;

    const mockRequest = {
      params: {
        name: toolName,
        arguments: arguments_
      }
    };

    const result = await toolHandler.callTool(mockRequest as any);
    res.json(result);
  } catch (error) {
    res.status(500).json({
      error: 'Tool execution failed',
      message: error instanceof Error ? error.message : 'Unknown error'
    });
  }
});

// List available resources
app.get('/resources', async (req, res) => {
  try {
    // If URI parameter is provided, read that specific resource
    const { uri } = req.query;
    
    if (uri && typeof uri === 'string') {
      const content = await resourceHandler.readResource(uri);
      
      // Try to parse as JSON, fallback to text
      try {
        const jsonContent = JSON.parse(content);
        res.json(jsonContent);
      } catch {
        res.type('text/plain').send(content);
      }
      return;
    }

    // Otherwise, list all resources
    const resources = await resourceHandler.listResources();
    res.json({ resources });
  } catch (error) {
    res.status(500).json({
      error: 'Failed to list resources',
      message: error instanceof Error ? error.message : 'Unknown error'
    });
  }
});

// Read specific resource endpoints (safer than wildcard routes)
app.get('/resources/service-document', async (req, res) => {
  try {
    const content = await resourceHandler.readResource('sap://service-document');
    const jsonContent = JSON.parse(content);
    res.json(jsonContent);
  } catch (error) {
    res.status(500).json({
      error: 'Failed to read service document',
      message: error instanceof Error ? error.message : 'Unknown error'
    });
  }
});

app.get('/resources/metadata', async (req, res) => {
  try {
    const content = await resourceHandler.readResource('sap://metadata');
    const jsonContent = JSON.parse(content);
    res.json(jsonContent);
  } catch (error) {
    res.status(500).json({
      error: 'Failed to read metadata',
      message: error instanceof Error ? error.message : 'Unknown error'
    });
  }
});

app.get('/resources/entityset/:entitySetName', async (req, res) => {
  try {
    const { entitySetName } = req.params;
    const content = await resourceHandler.readResource(`sap://entityset/${entitySetName}`);
    const jsonContent = JSON.parse(content);
    res.json(jsonContent);
  } catch (error) {
    res.status(500).json({
      error: 'Failed to read entity set resource',
      message: error instanceof Error ? error.message : 'Unknown error'
    });
  }
});


// Get entity sets for specific service
app.get('/sap/services/:serviceName/entitysets', async (req, res) => {
  try {
    const { serviceName } = req.params;
    const result = await toolHandler.callTool({
      params: {
        name: 'get_service_entitysets',
        arguments: { serviceName }
      }
    } as any);
    
    res.json(result);
  } catch (error) {
    res.status(500).json({
      error: 'Failed to get service entity sets',
      message: error instanceof Error ? error.message : 'Unknown error'
    });
  }
});

// SAP oData specific endpoints
app.get('/sap/services', async (req, res) => {
  try {
    const result = await toolHandler.callTool({
      params: {
        name: 'get_service_metadata',
        arguments: {}
      }
    } as any);
    
    res.json(result);
  } catch (error) {
    res.status(500).json({
      error: 'Failed to get SAP services',
      message: error instanceof Error ? error.message : 'Unknown error'
    });
  }
});

app.get('/sap/entities/:entitySetName', async (req, res) => {
  try {
    const { entitySetName } = req.params;
    const { top, skip, filter, select, expand } = req.query;

    const result = await toolHandler.callTool({
      params: {
        name: 'query_entityset',
        arguments: {
          entitySetName,
          ...(top && { top: parseInt(top as string) }),
          ...(skip && { skip: parseInt(skip as string) }),
          ...(filter && { filter: filter as string }),
          ...(select && { select: select as string }),
          ...(expand && { expand: expand as string })
        }
      }
    } as any);

    res.json(result);
  } catch (error) {
    res.status(500).json({
      error: 'Failed to query entity set',
      message: error instanceof Error ? error.message : 'Unknown error'
    });
  }
});

app.get('/sap/entities/:entitySetName/:entityKey', async (req, res) => {
  try {
    const { entitySetName, entityKey } = req.params;
    const { select, expand } = req.query;

    const result = await toolHandler.callTool({
      params: {
        name: 'get_entity',
        arguments: {
          entitySetName,
          entityKey,
          ...(select && { select: select as string }),
          ...(expand && { expand: expand as string })
        }
      }
    } as any);

    res.json(result);
  } catch (error) {
    res.status(500).json({
      error: 'Failed to get entity',
      message: error instanceof Error ? error.message : 'Unknown error'
    });
  }
});

app.post('/sap/entities/:entitySetName', async (req, res) => {
  try {
    const { entitySetName } = req.params;
    const entityData = req.body;

    const result = await toolHandler.callTool({
      params: {
        name: 'create_entity',
        arguments: {
          entitySetName,
          entityData
        }
      }
    } as any);

    res.status(201).json(result);
  } catch (error) {
    res.status(500).json({
      error: 'Failed to create entity',
      message: error instanceof Error ? error.message : 'Unknown error'
    });
  }
});

// Generic resource reader using query parameter (fallback method)
app.get('/resource', async (req, res) => {
  try {
    const { uri } = req.query;
    
    if (!uri || typeof uri !== 'string') {
      return res.status(400).json({
        error: 'Missing URI parameter',
        message: 'Use ?uri=<resource-uri> query parameter'
      });
    }
    
    const content = await resourceHandler.readResource(uri);
    
    try {
      const jsonContent = JSON.parse(content);
      res.json(jsonContent);
    } catch {
      res.type('text/plain').send(content);
    }
  } catch (error) {
    res.status(500).json({
      error: 'Failed to read resource',
      message: error instanceof Error ? error.message : 'Unknown error'
    });
  }
});

// Error handling middleware
app.use((error: any, req: express.Request, res: express.Response, next: express.NextFunction) => {
  console.error('Express error:', error);
  res.status(500).json({
    error: 'Internal server error',
    message: error.message || 'Unknown error occurred'
  });
});

// 404 handler
app.use((req, res) => {
  res.status(404).json({
    error: 'Not found',
    message: `Route ${req.method} ${req.path} not found`
  });
});

// Start server
app.listen(PORT, '0.0.0.0', () => {
  console.log(`HTTP MCP Server running on http://localhost:${PORT}`);
  console.log(`Also accessible at http://0.0.0.0:${PORT}`);
  console.log('Available endpoints:');
  console.log('  GET  /health - Health check');
  console.log('  GET  /sse - Server-Sent Events endpoint');
  console.log('  GET  /sse/ - SSE with trailing slash (redirects)');
  console.log('  GET  /events - Alternative SSE endpoint');
  console.log('  GET  /stream - Alternative SSE endpoint');
  console.log('  POST /mcp - MCP protocol over HTTP');
  console.log('  GET  /tools - List available tools');
  console.log('  POST /tools/:toolName - Call a tool');
  console.log('  GET  /resources - List resources or read with ?uri= parameter');
  console.log('  GET  /resources/service-document - Read service document');
  console.log('  GET  /resources/metadata - Read metadata');
  console.log('  GET  /resources/entityset/:name - Read entity set resource');
  console.log('  GET  /resource?uri=<uri> - Read any resource by URI');
  console.log('  GET  /sap/services - Get SAP service metadata');
  console.log('  GET  /sap/entities/:entitySetName - Query entity set');
  console.log('  GET  /sap/entities/:entitySetName/:key - Get specific entity');
  console.log('  POST /sap/entities/:entitySetName - Create entity');
});

export default app;