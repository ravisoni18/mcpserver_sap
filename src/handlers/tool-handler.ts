// Updated src/handlers/tool-handler.ts - Generic version
import { Tool, CallToolRequest, CallToolResult } from '@modelcontextprotocol/sdk/types.js';
import { z } from 'zod';
import { ODataClient } from '../services/odata-client.js';
import { logger } from '../utils/logger.js';

// Updated schemas - serviceName is now required
const ListServicesSchema = z.object({});

const QueryEntitySetSchema = z.object({
  entitySetName: z.string(),
  serviceName: z.string(), // Required
  filter: z.string().optional(),
  select: z.string().optional(),
  top: z.number().optional(),
  skip: z.number().optional(),
  expand: z.string().optional()
});

const GetEntitySchema = z.object({
  entitySetName: z.string(),
  entityKey: z.string(),
  serviceName: z.string(), // Required
  select: z.string().optional(),
  expand: z.string().optional()
});

const CreateEntitySchema = z.object({
  entitySetName: z.string(),
  entityData: z.record(z.any()),
  serviceName: z.string() // Required
});

const GetServiceMetadataSchema = z.object({
  serviceName: z.string() // Required
});

const GetServiceEntitySetsSchema = z.object({
  serviceName: z.string() // Required
});

export class ToolHandler {
  private odataClient: ODataClient;

  constructor() {
    this.odataClient = new ODataClient();
  }

  getAvailableTools(): Tool[] {
    return [
      {
        name: 'list_services',
        description: 'List all available SAP oData services',
        inputSchema: {
          type: 'object',
          properties: {},
          required: []
        }
      },
      {
        name: 'get_service_metadata',
        description: 'Get metadata information for a specific SAP oData service',
        inputSchema: {
          type: 'object',
          properties: {
            serviceName: {
              type: 'string',
              description: 'Name of the oData service (e.g., "ZCMM_FRVISIT_REPORT_CDS")'
            }
          },
          required: ['serviceName']
        }
      },
      {
        name: 'get_service_entitysets',
        description: 'Get all entity sets available in a specific SAP oData service',
        inputSchema: {
          type: 'object',
          properties: {
            serviceName: {
              type: 'string',
              description: 'Name of the oData service'
            }
          },
          required: ['serviceName']
        }
      },
      {
        name: 'query_entityset',
        description: 'Query data from a SAP oData entity set with optional filters and parameters',
        inputSchema: {
          type: 'object',
          properties: {
            serviceName: {
              type: 'string',
              description: 'Name of the oData service (e.g., "ZCMM_FRVISIT_REPORT_CDS")'
            },
            entitySetName: {
              type: 'string',
              description: 'Name of the entity set to query (e.g., "ServiceOrders")'
            },
            filter: {
              type: 'string',
              description: 'OData $filter query parameter (e.g., "Status eq \'Open\'")'
            },
            select: {
              type: 'string',
              description: 'OData $select query parameter (e.g., "OrderNumber,Status,CreatedDate")'
            },
            top: {
              type: 'number',
              description: 'OData $top query parameter (limit results, e.g., 10)'
            },
            skip: {
              type: 'number',
              description: 'OData $skip query parameter (pagination offset, e.g., 20)'
            },
            expand: {
              type: 'string',
              description: 'OData $expand query parameter (related entities)'
            }
          },
          required: ['serviceName', 'entitySetName']
        }
      },
      {
        name: 'get_entity',
        description: 'Get a specific entity by key from a SAP oData entity set',
        inputSchema: {
          type: 'object',
          properties: {
            serviceName: {
              type: 'string',
              description: 'Name of the oData service'
            },
            entitySetName: {
              type: 'string',
              description: 'Name of the entity set'
            },
            entityKey: {
              type: 'string',
              description: 'Key of the specific entity (e.g., "guid\'123\'" or "\'12345\'")'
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
          required: ['serviceName', 'entitySetName', 'entityKey']
        }
      },
      {
        name: 'create_entity',
        description: 'Create a new entity in a SAP oData entity set',
        inputSchema: {
          type: 'object',
          properties: {
            serviceName: {
              type: 'string',
              description: 'Name of the oData service'
            },
            entitySetName: {
              type: 'string',
              description: 'Name of the entity set'
            },
            entityData: {
              type: 'object',
              description: 'Data for the new entity (key-value pairs)'
            }
          },
          required: ['serviceName', 'entitySetName', 'entityData']
        }
      }
    ];
  }

  async callTool(request: CallToolRequest): Promise<CallToolResult> {
    try {
      switch (request.params.name) {
        case 'list_services':
          return await this.handleListServices(request);
        case 'get_service_metadata':
          return await this.handleGetServiceMetadata(request);
        case 'get_service_entitysets':
          return await this.handleGetServiceEntitySets(request);
        case 'query_entityset':
          return await this.handleQueryEntitySet(request);
        case 'get_entity':
          return await this.handleGetEntity(request);
        case 'create_entity':
          return await this.handleCreateEntity(request);
        default:
          throw new Error(`Unknown tool: ${request.params.name}`);
      }
    } catch (error) {
      logger.error(`Tool execution failed for ${request.params.name}: ${error instanceof Error ? error.message : 'Unknown error'}`);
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

  private async handleListServices(request: CallToolRequest): Promise<CallToolResult> {
    const data = await this.odataClient.listServices();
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
    const params = GetServiceMetadataSchema.parse(request.params.arguments);
    const metadata = await this.odataClient.getMetadata(params.serviceName);

    return {
      content: [
        {
          type: 'text',
          text: JSON.stringify(metadata, null, 2)
        }
      ]
    };
  }

  private async handleGetServiceEntitySets(request: CallToolRequest): Promise<CallToolResult> {
    const params = GetServiceEntitySetsSchema.parse(request.params.arguments);
    const entitySets = await this.odataClient.getServiceEntitySets(params.serviceName);

    return {
      content: [
        {
          type: 'text',
          text: JSON.stringify({ serviceName: params.serviceName, entitySets }, null, 2)
        }
      ]
    };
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
          text: JSON.stringify({
            serviceName: params.serviceName,
            entitySetName: params.entitySetName,
            count: data.length,
            data
          }, null, 2)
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
          text: JSON.stringify({
            serviceName: params.serviceName,
            entitySetName: params.entitySetName,
            entityKey: params.entityKey,
            data
          }, null, 2)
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
          text: JSON.stringify({
            serviceName: params.serviceName,
            entitySetName: params.entitySetName,
            created: true,
            data
          }, null, 2)
        }
      ]
    };
  }
}