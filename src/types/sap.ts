export interface SAPConfig {
  baseUrl: string;
  client: string;
  username: string;
  password: string;
  language: string;
  servicePath: string;
  defaultService: string;
}

export interface ODataEntity {
  [key: string]: any;
}

export interface ODataResponse {
  d: {
    results?: ODataEntity[];
    [key: string]: any;
  };
}

export interface EntitySet {
  name: string;
  properties: EntityProperty[];
}

export interface EntityProperty {
  name: string;
  type: string;
  nullable: boolean;
  maxLength?: number;
}

export interface ServiceMetadata {
  entitySets: EntitySet[];
  entityTypes: any[];
}
