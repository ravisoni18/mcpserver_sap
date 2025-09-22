import { Resource } from '@modelcontextprotocol/sdk/types.js';
import { ODataClient } from '../services/odata-client.js';
import { logger } from '../utils/logger.js';

export class ResourceHandler {
  private odataClient: ODataClient;

  constructor() {
    this.odataClient = new ODataClient();
  }

  async listResources(): Promise<Resource[]> {
    try {
      const serviceDoc = await this.odataClient.getServiceDocument();
      const metadata = await this.odataClient.getMetadata();

      const resources: Resource[] = [];

      // Add service document as a resource
      resources.push({
        uri: 'sap://service-document',
        name: 'SAP Service Document',
        description: 'Main service document showing available entity sets',
        mimeType: 'application/json'
      });

      // Add metadata as a resource
      resources.push({
        uri: 'sap://metadata',
        name: 'Service Metadata',
        description: 'Complete metadata for the SAP oData service',
        mimeType: 'application/json'
      });

      // Add each entity set as a resource
      metadata.entitySets.forEach(entitySet => {
        resources.push({
          uri: `sap://entityset/${entitySet.name}`,
          name: `${entitySet.name} Entity Set`,
          description: `Data from SAP ${entitySet.name} entity set`,
          mimeType: 'application/json'
        });
      });

      return resources;
    } catch (error) {
      logger.error('Failed to list resources:', error);
      return [];
    }
  }

  async readResource(uri: string): Promise<string> {
    try {
      if (uri === 'sap://service-document') {
        const serviceDoc = await this.odataClient.getServiceDocument();
        return JSON.stringify(serviceDoc, null, 2);
      }

      if (uri === 'sap://metadata') {
        const metadata = await this.odataClient.getMetadata();
        return JSON.stringify(metadata, null, 2);
      }

      if (uri.startsWith('sap://entityset/')) {
        const entitySetName = uri.replace('sap://entityset/', '');
        const data = await this.odataClient.getEntitySet(entitySetName, undefined, { $top: 100 });
        return JSON.stringify(data, null, 2);
      }

      throw new Error(`Unknown resource URI: ${uri}`);
    } catch (error) {
      logger.error(`Failed to read resource ${uri}:`, error);
      throw error;
    }
  }
}
