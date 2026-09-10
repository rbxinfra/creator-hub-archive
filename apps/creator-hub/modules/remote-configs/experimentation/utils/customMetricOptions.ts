import { RAQIV2Dimension } from '@rbx/creator-hub-analytics-config';
import type { RAQIMetricFilter } from '@modules/clients/analytics';
import type { CustomMetric } from '../types/CustomMetric';
import { CustomMetricCategory } from '../types/CustomMetric';
import { CustomMetricCalculation } from '../types/CustomMetricCalculation';

/**
 * Static option orderings and category → capability maps for the custom metric
 * builder, plus factories for empty form rows. These describe *what a category
 * allows*; the drawer UI is responsible for rendering the relevant controls and
 * resetting fields when the category changes.
 *
 * Dimensions reuse the analytics config enum (`RAQIV2Dimension`) so the option
 * lists stay in lockstep with the rest of the analytics surface; calculations
 * use the local, temporary `CustomMetricCalculation` enum. Display labels for
 * each dimension come from `RAQIV2DimensionDisplayConfig[dimension].name` at the
 * call site — no bespoke label table here.
 */

// Display order of categories in the "Category" dropdown.
export const CUSTOM_METRIC_CATEGORY_ORDER: readonly CustomMetricCategory[] = [
  CustomMetricCategory.Economy,
  CustomMetricCategory.Funnel,
  CustomMetricCategory.Custom,
];

// Calculations offered per category, in display order. Phase 1 / Alpha P0 set
// (P1 calculations are omitted until built — see `CustomMetricCalculation`).
export const CALCULATIONS_BY_CATEGORY: Record<
  CustomMetricCategory,
  readonly CustomMetricCalculation[]
> = {
  [CustomMetricCategory.Economy]: [
    CustomMetricCalculation.AverageNetCurrencyDelta,
    CustomMetricCalculation.AverageCurrencySourceDelta,
    CustomMetricCalculation.AverageCurrencySinkDelta,
  ],
  [CustomMetricCategory.Funnel]: [
    CustomMetricCalculation.PerUserFunnelConversion,
    CustomMetricCalculation.PerInstanceFunnelConversion,
  ],
  [CustomMetricCategory.Custom]: [
    CustomMetricCalculation.AverageCustomValue,
    CustomMetricCalculation.AverageCustomValueAllUsers,
    CustomMetricCalculation.CustomPenetration,
  ],
};

// Optional filter dimensions offered per category (the "Filters" section),
// scoped to the Alpha allow-list (custom fields 1-3 everywhere, plus
// transaction type and item SKU for economy).
export const FILTER_DIMENSIONS_BY_CATEGORY: Record<
  CustomMetricCategory,
  readonly RAQIV2Dimension[]
> = {
  [CustomMetricCategory.Economy]: [
    RAQIV2Dimension.TransactionType,
    RAQIV2Dimension.ItemSku,
    RAQIV2Dimension.CustomField1,
    RAQIV2Dimension.CustomField2,
    RAQIV2Dimension.CustomField3,
  ],
  [CustomMetricCategory.Funnel]: [
    RAQIV2Dimension.CustomField1,
    RAQIV2Dimension.CustomField2,
    RAQIV2Dimension.CustomField3,
  ],
  [CustomMetricCategory.Custom]: [
    RAQIV2Dimension.CustomField1,
    RAQIV2Dimension.CustomField2,
    RAQIV2Dimension.CustomField3,
  ],
};

// Returns the filters that are complete enough to display (at least one value).
// Used to derive the summary chips shown on a metric row without surfacing
// value-less filter rows.
export const getDisplayableFilters = (metric: CustomMetric): RAQIMetricFilter<RAQIV2Dimension>[] =>
  metric.filters.filter((filter) => filter.values.length > 0);

// The dimension + value a metric is primarily built on (currency / funnel /
// custom event), used to render the "<dimension>: <value>" source line on a
// metric in the "Add from past experiment" modal. Derived from the discriminated
// union so each category surfaces its own leading primary selection.
export const getMetricPrimaryValue = (
  metric: CustomMetric,
): { dimension: RAQIV2Dimension; value: string | null } => {
  switch (metric.category) {
    case CustomMetricCategory.Economy:
      return { dimension: RAQIV2Dimension.CurrencyType, value: metric.currency };
    case CustomMetricCategory.Funnel:
      return { dimension: RAQIV2Dimension.FunnelName, value: metric.funnel };
    case CustomMetricCategory.Custom:
      return { dimension: RAQIV2Dimension.CustomEventName, value: metric.customEvent };
    default: {
      const exhaustiveCheck: never = metric;
      throw new Error(`Unhandled custom metric category: ${String(exhaustiveCheck)}`);
    }
  }
};

// Deep-copies a metric under a new client id, so a metric copied from a past
// experiment is fully independent of its source (filters/values are cloned, not
// shared). The spread preserves the metric's concrete union variant and its
// category-specific fields.
export const cloneCustomMetric = (metric: CustomMetric, id: string): CustomMetric => ({
  ...metric,
  id,
  filters: metric.filters.map((filter) => ({ ...filter, values: [...filter.values] })),
});
