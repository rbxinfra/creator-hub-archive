import type { TTailwindIconClass } from '@rbx/foundation-tailwind/classes';
import type { ClientSession } from './ClientSession';
import type { SessionFilterFormValues } from './Filters';

/** Kinds of debug data a client session can have, in the order the browser lists them. */
export enum DataAvailability {
  SessionLog = 'SessionLog',
  PlayerSupportRequest = 'PlayerSupportRequest',
  MicroProfiler = 'MicroProfiler',
  SceneAnalysis = 'SceneAnalysis',
}

export const DATA_AVAILABILITY_OPTIONS: readonly DataAvailability[] = [
  DataAvailability.SessionLog,
  DataAvailability.MicroProfiler,
  DataAvailability.SceneAnalysis,
  DataAvailability.PlayerSupportRequest,
];

export type DataAvailabilityFilterKey = keyof Pick<
  SessionFilterFormValues,
  'hasSessionLog' | 'hasPlayerSupportRequest' | 'hasMicroProfiler' | 'hasSceneAnalysis'
>;

export const DATA_AVAILABILITY_FILTER_KEYS: Record<DataAvailability, DataAvailabilityFilterKey> = {
  [DataAvailability.SessionLog]: 'hasSessionLog',
  [DataAvailability.PlayerSupportRequest]: 'hasPlayerSupportRequest',
  [DataAvailability.MicroProfiler]: 'hasMicroProfiler',
  [DataAvailability.SceneAnalysis]: 'hasSceneAnalysis',
};

export const DATA_AVAILABILITY_ICONS: Record<DataAvailability, TTailwindIconClass> = {
  [DataAvailability.SessionLog]: 'icon-regular-file-box',
  [DataAvailability.PlayerSupportRequest]: 'icon-filled-two-people-speech-bubble',
  [DataAvailability.MicroProfiler]: 'icon-regular-folder',
  [DataAvailability.SceneAnalysis]: 'icon-regular-memory-card',
};

type DataAvailabilityOptionLabelSource<TLabel extends string> = {
  readonly logs: TLabel;
  readonly playerSupportRequests: TLabel;
  readonly microProfiler: TLabel;
  readonly sceneAnalysisSnapshot: TLabel;
};

export const getDataAvailabilityOptionLabels = <TLabel extends string>(
  labels: DataAvailabilityOptionLabelSource<TLabel>,
): Record<DataAvailability, TLabel> => ({
  [DataAvailability.SessionLog]: labels.logs,
  [DataAvailability.PlayerSupportRequest]: labels.playerSupportRequests,
  [DataAvailability.MicroProfiler]: labels.microProfiler,
  [DataAvailability.SceneAnalysis]: labels.sceneAnalysisSnapshot,
});

type DataAvailabilityFilterFlags = Partial<Record<DataAvailabilityFilterKey, boolean | undefined>>;

export const getSelectedDataAvailability = (
  filters: DataAvailabilityFilterFlags,
): DataAvailability[] =>
  DATA_AVAILABILITY_OPTIONS.filter(
    (option) => filters[DATA_AVAILABILITY_FILTER_KEYS[option]] === true,
  );

/**
 * Every flag is written, unselected ones as `false`: `hasSessionLog` is on by default, so leaving
 * it out would reapply the filter.
 */
export const dataAvailabilityToFilterFlags = (
  selected: readonly DataAvailability[],
): Record<DataAvailabilityFilterKey, boolean> => ({
  hasSessionLog: selected.includes(DataAvailability.SessionLog),
  hasPlayerSupportRequest: selected.includes(DataAvailability.PlayerSupportRequest),
  hasMicroProfiler: selected.includes(DataAvailability.MicroProfiler),
  hasSceneAnalysis: selected.includes(DataAvailability.SceneAnalysis),
});

const SESSION_DATA_AVAILABILITY: Record<DataAvailability, (session: ClientSession) => boolean> = {
  [DataAvailability.SessionLog]: (session) => session.hasSessionLog,
  [DataAvailability.PlayerSupportRequest]: (session) => session.playerSupportRequestIds.length > 0,
  [DataAvailability.MicroProfiler]: (session) => session.hasMicroProfiler,
  [DataAvailability.SceneAnalysis]: (session) => session.hasSceneAnalysis,
};

export const getSessionDataAvailability = (session: ClientSession): DataAvailability[] =>
  DATA_AVAILABILITY_OPTIONS.filter((option) => SESSION_DATA_AVAILABILITY[option](session));
