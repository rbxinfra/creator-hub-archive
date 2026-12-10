import {
  ConfiguredPresetDateRangeDurationMs,
  ConfiguredPresetDateRangeDurationsMs,
  getConfiguredSafeDefaultRange,
} from '@rbx/creator-analytics/configured';
import { calculateDatesFromRangeType as calculateCoreDatesFromRangeType } from '@rbx/creator-analytics/core';
import type { RAQIV2DateRangeType } from '@rbx/creator-hub-analytics-config';

export const PRESET_DATE_RANGE_DURATIONS_MS = ConfiguredPresetDateRangeDurationsMs;

export const PRESET_DATE_RANGE_DURATION_MS: Partial<Record<RAQIV2DateRangeType, number>> =
  ConfiguredPresetDateRangeDurationMs;

type CalculateDatesFromRangeTypeParams = {
  rangeType: RAQIV2DateRangeType;
  customMinTime?: number;
  customMaxTime?: number;
  maxEndDate: Date;
  minStartDate: Date;
  maxRangeDays?: number;
};

export function calculateDatesFromRangeType(params: CalculateDatesFromRangeTypeParams): {
  startDate: Date;
  endDate: Date;
} {
  return calculateCoreDatesFromRangeType(params);
}

export function getSafeDefaultRange(
  supportedRanges: readonly RAQIV2DateRangeType[] | undefined,
  preferredDefault?: RAQIV2DateRangeType,
): RAQIV2DateRangeType {
  return getConfiguredSafeDefaultRange(supportedRanges, preferredDefault);
}
