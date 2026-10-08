import type {
  RAQIV2MetricGranularity,
  TRAQIV2Dimension,
  TRAQIV2UIMetric,
} from '@rbx/creator-hub-analytics-config';
import type { TranslationKey } from '@modules/analytics-translations/types';
import getGranularityOptionsForMetric, {
  GranularityOrdering,
} from '../chartConfigurator/getGranularityOptionsForMetric';
import type { GranularityConstraintRule } from '../types/RAQIV2PageConfig';
import type { GranularityUnavailableReason } from '../types/RAQIV2PageConfig';
import type { TUIGranularity } from './seriesGranularities';

export type PageGranularityOption =
  | { granularity: RAQIV2MetricGranularity; isAllowed: true; isPartial?: true }
  | {
      granularity: RAQIV2MetricGranularity;
      isAllowed: false;
      unavailableReason?: GranularityUnavailableReason;
      messageKey?: TranslationKey;
    };

/**
 * Compute the union of granularities across all metrics on a page. A granularity
 * is selectable if at least one metric supports it for this range. Explicit
 * page-config constraints that deny it are retained as disabled options with
 * the reason for the restriction.
 *
 * When `configOptions` is provided (from `granularity.options` in the page
 * config), the result is intersected with those options to maintain backward
 * compatibility with pages that explicitly constrain granularity choices.
 *
 * `configConstraints` (from `granularity.constraints`) are forwarded to
 * `getGranularityOptionsForMetric`, which applies them with per-granularity
 * replacement semantics (a constrained granularity bypasses the date-range
 * matrix and is governed entirely by its rule list). Each metric therefore
 * returns its fully-resolved allowed set, and this function only needs to union
 * those sets and annotate intervals supported by only some metrics.
 */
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
}): PageGranularityOption[] => {
  const perMetricOptions = metrics.map((metric) =>
    getGranularityOptionsForMetric({ metric, startDate, endDate, breakdown, configConstraints }),
  );

  // Union across metrics, then drop anything outside `configOptions`.
  const unionedGranularities = new Set(
    perMetricOptions.flatMap((options) => options.map(({ granularity }) => granularity)),
  );

  return [...unionedGranularities]
    .filter((granularity) => !configOptions || configOptions.includes(granularity))
    .sort((a, b) => GranularityOrdering.indexOf(a) - GranularityOrdering.indexOf(b))
    .flatMap((granularity): PageGranularityOption[] => {
      const options = perMetricOptions.flatMap((metricOptions) =>
        metricOptions.filter((option) => option.granularity === granularity),
      );
      const allowedMetricCount = options.filter((option) => option.isAllowed).length;
      if (allowedMetricCount > 0) {
        return [
          {
            granularity,
            isAllowed: true as const,
            ...(allowedMetricCount < metrics.length ? { isPartial: true as const } : {}),
          },
        ];
      }
      const deniedOption = options.find((option) => !option.isAllowed);
      if (deniedOption) {
        return [
          {
            granularity,
            isAllowed: false as const,
            ...(deniedOption.unavailableReason
              ? { unavailableReason: deniedOption.unavailableReason }
              : {}),
            ...(deniedOption.messageKey ? { messageKey: deniedOption.messageKey } : {}),
          },
        ];
      }
      return [];
    });
};

export default getPageGranularityOptions;
