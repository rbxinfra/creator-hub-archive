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
  InstanceComposition: 'instanceComposition',
  TriangleComposition: 'triangleComposition',
  AnimationMemory: 'animationMemory',
  AudioMemory: 'audioMemory',
} as const;

export type ClientSceneQuery = (typeof ClientSceneQuery)[keyof typeof ClientSceneQuery];

export const ServerSceneQuery = {
  ScriptMemory: 'scriptMemory',
  InstanceComposition: 'instanceComposition',
  UnparentedInstances: 'unparentedInstances',
} as const;

export type ServerSceneQuery = (typeof ServerSceneQuery)[keyof typeof ServerSceneQuery];

export type NumericRangeValue = {
  min?: number;
  max?: number;
};

/**
 * The place target an entry had when it was opened for editing. The form shows and edits one place
 * version, and an entry can hold several, so this keeps the list for a save that leaves the place
 * and its first version alone.
 */
export type SavedPlaceTarget = {
  placeId: string;
  versions: number[];
};

/**
 * The duration limits an entry had when it was opened for editing, in the seconds it stores. The
 * form shows minutes to one decimal place, so this keeps the exact bounds for a save that leaves
 * the displayed value alone.
 */
export type SavedDurationSeconds = {
  sessionDuration: NumericRangeValue;
  serverUptime: NumericRangeValue;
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
  savedPlace: SavedPlaceTarget;
  savedDurationSeconds: SavedDurationSeconds;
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
  savedPlace: { placeId: '', versions: [] },
  savedDurationSeconds: { sessionDuration: EMPTY_NUMERIC_RANGE, serverUptime: EMPTY_NUMERIC_RANGE },
});
