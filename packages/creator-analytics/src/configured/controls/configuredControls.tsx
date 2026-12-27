import React, { type FC, useCallback, useMemo } from 'react';
import {
  RAQIV2DateRangeType,
  RAQIV2Dimension,
  RAQIV2UIPseudoDimension,
  type RAQIV2MetricGranularity,
  type TRAQIV2Dimension,
} from '@rbx/creator-hub-analytics-config';
import {
  AnalyticsBreakdownControl,
  type CoreBreakdownDimensionItem,
} from '../../core/controls/AnalyticsBreakdownControl';
import {
  AnalyticsDateRangeControl,
  type AnalyticsDateRangeControlProps,
} from '../../core/controls/AnalyticsDateRangeControl';
import { AnalyticsGranularityControl } from '../../core/controls/AnalyticsGranularityControl';
import { DATE_RANGE_OFFSET_DAYS } from '../../core/controls/calendarDateUtils';
import { useControlTranslation } from '../../core/controls/useControlTranslation';
import type { TranslationDescriptor, PendingTranslationFormatter } from '../../core/types/metadata';
import type { CorePageGranularityOption } from '../../core/utils/granularity';
import {
  resolveDimensionMetadata,
  isConfiguredDurationBucketDimension,
} from '../resolvers/resolveDimensionMetadata';
import { toConfigDateRangeType } from '../state/configuredSurfaceResolvers';
import { toConfigGranularity } from '../utils/configuredGranularity';

export const CONFIGURED_DATE_RANGE_OFFSET_DAYS: Readonly<Record<RAQIV2DateRangeType, number>> = {
  [RAQIV2DateRangeType.Last1Hour]: DATE_RANGE_OFFSET_DAYS.Last1Hour,
  [RAQIV2DateRangeType.Last1Day]: DATE_RANGE_OFFSET_DAYS.Last1Day,
  [RAQIV2DateRangeType.Last3Days]: DATE_RANGE_OFFSET_DAYS.Last3Days,
  [RAQIV2DateRangeType.Last7Days]: DATE_RANGE_OFFSET_DAYS.Last7Days,
  [RAQIV2DateRangeType.Last28Days]: DATE_RANGE_OFFSET_DAYS.Last28Days,
  [RAQIV2DateRangeType.Last56Days]: DATE_RANGE_OFFSET_DAYS.Last56Days,
  [RAQIV2DateRangeType.Last90Days]: DATE_RANGE_OFFSET_DAYS.Last90Days,
  [RAQIV2DateRangeType.Custom]: DATE_RANGE_OFFSET_DAYS.Custom,
};

export const CONFIGURED_DEFAULT_DATE_RANGE_OPTIONS: readonly RAQIV2DateRangeType[] = [
  RAQIV2DateRangeType.Last7Days,
  RAQIV2DateRangeType.Last28Days,
  RAQIV2DateRangeType.Last56Days,
  RAQIV2DateRangeType.Last90Days,
  RAQIV2DateRangeType.Custom,
];

export type ConfiguredDateRangeControlProps = Omit<
  AnalyticsDateRangeControlProps,
  'dateRangeOptions' | 'rangeType' | 'onChangeRangeType'
> & {
  readonly dateRangeOptions?: readonly RAQIV2DateRangeType[];
  readonly rangeType: RAQIV2DateRangeType;
  readonly onChangeRangeType: (rangeType: RAQIV2DateRangeType) => void;
};

export const ConfiguredDateRangeControl: FC<ConfiguredDateRangeControlProps> = ({
  dateRangeOptions = CONFIGURED_DEFAULT_DATE_RANGE_OPTIONS,
  onChangeRangeType,
  ...rest
}) => {
  const handleRangeType = useCallback(
    (nextRangeType: Parameters<AnalyticsDateRangeControlProps['onChangeRangeType']>[0]) => {
      onChangeRangeType(toConfigDateRangeType(nextRangeType));
    },
    [onChangeRangeType],
  );
  return (
    <AnalyticsDateRangeControl
      {...rest}
      dateRangeOptions={dateRangeOptions}
      onChangeRangeType={handleRangeType}
    />
  );
};

export type ConfiguredGranularityControlProps = {
  readonly options: readonly CorePageGranularityOption<RAQIV2MetricGranularity>[];
  readonly granularity: RAQIV2MetricGranularity;
  readonly onChangeGranularity: (granularity: RAQIV2MetricGranularity) => void;
  readonly locale?: string;
  readonly translateLabel?: (descriptor: TranslationDescriptor) => string;
  readonly translatePending?: PendingTranslationFormatter;
  readonly className?: string;
};

export const ConfiguredGranularityControl: FC<ConfiguredGranularityControlProps> = ({
  onChangeGranularity,
  ...rest
}) => {
  const handleChange = useCallback(
    (nextGranularity: Parameters<typeof toConfigGranularity>[0]) => {
      onChangeGranularity(toConfigGranularity(nextGranularity));
    },
    [onChangeGranularity],
  );

  return <AnalyticsGranularityControl {...rest} onChangeGranularity={handleChange} />;
};

const KNOWN_CONFIGURED_DIMENSIONS: ReadonlySet<string> = new Set<string>([
  ...Object.values(RAQIV2Dimension),
  ...Object.values(RAQIV2UIPseudoDimension),
]);

export const isConfiguredSupportedBreakdownDimension = (value: string): value is TRAQIV2Dimension =>
  KNOWN_CONFIGURED_DIMENSIONS.has(value);

export type ConfiguredBreakdownControlProps = {
  readonly dimensions: readonly TRAQIV2Dimension[];
  readonly selectedBreakdown: readonly TRAQIV2Dimension[];
  readonly unfilteredBreakdown?: readonly TRAQIV2Dimension[];
  readonly onChangeBreakdown: (nextBreakdown: TRAQIV2Dimension[]) => void;
  readonly translateLabel?: (descriptor: TranslationDescriptor) => string;
  readonly resolveDimensionLabel?: (dimension: TRAQIV2Dimension) => string;
  readonly className?: string;
};

export const ConfiguredBreakdownControl: FC<ConfiguredBreakdownControlProps> = ({
  dimensions,
  selectedBreakdown,
  unfilteredBreakdown,
  onChangeBreakdown,
  translateLabel,
  resolveDimensionLabel,
  className,
}) => {
  const { translate } = useControlTranslation(translateLabel);
  const items = useMemo<CoreBreakdownDimensionItem[]>(
    () =>
      dimensions.map((dimension) => {
        if (resolveDimensionLabel) {
          return { id: dimension, label: resolveDimensionLabel(dimension) };
        }
        const meta = resolveDimensionMetadata(dimension);
        return {
          id: dimension,
          label: translate(meta.name),
        };
      }),
    [dimensions, resolveDimensionLabel, translate],
  );

  const resolveUnsupported = useCallback(
    (dimensionId: string): string => {
      if (isConfiguredSupportedBreakdownDimension(dimensionId)) {
        if (resolveDimensionLabel) {
          return resolveDimensionLabel(dimensionId);
        }
        const meta = resolveDimensionMetadata(dimensionId);
        return translate(meta.name);
      }
      return dimensionId;
    },
    [resolveDimensionLabel, translate],
  );

  const handleChange = useCallback(
    (next: string[]) => {
      onChangeBreakdown(next.filter(isConfiguredSupportedBreakdownDimension));
    },
    [onChangeBreakdown],
  );

  return (
    <AnalyticsBreakdownControl
      dimensions={items}
      selectedBreakdown={selectedBreakdown}
      unfilteredBreakdown={unfilteredBreakdown}
      onChangeBreakdown={handleChange}
      resolveUnsupportedDimensionLabel={resolveUnsupported}
      isHiddenUnsupportedDimension={isConfiguredDurationBucketDimension}
      isSupportedDimensionValue={isConfiguredSupportedBreakdownDimension}
      translateLabel={translateLabel}
      className={className}
    />
  );
};
