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

/**
 * Penetration / participation calculations measure the share of enrolled users
 * who did something *at all*, so narrowing the tracked population with a filter
 * collapses the result toward ~1.0 (everyone left in the population matches the
 * filter) and makes the metric meaningless. Such calculations are therefore only
 * allowed at the universe or universe + primary-selection grain. This map lists,
 * per calculation, the filter dimensions that may NOT be combined with it.
 *
 * - Custom-event participation (`CustomPenetration`) may only be scoped by
 *   universe or universe + event name, so every custom_field filter is
 *   disallowed (custom fields are the only filters the Custom category offers,
 *   so participation supports no filters at all).
 * - When currency penetration lands (a P1 economy calculation, not built yet —
 *   see `CustomMetricCalculation`), add it here allowing only universe or
 *   universe + currency, i.e. disallowing `TransactionType`, `ItemSku` and every
 *   custom_field.
 *
 * A calculation absent from this map has no filter restrictions.
 */
export const INCOMPATIBLE_FILTER_DIMENSIONS_BY_CALCULATION: Partial<
  Record<CustomMetricCalculation, readonly RAQIV2Dimension[]>
> = {
  [CustomMetricCalculation.CustomPenetration]: [
    RAQIV2Dimension.CustomField1,
    RAQIV2Dimension.CustomField2,
    RAQIV2Dimension.CustomField3,
  ],
};

// The filter dimensions that may NOT be combined with `calculation` (empty when
// the calculation has no restriction, including when none is selected yet).
export const getIncompatibleFilterDimensions = (
  calculation: CustomMetricCalculation | null,
): readonly RAQIV2Dimension[] =>
  calculation === null ? [] : (INCOMPATIBLE_FILTER_DIMENSIONS_BY_CALCULATION[calculation] ?? []);

// Whether `dimension` may be used as a filter alongside `calculation`.
export const isFilterDimensionAllowedForCalculation = (
  dimension: RAQIV2Dimension,
  calculation: CustomMetricCalculation | null,
): boolean => !getIncompatibleFilterDimensions(calculation).includes(dimension);

// Whether `calculation` may be chosen given the currently applied filters. A
// filter counts as "on" only once it carries at least one value — a value-less
// row narrows nothing and is dropped on save (see `draftToMetric`).
export const isCalculationAllowedWithFilters = (
  calculation: CustomMetricCalculation,
  // Accepts draft rows too, whose dimension may not be chosen yet.
  filters: readonly { dimension: RAQIV2Dimension | null; values: readonly string[] }[],
): boolean => {
  const incompatible = getIncompatibleFilterDimensions(calculation);
  if (incompatible.length === 0) {
    return true;
  }
  return !filters.some(
    (filter) =>
      filter.dimension !== null &&
      filter.values.length > 0 &&
      incompatible.includes(filter.dimension),
  );
};

// Returns a copy of `metric` with any filters its calculation disallows removed
// (a penetration calculation can't be narrowed — see
// `INCOMPATIBLE_FILTER_DIMENSIONS_BY_CALCULATION`). Sanitizes metrics that enter
// the form from OUTSIDE the drawer's live guards — hydrated from the backend for
// editing, or copied from a past experiment — so they can't carry an invalid
// calculation/filter pairing. Returns the metric unchanged when nothing is
// dropped.
export const stripIncompatibleFilters = (metric: CustomMetric): CustomMetric => {
  const incompatible = getIncompatibleFilterDimensions(metric.calculation);
  if (incompatible.length === 0) {
    return metric;
  }
  const kept = metric.filters.filter((filter) => !incompatible.includes(filter.dimension));
  return kept.length === metric.filters.length ? metric : { ...metric, filters: kept };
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
