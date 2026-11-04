export const DataCaptureSurface = {
  Client: 'client',
  Server: 'server',
} as const;

export type DataCaptureSurface = (typeof DataCaptureSurface)[keyof typeof DataCaptureSurface];

export const DataCaptureDataType = {
  MicroprofilerDump: 'microprofilerDump',
  SceneAnalysis: 'sceneAnalysis',
} as const;

export type DataCaptureDataType = (typeof DataCaptureDataType)[keyof typeof DataCaptureDataType];

export const ClientSceneQuery = {
  ScriptMemory: 'scriptMemory',
  TriangleComposition: 'triangleComposition',
  AnimationMemory: 'animationMemory',
  AudioMemory: 'audioMemory',
} as const;

export type ClientSceneQuery = (typeof ClientSceneQuery)[keyof typeof ClientSceneQuery];

export const ServerSceneQuery = {
  ScriptMemory: 'scriptMemory',
  UnparentedInstances: 'unparentedInstances',
} as const;

export type ServerSceneQuery = (typeof ServerSceneQuery)[keyof typeof ServerSceneQuery];

export type NumericRangeValue = {
  min?: number;
  max?: number;
};

export type DataCaptureRequestFormValues = {
  key: string;
  numberOfCaptures: string;
  surface: DataCaptureSurface | '';
  dataType: DataCaptureDataType | '';
  clientMicroprofilerFrameCount: string;
  serverMicroprofilerFrameCount: string;
  clientSceneQueries: ClientSceneQuery[];
  serverSceneQueries: ServerSceneQuery[];
  placeId: string;
  placeVersion: string;
  platform: string[];
  operatingSystem: string[];
  sessionDurationMinutes: NumericRangeValue;
  memoryCapacityMegabytes: NumericRangeValue;
  memoryUsagePercentage: NumericRangeValue;
  clientFrameRate: NumericRangeValue;
  serverFrameRate: NumericRangeValue;
  serverUptimeMinutes: NumericRangeValue;
  highMemorySignal: boolean;
};

export const EMPTY_NUMERIC_RANGE: NumericRangeValue = {};

export const defaultDataCaptureRequestFormValues = (): DataCaptureRequestFormValues => ({
  key: '',
  numberOfCaptures: '',
  surface: '',
  dataType: '',
  clientMicroprofilerFrameCount: '',
  serverMicroprofilerFrameCount: '',
  clientSceneQueries: [],
  serverSceneQueries: [],
  placeId: '',
  placeVersion: '',
  platform: [],
  operatingSystem: [],
  sessionDurationMinutes: EMPTY_NUMERIC_RANGE,
  memoryCapacityMegabytes: EMPTY_NUMERIC_RANGE,
  memoryUsagePercentage: EMPTY_NUMERIC_RANGE,
  clientFrameRate: EMPTY_NUMERIC_RANGE,
  serverFrameRate: EMPTY_NUMERIC_RANGE,
  serverUptimeMinutes: EMPTY_NUMERIC_RANGE,
  highMemorySignal: false,
});
