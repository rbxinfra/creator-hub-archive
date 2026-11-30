import type { ExpectedArrivalWindow } from '../core/types';
import type {
  WalletTransferArrivalDuration,
  WalletTransferArrivalUnit,
  WalletTransferCopy,
} from './copy';

const SecondsPerHour = 60 * 60;
const SecondsPerDay = 24 * SecondsPerHour;

/** proto3 JSON form of `google.protobuf.Duration`: seconds with up to nine fractional digits. */
const DurationPattern = /^(\d+)(?:\.(\d{1,9}))?s$/;

export type ExpectedArrivalEstimate =
  | { kind: 'sameDay' }
  | { kind: 'within'; duration: WalletTransferArrivalDuration }
  | { kind: 'range'; duration: WalletTransferArrivalDuration };

/** Parses a non-negative proto3 JSON duration such as `"86400s"` or `"1.5s"` to seconds. */
export const parseDurationSeconds = (value: string | undefined): number | null => {
  const match = value === undefined ? null : DurationPattern.exec(value);
  if (!match) {
    return null;
  }
  const seconds = Number(match[1]) + Number(`0.${match[2] ?? '0'}`);
  return Number.isFinite(seconds) ? seconds : null;
};

const pickUnit = (maxSeconds: number): WalletTransferArrivalUnit =>
  maxSeconds < SecondsPerDay ? 'hour' : 'day';

const SecondsPerUnit: Record<WalletTransferArrivalUnit, number> = {
  hour: SecondsPerHour,
  day: SecondsPerDay,
};

/**
 * Turns a beneficiary's expected arrival window into whole business hours below a day and whole
 * business days otherwise. The window counts business time only, so the host labels the units as
 * business hours and days rather than calendar ones, and weeks are never used. The minimum
 * rounds down and the maximum rounds up, so the shown range never promises more than the window.
 * Returns `null` when the window is missing, unreadable, or inverted.
 */
export const getExpectedArrivalEstimate = (
  window: ExpectedArrivalWindow | undefined,
): ExpectedArrivalEstimate | null => {
  const minSeconds = parseDurationSeconds(window?.minDuration);
  const maxSeconds = parseDurationSeconds(window?.maxDuration);
  if (minSeconds === null || maxSeconds === null || minSeconds > maxSeconds) {
    return null;
  }
  if (maxSeconds === 0) {
    return { kind: 'sameDay' };
  }
  const unit = pickUnit(maxSeconds);
  const minimum = Math.floor(minSeconds / SecondsPerUnit[unit]);
  const maximum = Math.max(1, Math.ceil(maxSeconds / SecondsPerUnit[unit]));
  if (minimum === 0) {
    return { kind: 'within', duration: { minimum: maximum, maximum, unit } };
  }
  return { kind: 'range', duration: { minimum, maximum, unit } };
};

/**
 * The review step's estimated arrival value, falling back to the host's generic estimate. A host
 * formatter that throws (e.g. `Intl` features a browser lacks) also falls back rather than
 * breaking the review step.
 */
export const formatExpectedArrival = (
  window: ExpectedArrivalWindow | undefined,
  copy: Pick<
    WalletTransferCopy,
    | 'estimatedArrivalValue'
    | 'estimatedArrivalSameDay'
    | 'estimatedArrivalWithin'
    | 'formatArrivalDuration'
  >,
): string => {
  const estimate = getExpectedArrivalEstimate(window);
  if (estimate === null) {
    return copy.estimatedArrivalValue;
  }
  if (estimate.kind === 'sameDay') {
    return copy.estimatedArrivalSameDay;
  }
  try {
    const formattedDuration = copy.formatArrivalDuration(estimate.duration);
    return estimate.kind === 'within'
      ? copy.estimatedArrivalWithin(formattedDuration)
      : formattedDuration;
  } catch {
    return copy.estimatedArrivalValue;
  }
};
