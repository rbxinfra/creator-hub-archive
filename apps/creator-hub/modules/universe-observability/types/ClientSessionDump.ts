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

/** Mirrors the query result the real dump endpoints will return. */
export type ClientSessionDumpResult<TData> = {
  readonly data: TData | undefined;
  /** Start of the second the dump describes. */
  readonly secondStartMs: number | undefined;
  readonly isPending: boolean;
  readonly isError: boolean;
};
