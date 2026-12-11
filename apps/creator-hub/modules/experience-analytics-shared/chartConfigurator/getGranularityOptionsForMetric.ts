import {
  ConfiguredGranularityOrdering,
  getConfiguredGranularityOptionsForMetric,
  type RAQIV2MetricGranularity,
  type TRAQIV2Dimension,
  type TRAQIV2UIMetric,
} from '@rbx/creator-analytics/configured';
import type { CoreGranularityOption } from '@rbx/creator-analytics/core';
import type { TranslationKey } from '@modules/analytics-translations/types';
import { getCurrentHourDate } from '@modules/charts-generic/utils/dateUtils';
import type { GranularityConstraintRule } from '../types/RAQIV2PageConfig';
import { descriptorToTranslationKey } from '../utils/descriptorToTranslationKey';
import type { TUIGranularity } from '../utils/seriesGranularities';

export const GranularityOrdering = ConfiguredGranularityOrdering;

export type GranularityOption = CoreGranularityOption<RAQIV2MetricGranularity, TranslationKey>;

const getGranularityOptionsForMetric = ({
  metric,
  startDate,
  endDate,
  breakdown,
  configConstraints,
}: {
  metric: TRAQIV2UIMetric;
  startDate: Date;
  endDate: Date;
  breakdown?: readonly TRAQIV2Dimension[];
  configConstraints?: Partial<Record<TUIGranularity, GranularityConstraintRule[]>>;
}): GranularityOption[] =>
  getConfiguredGranularityOptionsForMetric({
    metric,
    startDate,
    endDate,
    breakdown,
    configConstraints,
    mapTranslationKey: descriptorToTranslationKey,
    currentHourDate: getCurrentHourDate(),
  });

export default getGranularityOptionsForMetric;
