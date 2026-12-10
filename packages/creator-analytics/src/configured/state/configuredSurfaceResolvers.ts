import { RAQIV2DateRangeType, type TRAQIV2Dimension } from '@rbx/creator-hub-analytics-config';
import {
  filterValuesSupportedByDimensionMeta,
  resolveSurfaceDateRangeState,
  type CoreDefaultDateRangeSelection,
  type CoreSurfaceDateRangeConfig,
} from '../../core/state/surfaceResolvers';
import type { AnalyticsDateRangeType } from '../../core/types/protocol';
import { PRESET_DATE_RANGE_DURATIONS_MS, getSafeDefaultRange } from '../../core/utils/dateRange';
import { resolveDimensionMetadata } from '../resolvers/resolveDimensionMetadata';

const DATE_RANGE_TYPE_TO_CONFIG_ENUM: Readonly<
  Record<AnalyticsDateRangeType, RAQIV2DateRangeType>
> = {
  [RAQIV2DateRangeType.Custom]: RAQIV2DateRangeType.Custom,
  [RAQIV2DateRangeType.Last1Hour]: RAQIV2DateRangeType.Last1Hour,
  [RAQIV2DateRangeType.Last1Day]: RAQIV2DateRangeType.Last1Day,
  [RAQIV2DateRangeType.Last3Days]: RAQIV2DateRangeType.Last3Days,
  [RAQIV2DateRangeType.Last7Days]: RAQIV2DateRangeType.Last7Days,
  [RAQIV2DateRangeType.Last28Days]: RAQIV2DateRangeType.Last28Days,
  [RAQIV2DateRangeType.Last56Days]: RAQIV2DateRangeType.Last56Days,
  [RAQIV2DateRangeType.Last90Days]: RAQIV2DateRangeType.Last90Days,
};

export const toConfigDateRangeType = (rangeType: AnalyticsDateRangeType): RAQIV2DateRangeType =>
  DATE_RANGE_TYPE_TO_CONFIG_ENUM[rangeType];

export const ConfiguredPresetDateRangeDurationsMs = PRESET_DATE_RANGE_DURATIONS_MS.map(
  ([range, duration]) => [toConfigDateRangeType(range), duration] as const,
);

export const ConfiguredPresetDateRangeDurationMs: Partial<Record<RAQIV2DateRangeType, number>> =
  Object.fromEntries(ConfiguredPresetDateRangeDurationsMs);

export const getConfiguredSafeDefaultRange = (
  supportedRanges: readonly RAQIV2DateRangeType[] | undefined,
  preferredDefault?: RAQIV2DateRangeType,
): RAQIV2DateRangeType =>
  toConfigDateRangeType(getSafeDefaultRange(supportedRanges, preferredDefault));

export const resolveConfiguredSurfaceDateRangeState = (params: {
  readonly rawRangeType: RAQIV2DateRangeType | null | undefined;
  readonly rawMinTime?: number | null;
  readonly rawMaxTime?: number | null;
  readonly dateRangeConfig: CoreSurfaceDateRangeConfig | undefined;
  readonly defaultDateRangeSelection?: CoreDefaultDateRangeSelection;
  readonly maxEndDateOverride?: Date;
  readonly now?: Date;
  readonly bounds?: Parameters<typeof resolveSurfaceDateRangeState>[0]['bounds'];
}) => {
  const resolved = resolveSurfaceDateRangeState(params);
  return {
    ...resolved,
    rangeType: toConfigDateRangeType(resolved.rangeType),
  };
};

export const filterConfiguredValuesSupportedByDimension = (
  dimension: TRAQIV2Dimension,
  values: readonly string[],
): string[] => filterValuesSupportedByDimensionMeta(resolveDimensionMetadata(dimension), values);
