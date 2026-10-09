/** The client caps rendering at 60 frames per second. */
export const CLIENT_SESSION_MAX_FRAMES_PER_SECOND = 60;

/** One frame the client rendered, numbered from 1 within the second it belongs to. */
export type ClientSessionMicroprofilerFrame = {
  readonly frameNumber: number;
  readonly durationMilliseconds: number;
};

/**
 * One memory category the client reported. Sections with children report the sum of their
 * children, so a flat list can be laid out as a hierarchy.
 */
export type ClientSessionMemorySection = {
  readonly id: string;
  readonly name: string;
  readonly megabytes: number;
  readonly parentId?: string;
};

export enum ClientSessionDumpType {
  Microprofiler = 'microprofilerDump',
  Memory = 'memoryDump',
}

/** A stretch of the session that dumps of `type` were captured over. */
export type ClientSessionDumpRange = {
  readonly type: ClientSessionDumpType;
  readonly startTime: Date;
  readonly endTime: Date;
};

/** Mirrors the query result the real dump endpoints will return. */
export type ClientSessionDumpResult<TData> = {
  readonly data: TData | undefined;
  /** Start of the second the dump describes. */
  readonly secondStartMs: number | undefined;
  /** Whether a dump was captured during the second, since most seconds fall outside every range. */
  readonly isAvailable: boolean;
  /**
   * Whether `data` still describes an earlier second of the same capture while the selected second
   * loads. The previous dump stays on screen rather than flashing the loading state, but it no
   * longer matches the timeline, so a chart should say so.
   */
  readonly isStale: boolean;
  readonly isPending: boolean;
  readonly isError: boolean;
};
