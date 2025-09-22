import { Tool, CallToolRequest, CallToolResult } from '@modelcontextprotocol/sdk/types.js';
import { z } from 'zod';
import { ODataClient } from '../services/odata-client.js';
import { logger } from '../utils/logger.js';

const QueryEntitySetSchema = z.object({
  entitySetName: z.string(),
  serviceName: z.string().optional(),
  filter: z.string().optional(),
  select: z.string().optional(),
  top: z.number().optional(),
  skip: z.number().optional(),
  expand: z.string().optional()
});

const GetEntitySchema = z.object({
  entitySetName: z.string(),
  entityKey: z.string(),
  serviceName: z.string().optional(),
  select: z.string().optional(),
  expand: z.string().optional()
});

const CreateEntitySchema = z.object({
  entitySetName: z.string(),
  entityData: z.record(z.any()),
  serviceName: z.string().optional()
});

export class ToolHandler {
  private odataClient: ODataClient;

  constructor() {
    this.odataClient = new ODataClient();
  }

  getAvailableTools(): Tool[] {
    return [
      {
        name: 'query_entityset',
        description: 'Query data from a SAP oData entity set with optional filters and parameters',
        inputSchema: {
          type: 'object',
          properties: {
            entitySetName: {
              type: 'string',
              description: 'Name of the entity set to query'
            },
            serviceName: {
              type: 'string',
              description: 'Name of the oData service (optional, uses default if not provided)'
            },
            filter: {
              type: 'string',
              description: 'OData $filter query parameter'
            },
            select: {
              type: 'string',
              description: 'OData $select query parameter'
            },
            top: {
              type: 'number',
              description: 'OData $top query parameter (limit results)'
            },
            skip: {
              type: 'number',
              description: 'OData $skip query parameter (pagination offset)'
            },
            expand: {
              type: 'string',
              description: 'OData $expand query parameter (related entities)'
            }
          },
          required: ['entitySetName']
        }
      },
      {
        name: 'get_entity',
        description: 'Get a specific entity by key from a SAP oData entity set',
        inputSchema: {
          type: 'object',
          properties: {
            entitySetName: {
              type: 'string',
              description: 'Name of the entity set'
            },
            entityKey: {
              type: 'string',
              description: 'Key of the specific entity (e.g., "guid\'123\'" or "CustomerID=\'CUST001\'")'
            },
            serviceName: {
              type: 'string',
              description: 'Name of the oData service (optional)'
            },
            select: {
              type: 'string',
              description: 'OData $select query parameter'
            },
            expand: {
              type: 'string',
              description: 'OData $expand query parameter'
            }
          },
          required: ['entitySetName', 'entityKey']
        }
      },
      {
        name: 'create_entity',
        description: 'Create a new entity in a SAP oData entity set',
        inputSchema: {
          type: 'object',
          properties: {
            entitySetName: {
              type: 'string',
              description: 'Name of the entity set'
            },
            entityData: {
              type: 'object',
              description: 'Data for the new entity'
            },
            serviceName: {
              type: 'string',
              description: 'Name of the oData service (optional)'
            }
          },
          required: ['entitySetName', 'entityData']
        }
      },
      {
        name: 'get_service_metadata',
        description: 'Get metadata information about the SAP oData service',
        inputSchema: {
          type: 'object',
          properties: {
            serviceName: {
              type: 'string',
              description: 'Name of the oData service (optional)'
            }
          },
          required: []
        }
      }
    ];
  }

  async callTool(request: CallToolRequest): Promise<CallToolResult> {
    try {
      switch (request.params.name) {
        case 'query_entityset':
          return await this.handleQueryEntitySet(request);
        case 'get_entity':
          return await this.handleGetEntity(request);
        case 'create_entity':
          return await this.handleCreateEntity(request);
        case 'get_service_metadata':
          return await this.handleGetServiceMetadata(request);
        default:
          throw new Error(`Unknown tool: ${request.params.name}`);
      }
    } catch (error) {
      logger.error(`Tool execution failed for ${request.params.name}:`, error);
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
  }

  private async handleQueryEntitySet(request: CallToolRequest): Promise<CallToolResult> {
    const params = QueryEntitySetSchema.parse(request.params.arguments);
    
    const options = {
      ...(params.filter && { $filter: params.filter }),
      ...(params.select && { $select: params.select }),
      ...(params.top && { $top: params.top }),
      ...(params.skip && { $skip: params.skip }),
      ...(params.expand && { $expand: params.expand })
    };

    const data = await this.odataClient.getEntitySet(
      params.entitySetName,
      params.serviceName,
      options
    );

    return {
      content: [
        {
          type: 'text',
          text: JSON.stringify(data, null, 2)
        }
      ]
    };
  }

  private async handleGetEntity(request: CallToolRequest): Promise<CallToolResult> {
    const params = GetEntitySchema.parse(request.params.arguments);
    
    const options = {
      ...(params.select && { $select: params.select }),
      ...(params.expand && { $expand: params.expand })
    };

    const data = await this.odataClient.getEntity(
      params.entitySetName,
      params.entityKey,
      params.serviceName,
      options
    );

    return {
      content: [
        {
          type: 'text',
          text: JSON.stringify(data, null, 2)
        }
      ]
    };
  }

  private async handleCreateEntity(request: CallToolRequest): Promise<CallToolResult> {
    const params = CreateEntitySchema.parse(request.params.arguments);

    const data = await this.odataClient.createEntity(
      params.entitySetName,
      params.entityData,
      params.serviceName
    );

    return {
      content: [
        {
          type: 'text',
          text: JSON.stringify(data, null, 2)
        }
      ]
    };
  }

  private async handleGetServiceMetadata(request: CallToolRequest): Promise<CallToolResult> {
    const serviceName = request.params.arguments?.serviceName;
    const metadata = await this.odataClient.getMetadata(serviceName);

    return {
      content: [
        {
          type: 'text',
          text: JSON.stringify(metadata, null, 2)
        }
      ]
    };
  }
}
