import axios, { AxiosInstance } from 'axios';
import https from 'https';
import { sapConfig } from '../utils/config.js';
import { logger } from '../utils/logger.js';

export class SAPAuthService {
  private axiosInstance: AxiosInstance;

  constructor() {
    // Create HTTPS agent for development (synchronously)
    const httpsAgent = process.env.NODE_ENV === 'development' ? 
      new https.Agent({ rejectUnauthorized: false }) : undefined;

    this.axiosInstance = axios.create({
      baseURL: sapConfig.baseUrl,
      timeout: 30000,
      headers: {
        'Content-Type': 'application/json',
        'Accept': 'application/json',
        'X-Requested-With': 'XMLHttpRequest'
      },
      httpsAgent
    });

    this.setupAuth();
    this.setupInterceptors();
  }

  private setupAuth(): void {
    const auth = Buffer.from(`${sapConfig.username}:${sapConfig.password}`).toString('base64');
    this.axiosInstance.defaults.headers.common['Authorization'] = `Basic ${auth}`;
  }

  private setupInterceptors(): void {
    this.axiosInstance.interceptors.request.use(
      (config: any) => {
        config.params = {
          ...config.params,
          'sap-client': sapConfig.client,
          'sap-language': sapConfig.language
        };
        logger.debug(`Making request to: ${config.url}`);
        return config;
      },
      (error: any) => {
        logger.error('Request error:', error);
        return Promise.reject(error);
      }
    );

    this.axiosInstance.interceptors.response.use(
      (response: any) => {
        logger.debug(`Response received: ${response.status}`);
        return response;
      },
      (error: any) => {
        logger.error('Response error:', error.response?.data || error.message);
        return Promise.reject(error);
      }
    );
  }

  getAxiosInstance(): AxiosInstance {
    return this.axiosInstance;
  }

  async testConnection(): Promise<boolean> {
    try {
      const response = await this.axiosInstance.get('/sap/bc/ping');
      return response.status === 200;
    } catch (error) {
      logger.error('Connection test failed:', error);
      return false;
    }
  }
}