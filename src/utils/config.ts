import dotenv from 'dotenv';
import { SAPConfig } from '../types/sap.js';

dotenv.config();

export const sapConfig: SAPConfig = {
  baseUrl: process.env.SAP_BASE_URL || '',
  client: process.env.SAP_CLIENT || '100',
  username: process.env.SAP_USERNAME || '',
  password: process.env.SAP_PASSWORD || '',
  language: process.env.SAP_LANGUAGE || 'EN',
  servicePath: process.env.ODATA_SERVICE_PATH || '/sap/opu/odata/sap/',
  defaultService: process.env.DEFAULT_SERVICE || 'ZYour_Service_SRV'
};

export const serverConfig = {
  name: process.env.SERVER_NAME || 'sap-odata-mcp',
  version: process.env.SERVER_VERSION || '1.0.0',
  logLevel: process.env.LOG_LEVEL || 'info'
};

export function validateConfig(): void {
  const required = ['baseUrl', 'username', 'password'];
  const missing = required.filter(key => !sapConfig[key as keyof SAPConfig]);
  
  if (missing.length > 0) {
    throw new Error(`Missing required configuration: ${missing.join(', ')}`);
  }
}
