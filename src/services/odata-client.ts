// Updated src/services/odata-client.ts - Generic version
import { SAPAuthService } from './sap-auth.js';
import { ODataResponse, ODataEntity, ServiceMetadata } from '../types/sap.js';
import { sapConfig } from '../utils/config.js';
import { logger } from '../utils/logger.js';
import xml2js from 'xml2js';

export class ODataClient {
  private authService: SAPAuthService;

  constructor() {
    this.authService = new SAPAuthService();
  }

  // List all available services (no default service needed)
  async listServices(): Promise<any> {
    try {
      const response = await this.authService.getAxiosInstance().get(sapConfig.servicePath, {
        params: { '$format': 'json' }
      });
      return response.data;
    } catch (error) {
      logger.error('Failed to list services:', error);
      throw error;
    }
  }

  async getServiceDocument(serviceName: string): Promise<any> {
    try {
      const url = `${sapConfig.servicePath}${serviceName}/`;
      const response = await this.authService.getAxiosInstance().get(url, {
        params: { '$format': 'json' }
      });
      return response.data;
    } catch (error) {
      logger.error(`Failed to get service document for ${serviceName}:`, error);
      throw error;
    }
  }

  async getMetadata(serviceName: string): Promise<ServiceMetadata> {
    try {
      const url = `${sapConfig.servicePath}${serviceName}/$metadata`;
      const response = await this.authService.getAxiosInstance().get(url, {
        headers: { 'Accept': 'application/xml' }
      });

      const parser = new xml2js.Parser();
      const result = await parser.parseStringPromise(response.data);
      
      const entitySets = this.parseEntitySets(result);
      const entityTypes = this.parseEntityTypes(result);

      return { entitySets, entityTypes };
    } catch (error) {
      logger.error(`Failed to get metadata for ${serviceName}:`, error);
      throw error;
    }
  }

  async getEntitySet(
    entitySetName: string, 
    serviceName: string, // Required parameter
    options: {
      $top?: number;
      $skip?: number;
      $filter?: string;
      $select?: string;
      $expand?: string;
    } = {}
  ): Promise<ODataEntity[]> {
    try {
      const url = `${sapConfig.servicePath}${serviceName}/${entitySetName}`;
      const params = {
        '$format': 'json',
        ...options
      };

      const response = await this.authService.getAxiosInstance().get(url, { params });
      const data = response.data as ODataResponse;
      
      return data.d.results || [data.d];
    } catch (error) {
      logger.error(`Failed to get entity set ${entitySetName} from service ${serviceName}:`, error);
      throw error;
    }
  }

  async getEntity(
    entitySetName: string,
    entityKey: string,
    serviceName: string, // Required parameter
    options: {
      $select?: string;
      $expand?: string;
    } = {}
  ): Promise<ODataEntity> {
    try {
      const url = `${sapConfig.servicePath}${serviceName}/${entitySetName}(${entityKey})`;
      const params = {
        '$format': 'json',
        ...options
      };

      const response = await this.authService.getAxiosInstance().get(url, { params });
      const data = response.data as ODataResponse;
      
      return data.d;
    } catch (error) {
      logger.error(`Failed to get entity ${entityKey} from ${entitySetName} in service ${serviceName}:`, error);
      throw error;
    }
  }

  async createEntity(
    entitySetName: string,
    entityData: ODataEntity,
    serviceName: string // Required parameter
  ): Promise<ODataEntity> {
    try {
      const url = `${sapConfig.servicePath}${serviceName}/${entitySetName}`;
      
      const response = await this.authService.getAxiosInstance().post(url, entityData, {
        params: { '$format': 'json' },
        headers: {
          'Content-Type': 'application/json',
          'X-HTTP-Method': 'POST'
        }
      });

      const data = response.data as ODataResponse;
      return data.d;
    } catch (error) {
      logger.error(`Failed to create entity in ${entitySetName} for service ${serviceName}:`, error);
      throw error;
    }
  }

  // Get entity sets for a specific service
  async getServiceEntitySets(serviceName: string): Promise<string[]> {
    try {
      const serviceDoc = await this.getServiceDocument(serviceName);
      const entitySets: string[] = [];
      
      if (serviceDoc.d && serviceDoc.d.EntitySets) {
        entitySets.push(...serviceDoc.d.EntitySets);
      }
      
      return entitySets;
    } catch (error) {
      logger.error(`Failed to get entity sets for service ${serviceName}:`, error);
      return [];
    }
  }

  private parseEntitySets(metadata: any): any[] {
    try {
      const entityContainer = metadata['edmx:Edmx']['edmx:DataServices'][0]['Schema'][0]['EntityContainer'][0];
      return entityContainer['EntitySet'] || [];
    } catch (error) {
      logger.warn('Failed to parse entity sets from metadata');
      return [];
    }
  }

  private parseEntityTypes(metadata: any): any[] {
    try {
      const schema = metadata['edmx:Edmx']['edmx:DataServices'][0]['Schema'][0];
      return schema['EntityType'] || [];
    } catch (error) {
      logger.warn('Failed to parse entity types from metadata');
      return [];
    }
  }
}