export enum ClientSessionDumpType {
  Microprofiler = 'microprofilerDump',
  Memory = 'memoryDump',
}

/** The Scene Analysis queries the frontend knows how to parse and display. */
export enum ClientSessionSceneAnalysisQuery {
  AudioMemory = 'AudioMemory',
  AnimationMemory = 'AnimationMemory',
  ScriptMemory = 'ScriptMemory',
  InstanceComposition = 'InstanceComposition',
  UnparentedInstances = 'UnparentedInstances',
  TriangleComposition = 'TriangleComposition',
}

export enum ClientSessionSceneAnalysisUnit {
  Megabytes = 'megabytes',
  Instances = 'instances',
  Triangles = 'triangles',
}

/** A capture of `type` taken during the session, with the span it covers on the timeline. */
export type ClientSessionDumpRange = {
  readonly captureId: string;
  readonly type: ClientSessionDumpType;
  readonly startTime: Date;
  readonly endTime: Date;
  /** Present on Scene Analysis captures: the validated query held by this capture. */
  readonly sceneAnalysisQuery?: ClientSessionSceneAnalysisQuery;
};

/** One frame from a MicroProfiler capture's `FrameTimes` file, numbered from 1. */
export type ClientSessionMicroprofilerFrame = {
  readonly frameNumber: number;
  readonly cpuMilliseconds: number;
  readonly gpuMilliseconds: number | null;
};

/** One node from a Scene Analysis capture's flattened query tree. */
export type ClientSessionSceneAnalysisNode = {
  readonly id: string;
  readonly name: string;
  readonly value: number;
  readonly parentId?: string;
};

/** Parsed Scene Analysis tree for a single query, paired with its display unit. */
export type ClientSessionSceneAnalysisDump = {
  readonly query: ClientSessionSceneAnalysisQuery;
  readonly unit: ClientSessionSceneAnalysisUnit;
  readonly nodes: readonly ClientSessionSceneAnalysisNode[];
};

/** Result of loading the capture covering the selected second of the session. */
export type ClientSessionDumpResult<TData> = {
  readonly data: TData | undefined;
  readonly captureId: string | undefined;
  readonly captureStartTimeMs?: number;
  readonly sceneAnalysisQuery?: ClientSessionSceneAnalysisQuery;
  /** All captures of this type covering the selected second (used to pick among overlapping queries). */
  readonly matchingRanges?: readonly ClientSessionDumpRange[];
  /** Whether a capture of this type covers the selected second. */
  readonly isAvailable: boolean;
  readonly isPending: boolean;
  readonly isError: boolean;
};
