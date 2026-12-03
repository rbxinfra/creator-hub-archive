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

/** `Full` is the whole capture file. `FrameTimes` is a MicroProfiler capture's small per-frame JSON. */
export const CaptureFileVariant = {
  Full: 'Full',
  FrameTimes: 'FrameTimes',
} as const;

export type CaptureFileVariant = (typeof CaptureFileVariant)[keyof typeof CaptureFileVariant];

export const CaptureSceneQuery = {
  ScriptMemory: 'ScriptMemory',
  InstanceComposition: 'InstanceComposition',
  UnparentedInstances: 'UnparentedInstances',
  AnimationMemory: 'AnimationMemory',
  AudioMemory: 'AudioMemory',
  TriangleComposition: 'TriangleComposition',
} as const;

export type CaptureSceneQuery = (typeof CaptureSceneQuery)[keyof typeof CaptureSceneQuery];

export const CaptureServerType = {
  Public: 'Public',
  Private: 'Private',
  Reserved: 'Reserved',
  TeamCreate: 'TeamCreate',
  TeamTest: 'TeamTest',
} as const;

export type CaptureServerType = (typeof CaptureServerType)[keyof typeof CaptureServerType];

export type RangeFilter = {
  min?: number;
  max?: number;
};

export type PercentageRangeFilter = {
  min?: number;
  max?: number;
};

export type ClientMetadata = {
  clientVersion?: string;
  memoryCapacityMb?: number;
  memoryUsagePercentage?: number;
  sessionDurationSeconds?: number;
  platform?: string;
  operatingSystem?: string;
  aggFps?: number;
};

export type ServerMetadata = {
  serverType?: CaptureServerType;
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
  serverTypes?: CaptureServerType[];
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

type CaptureObjectBase = {
  captureId: string;
  resourceType: CaptureResourceType;
  resourceId: string;
  dataSource: CaptureDataSource;
  captureTrigger: CaptureTrigger;
  captureRequestKey?: string;
  placeId: number;
  placeVersion: number;
  /** Always set on server captures. A client capture has one only when the engine reported it. */
  engineVersion?: string;
  collectedAt: Date;
  microProfiler?: {
    frameCount?: number;
    durationMs?: number;
  };
  sceneAnalysis?: {
    queries: CaptureSceneQuery[];
  };
  clientMetadata?: ClientMetadata;
  serverMetadata?: ServerMetadata;
};

/** A client capture always names the client session it came from. */
export type ClientCaptureObject = CaptureObjectBase & {
  surface: typeof CaptureSurface.Client;
  sessionId: string;
  jobId?: string;
};

/** A server capture always names the game server it came from. */
export type ServerCaptureObject = CaptureObjectBase & {
  surface: typeof CaptureSurface.Server;
  jobId: string;
  sessionId?: string;
};

/**
 * A capture the page can open. The API leaves both ids optional, so a capture without the id its
 * surface needs is dropped when it is read (see `fromApiCaptureObject`) instead of reaching here.
 */
export type CaptureObject = ClientCaptureObject | ServerCaptureObject;
