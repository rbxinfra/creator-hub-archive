import { getConfiguredPageGranularityOptions } from '@rbx/creator-analytics/configured';
import type { CorePageGranularityOption } from '@rbx/creator-analytics/core';
import type {
  RAQIV2MetricGranularity,
  TRAQIV2Dimension,
  TRAQIV2UIMetric,
} from '@rbx/creator-hub-analytics-config';
import type { TranslationKey } from '@modules/analytics-translations/types';
import { getCurrentHourDate } from '@modules/charts-generic/utils/dateUtils';
import type { GranularityConstraintRule } from '../types/RAQIV2PageConfig';
import { descriptorToTranslationKey } from './descriptorToTranslationKey';
import type { TUIGranularity } from './seriesGranularities';

export type PageGranularityOption = CorePageGranularityOption<
  RAQIV2MetricGranularity,
  TranslationKey
>;

const getPageGranularityOptions = ({
  metrics,
  startDate,
  endDate,
  breakdown,
  configOptions,
  configConstraints,
}: {
  metrics: readonly TRAQIV2UIMetric[];
  startDate: Date;
  endDate: Date;
  breakdown?: readonly TRAQIV2Dimension[];
  configOptions?: readonly TUIGranularity[];
  configConstraints?: Partial<Record<TUIGranularity, GranularityConstraintRule[]>>;
}): PageGranularityOption[] =>
  getConfiguredPageGranularityOptions({
    metrics,
    startDate,
    endDate,
    breakdown,
    configOptions,
    configConstraints,
    mapTranslationKey: descriptorToTranslationKey,
    currentHourDate: getCurrentHourDate(),
  });

export default getPageGranularityOptions;
