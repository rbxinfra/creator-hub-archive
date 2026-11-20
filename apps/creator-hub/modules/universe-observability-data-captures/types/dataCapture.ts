/** Read API capture shapes (analytics-data-capture CaptureQueryRequest / CaptureObject), camelCase JSON. */

export const CaptureResourceType = {
  Universe: 'Universe',
} as const;

export type CaptureResourceType = (typeof CaptureResourceType)[keyof typeof CaptureResourceType];

export const CaptureDataSource = {
  MicroProfiler: 'MicroProfiler',
  SceneAnalysis: 'SceneAnalysis',
} as const;

export type CaptureDataSource = (typeof CaptureDataSource)[keyof typeof CaptureDataSource];

export const CaptureTrigger = {
  Targeted: 'Targeted',
  PlayerSupportRequest: 'PlayerSupportRequest',
  ServerOutOfMemory: 'ServerOutOfMemory',
} as const;

export type CaptureTrigger = (typeof CaptureTrigger)[keyof typeof CaptureTrigger];

export const CaptureSurface = {
  Client: 'Client',
  Server: 'Server',
} as const;

export type CaptureSurface = (typeof CaptureSurface)[keyof typeof CaptureSurface];

export const CaptureSceneQuery = {
  ScriptMemory: 'ScriptMemory',
  InstanceComposition: 'InstanceComposition',
  UnparentedInstances: 'UnparentedInstances',
  AnimationMemory: 'AnimationMemory',
  AudioMemory: 'AudioMemory',
  TriangleComposition: 'TriangleComposition',
} as const;

export type CaptureSceneQuery = (typeof CaptureSceneQuery)[keyof typeof CaptureSceneQuery];

export type RangeFilter = {
  min?: number;
  max?: number;
};

export type PercentageRangeFilter = {
  min?: number;
  max?: number;
};

export type ClientMetadata = {
  memoryCapacityMb?: number;
  memoryUsagePercentage?: number;
  sessionDurationSeconds?: number;
  platform?: string;
  operatingSystem?: string;
  aggFps?: number;
};

export type ServerMetadata = {
  memoryUsagePercentage?: number;
  aggFps?: number;
  targetingHighMemorySignal?: boolean;
  uptimeSeconds?: number;
};

export type ClientMetadataFilter = {
  memoryCapacityMb?: RangeFilter;
  memoryUsagePercentage?: PercentageRangeFilter;
  sessionDurationSeconds?: RangeFilter;
  platforms?: string[];
  operatingSystems?: string[];
  aggFps?: RangeFilter;
};

export type ServerMetadataFilter = {
  memoryUsagePercentage?: PercentageRangeFilter;
  aggFps?: RangeFilter;
  targetingHighMemorySignal?: boolean;
  uptimeSeconds?: RangeFilter;
};

export type CaptureQueryRequest = {
  startTime?: Date;
  endTime?: Date;
  surfaces?: CaptureSurface[];
  placeIds?: number[];
  placeVersions?: number[];
  engineVersions?: string[];
  captureRequestKey?: string;
  clientMetadata?: ClientMetadataFilter;
  serverMetadata?: ServerMetadataFilter;
};

export type CaptureObject = {
  captureId: string;
  resourceType: CaptureResourceType;
  resourceId: string;
  dataSource: CaptureDataSource;
  captureTrigger: CaptureTrigger;
  captureRequestKey?: string;
  surface: CaptureSurface;
  placeId: number;
  placeVersion: number;
  jobId?: string;
  sessionId?: string;
  engineVersion: string;
  collectedAt: Date;
  microProfiler?: {
    frameCount: number;
    durationMs: number;
  };
  sceneAnalysis?: {
    queries: CaptureSceneQuery[];
  };
  clientMetadata?: ClientMetadata;
  serverMetadata?: ServerMetadata;
};
