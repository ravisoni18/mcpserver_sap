declare module '@modelcontextprotocol/sdk/types.js' {
  export interface Resource {
    uri: string;
    name: string;
    description?: string;
    mimeType?: string;
  }

  export interface Tool {
    name: string;
    description?: string;
    inputSchema: any;
  }

  export interface CallToolRequest {
    method: string;
    params: {
      name: string;
      arguments?: any;
    };
  }

  export interface ReadResourceRequest {
    method: string;
    params: {
      uri: string;
    };
  }

  export interface CallToolResult {
    content: Array<{
      type: string;
      text: string;
    }>;
    isError?: boolean;
  }

  export const CallToolRequestSchema: any;
  export const ListResourcesRequestSchema: any;
  export const ReadResourceRequestSchema: any;
  export const ListToolsRequestSchema: any;
}

declare module '@modelcontextprotocol/sdk/server/index.js' {
  export class Server {
    constructor(info: any, capabilities: any);
    setRequestHandler(schema: any, handler: any): void;
    connect(transport: any): Promise<void>;
    onerror: (error: any) => void;
  }
}

declare module '@modelcontextprotocol/sdk/server/stdio.js' {
  export class StdioServerTransport {}
}
