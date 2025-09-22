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

  async getServiceDocument(serviceName: string = sapConfig.defaultService): Promise<any> {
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

  async getMetadata(serviceName: string = sapConfig.defaultService): Promise<ServiceMetadata> {
    try {
      const url = `${sapConfig.servicePath}${serviceName}/$metadata`;
      const response = await this.authService.getAxiosInstance().get(url, {
        headers: { 'Accept': 'application/xml' }
      });

      const parser = new xml2js.Parser();
      const result = await parser.parseStringPromise(response.data);
      
      // Parse metadata to extract entity sets and types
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
    serviceName: string = sapConfig.defaultService,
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
      logger.error(`Failed to get entity set ${entitySetName}:`, error);
      throw error;
    }
  }

  async getEntity(
    entitySetName: string,
    entityKey: string,
    serviceName: string = sapConfig.defaultService,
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
      logger.error(`Failed to get entity ${entityKey} from ${entitySetName}:`, error);
      throw error;
    }
  }

  async createEntity(
    entitySetName: string,
    entityData: ODataEntity,
    serviceName: string = sapConfig.defaultService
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
      logger.error(`Failed to create entity in ${entitySetName}:`, error);
      throw error;
    }
  }

  private parseEntitySets(metadata: any): any[] {
    // Implement metadata parsing logic based on your SAP system structure
    // This is a simplified version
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
