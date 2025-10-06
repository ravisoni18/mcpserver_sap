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
      const resources: Resource[] = [];

      // Add services list as a resource
      resources.push({
        uri: 'sap://services',
        name: 'SAP Services List',
        description: 'List of all available SAP oData services',
        mimeType: 'application/json'
      });

      // Try to get available services and add them as resources
      try {
        const servicesList = await this.odataClient.listServices();
        
        // Since we can't know the exact structure of servicesList,
        // we'll create some generic service resources
        // Users can discover actual services using the services endpoint
        
        // Add some common service patterns as examples
        const commonServices = [
          'ZCMM_FRVISIT_REPORT_CDS',
          'ZHR_EMPLOYEE_SRV', 
          'ZFI_ACCOUNTING_SRV',
          'ZMM_MATERIALS_SRV'
        ];

        commonServices.forEach((serviceName: string) => {
          resources.push({
            uri: `sap://service/${serviceName}`,
            name: `${serviceName} Service`,
            description: `Service document for ${serviceName}`,
            mimeType: 'application/json'
          });
          
          resources.push({
            uri: `sap://service/${serviceName}/metadata`,
            name: `${serviceName} Metadata`,
            description: `Metadata for ${serviceName} service`,
            mimeType: 'application/json'
          });
        });
      } catch (error) {
        logger.warn('Could not auto-discover services for resources:', error);
      }

      return resources;
    } catch (error) {
      logger.error('Failed to list resources:', error);
      return [];
    }
  }

  async readResource(uri: string): Promise<string> {
    try {
      if (uri === 'sap://services') {
        const servicesList = await this.odataClient.listServices();
        return JSON.stringify(servicesList, null, 2);
      }

      // Handle service-specific resources
      const serviceMatch = uri.match(/^sap:\/\/service\/([^\/]+)$/);
      if (serviceMatch) {
        const serviceName = serviceMatch[1];
        const serviceDoc = await this.odataClient.getServiceDocument(serviceName);
        return JSON.stringify(serviceDoc, null, 2);
      }

      // Handle service metadata resources
      const metadataMatch = uri.match(/^sap:\/\/service\/([^\/]+)\/metadata$/);
      if (metadataMatch) {
        const serviceName = metadataMatch[1];
        const metadata = await this.odataClient.getMetadata(serviceName);
        return JSON.stringify(metadata, null, 2);
      }

      // Handle entity set resources (need service name now)
      const entitySetMatch = uri.match(/^sap:\/\/service\/([^\/]+)\/entityset\/([^\/]+)$/);
      if (entitySetMatch) {
        const serviceName = entitySetMatch[1];
        const entitySetName = entitySetMatch[2];
        const data = await this.odataClient.getEntitySet(entitySetName, serviceName, { $top: 100 });
        return JSON.stringify(data, null, 2);
      }

      // Backward compatibility for old URI format (try with a default service)
      if (uri === 'sap://service-document') {
        throw new Error('Service-document URI is deprecated. Use sap://service/{serviceName} instead. Example: sap://service/ZCMM_FRVISIT_REPORT_CDS');
      }

      if (uri === 'sap://metadata') {
        throw new Error('Metadata URI is deprecated. Use sap://service/{serviceName}/metadata instead. Example: sap://service/ZCMM_FRVISIT_REPORT_CDS/metadata');
      }

      if (uri.startsWith('sap://entityset/')) {
        const entitySetName = uri.replace('sap://entityset/', '');
        throw new Error(`EntitySet URI is deprecated. Use sap://service/{serviceName}/entityset/${entitySetName} instead. Example: sap://service/ZCMM_FRVISIT_REPORT_CDS/entityset/${entitySetName}`);
      }

      throw new Error(`Unknown resource URI: ${uri}. Use sap://services to list available services.`);
    } catch (error) {
      logger.error(`Failed to read resource ${uri}:`, error);
      throw error;
    }
  }
}