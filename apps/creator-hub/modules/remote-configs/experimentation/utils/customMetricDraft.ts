import { RAQIV2APIMetric, RAQIV2Dimension, RAQIV2Metric } from '@rbx/creator-hub-analytics-config';
import type { TRAQIV2APIMetric } from '@rbx/creator-hub-analytics-config';
import type { RAQIMetricFilter } from '@modules/clients/analytics';
import type { CustomMetric } from '../types/CustomMetric';
import { CustomMetricCategory, MAX_CUSTOM_METRIC_NAME_LENGTH } from '../types/CustomMetric';
import type { CustomMetricCalculation } from '../types/CustomMetricCalculation';
import { isCalculationAllowedWithFilters, stripIncompatibleFilters } from './customMetricOptions';

// One filter row as edited in the drawer. Unlike a persisted `RAQIMetricFilter`,
// a freshly added row has no dimension yet (the creator must pick one), so
// `dimension` is nullable here; {@link draftToMetric} drops such rows.
export type CustomMetricDraftFilter = {
  dimension: RAQIV2Dimension | null;
  values: string[];
};

// Draft fields that hold a category's "primary" (dimension-value) selection.
export type PrimarySelectionField = 'currency' | 'funnel' | 'funnelStep' | 'customEvent';

/**
 * Transient editing shape for the create/edit custom-metric drawer.
 *
 * `CustomMetric` (the persisted domain model) is a discriminated union that only
 * carries the fields its category defines. The drawer, by contrast, needs a flat
 * superset so the user can flip the category dropdown without losing in-progress
 * input and without the form holding an invalid union member mid-edit. This
 * draft holds every category's primary-selection field; {@link draftToMetric}
 * narrows it back down to the correct union variant on Save, and
 * {@link metricToDraft} widens an existing metric for editing.
 *
 * Every primary selection is a dimension VALUE (a string), including funnel step
 * (the selected `RAQIV2Dimension.FunnelStep` value) — see
 * {@link PRIMARY_SELECTIONS_BY_CATEGORY}.
 */
export type CustomMetricDraft = {
  name: string;
  category: CustomMetricCategory;
  calculation: CustomMetricCalculation | null;
  // Primary selections — only the fields listed for `category` are used.
  currency: string | null; // Economy: value for RAQIV2Dimension.CurrencyType
  funnel: string | null; // Funnel: value for RAQIV2Dimension.FunnelName
  funnelStep: string | null; // Funnel: value for RAQIV2Dimension.FunnelStep
  customEvent: string | null; // Custom: value for RAQIV2Dimension.CustomEventName
  filters: CustomMetricDraftFilter[];
};

// One primary selection: a draft field backed by an analytics dimension whose
// values (and display names) come from the query gateway.
export type PrimarySelection = {
  field: PrimarySelectionField;
  dimension: RAQIV2Dimension;
  // When set, this selection's available values are scoped by the current value
  // of another selection — e.g. funnel step values (and their step names) are
  // scoped by the chosen funnel, so the gateway returns the right steps.
  scopedBy?: { field: PrimarySelectionField; dimension: RAQIV2Dimension };
};

// The ordered primary selections each category exposes. A category can have more
// than one (funnel = funnel name + funnel step); the drawer renders one
// dimension-value dropdown per entry, in order.
export const PRIMARY_SELECTIONS_BY_CATEGORY: Record<
  CustomMetricCategory,
  readonly PrimarySelection[]
> = {
  [CustomMetricCategory.Economy]: [{ field: 'currency', dimension: RAQIV2Dimension.CurrencyType }],
  [CustomMetricCategory.Funnel]: [
    { field: 'funnel', dimension: RAQIV2Dimension.FunnelName },
    {
      field: 'funnelStep',
      dimension: RAQIV2Dimension.FunnelStep,
      scopedBy: { field: 'funnel', dimension: RAQIV2Dimension.FunnelName },
    },
  ],
  [CustomMetricCategory.Custom]: [
    { field: 'customEvent', dimension: RAQIV2Dimension.CustomEventName },
  ],
};

// Metric context used to scope the analytics query-gateway value lookups for a
// category's dimensions — the gateway returns a dimension's values relative to a
// metric, so each category is anchored to a representative metric from its event
// source (the same metrics the economy / funnel / custom-event analytics pages
// query). `RAQIV2Metric` values are valid `TRAQIV2APIMetric`s.
export const CONTEXT_METRICS_BY_CATEGORY: Record<CustomMetricCategory, TRAQIV2APIMetric[]> = {
  [CustomMetricCategory.Economy]: [RAQIV2Metric.EconomyTransactionCount],
  [CustomMetricCategory.Funnel]: [RAQIV2Metric.FunnelStepTotalCount],
  [CustomMetricCategory.Custom]: [RAQIV2APIMetric.CustomEventCount],
};

// A fresh draft for the "Add custom metric" flow. Category defaults to Custom
// (the drawer opens on a concrete category, matching the design); everything
// else starts empty for the user to fill in.
export const makeEmptyDraft = (
  category: CustomMetricCategory = CustomMetricCategory.Custom,
): CustomMetricDraft => ({
  name: '',
  category,
  calculation: null,
  currency: null,
  funnel: null,
  funnelStep: null,
  customEvent: null,
  filters: [],
});

// Widen a persisted metric into the drawer's draft shape for editing. Only the
// metric's own category fields are populated; the rest stay null. Filters the
// metric's calculation doesn't support are dropped first (a penetration metric
// hydrated from the backend or copied long ago could still carry one) so the
// edit form opens in a saveable state rather than a dead end — the incompatible
// filter rows are otherwise hidden and can't be deleted. See `isDraftValid`.
export const metricToDraft = (metric: CustomMetric): CustomMetricDraft => {
  const sanitized = stripIncompatibleFilters(metric);
  const base = {
    name: sanitized.name,
    category: sanitized.category,
    calculation: sanitized.calculation,
    currency: null,
    funnel: null,
    funnelStep: null,
    customEvent: null,
    filters: sanitized.filters.map((filter) => ({ ...filter, values: [...filter.values] })),
  };
  switch (sanitized.category) {
    case CustomMetricCategory.Economy:
      return { ...base, currency: sanitized.currency };
    case CustomMetricCategory.Funnel:
      return { ...base, funnel: sanitized.funnel, funnelStep: sanitized.funnelStep };
    case CustomMetricCategory.Custom:
      return { ...base, customEvent: sanitized.customEvent };
    default: {
      const exhaustiveCheck: never = sanitized;
      throw new Error(`Unhandled custom metric category: ${String(exhaustiveCheck)}`);
    }
  }
};

// The draft's leading primary-selection value (custom event / currency / funnel
// name — the first selection for the category), or null if not yet chosen. Used
// to seed the auto-generated name.
const getPrimaryValue = (draft: CustomMetricDraft): string | null => {
  const [firstSelection] = PRIMARY_SELECTIONS_BY_CATEGORY[draft.category];
  return draft[firstSelection.field];
};

// Narrow a draft back to the concrete `CustomMetric` union variant its category
// defines, stamping the provided client id. Assumes the draft is valid
// (see isDraftValid) — filters with no dimension or no values are dropped so
// half-built rows the user left open don't get persisted. A `CustomMetric` always has a
// calculation, so this throws if given a still-incomplete draft (the caller must
// gate on `isDraftValid` first).
export const draftToMetric = (draft: CustomMetricDraft, id: string): CustomMetric => {
  if (draft.calculation === null) {
    throw new Error('draftToMetric requires a draft with a calculation; gate on isDraftValid');
  }
  const base = {
    id,
    name: draft.name.trim(),
    calculation: draft.calculation,
    filters: draft.filters
      .filter(
        (filter): filter is RAQIMetricFilter<RAQIV2Dimension> =>
          filter.dimension !== null && filter.values.length > 0,
      )
      .map((filter) => ({ ...filter, values: [...filter.values] })),
  };
  switch (draft.category) {
    case CustomMetricCategory.Economy:
      return { ...base, category: CustomMetricCategory.Economy, currency: draft.currency };
    case CustomMetricCategory.Funnel:
      return {
        ...base,
        category: CustomMetricCategory.Funnel,
        funnel: draft.funnel,
        funnelStep: draft.funnelStep,
      };
    case CustomMetricCategory.Custom:
      return { ...base, category: CustomMetricCategory.Custom, customEvent: draft.customEvent };
    default: {
      const exhaustiveCheck: never = draft.category;
      throw new Error(`Unhandled custom metric category: ${String(exhaustiveCheck)}`);
    }
  }
};

// How many filter values are listed inline in the auto-generated name before
// the remainder is collapsed into a "+N more" suffix (see the auto-naming
// spec). Keeps long names readable while still surfacing the leading filters.
const AUTO_METRIC_NAME_MAX_SHOWN_FILTERS = 2;

// Localized copy needed to build a metric name. Injected (rather than resolved
// inside this util) so the generated name is localized to the creator's locale
// and this stays a pure, testable function. Supplied by the drawer from
// `useCustomMetricDrawerLabels`.
export type AutoMetricNameLabels = {
  // Short, localized label for each calculation (e.g. "Avg", "Net avg",
  // "Funnel session conversion") — the abbreviated form used inside the name.
  calculationLabels: Record<CustomMetricCalculation, string>;
  // Localized "+N more" suffix listing how many filter values were truncated.
  // Only called with a positive `overflowCount`.
  formatMoreFilters: (overflowCount: number) => string;
  // Resolves a stored dimension value to its human-readable display label
  // (e.g. the funnel value `FUNNEL_TYPE_ONBOARDING` → "Onboarding"). The raw
  // value and its label often differ, so the auto name uses the label.
  // Optional; defaults to the identity (the raw value) when not provided.
  resolveValueLabel?: (value: string) => string;
};

// The trailing " - filter, filter +N more" clause of the auto-generated name.
// Filter values are flattened across every filter row (in order), the first
// {@link AUTO_METRIC_NAME_MAX_SHOWN_FILTERS} are listed, and any remainder is
// collapsed into a localized "+N more". Empty when there are no filter values.
const buildFilterClause = (
  filterValues: string[],
  formatMoreFilters: AutoMetricNameLabels['formatMoreFilters'],
): string => {
  if (filterValues.length === 0) {
    return '';
  }
  const shown = filterValues.slice(0, AUTO_METRIC_NAME_MAX_SHOWN_FILTERS);
  const overflowCount = filterValues.length - shown.length;
  const overflowPart = overflowCount > 0 ? ` ${formatMoreFilters(overflowCount)}` : '';
  return ` - ${shown.join(', ')}${overflowPart}`;
};

// Suggested metric name derived from the current selections, following the
// auto-naming spec: `[Event] ([calculation]) - [filter], [filter] +[n] more`.
// Examples: "PowerHerb (Avg) - MeadowMap1",
// "HerbsCollected (All-user avg) - PowerHerb, HealthHerb +1 more",
// "OnboardingComplete (Participation)". Used to keep the name field in sync with
// the selections until the creator edits it manually. Returns '' when there
// isn't enough selected (no primary selection) to form a meaningful name.
export const buildAutoMetricName = (
  draft: CustomMetricDraft,
  labels: AutoMetricNameLabels,
): string => {
  const primary = getPrimaryValue(draft);
  if (!primary) {
    return '';
  }
  const primaryLabel = labels.resolveValueLabel ? labels.resolveValueLabel(primary) : primary;
  const calculationPart = draft.calculation
    ? ` (${labels.calculationLabels[draft.calculation]})`
    : '';
  const filterValues = draft.filters.flatMap((filter) => filter.values);
  const filterPart = buildFilterClause(filterValues, labels.formatMoreFilters);
  return `${primaryLabel}${calculationPart}${filterPart}`;
};

const MIN_FUNNEL_TARGET_STEP = 2;
const MAX_FUNNEL_TARGET_STEP = 2 ** 31 - 1;

// CETS requires an Int32 target step after the starting step.
export const isValidFunnelTargetStep = (value: string | null): boolean => {
  if (value === null || !/^[0-9]+$/.test(value)) {
    return false;
  }

  const step = Number(value);
  return step >= MIN_FUNNEL_TARGET_STEP && step <= MAX_FUNNEL_TARGET_STEP;
};

// Whether the draft is complete enough to save: a name, a calculation, every
// primary selection its category defines (e.g. funnel needs both a funnel and a
// funnel step), and no filter that the chosen calculation disallows (a
// penetration/participation calculation can't be combined with the filters that
// would collapse it toward ~1.0). The calculation/filter check is defense in
// depth — the drawer's live guards prevent forming the combination and
// `metricToDraft` strips it on hydration — but it guarantees an invalid pairing
// can never be saved regardless of how the draft was assembled.
export const isDraftValid = (draft: CustomMetricDraft): boolean => {
  const trimmedName = draft.name.trim();
  if (trimmedName.length === 0 || trimmedName.length > MAX_CUSTOM_METRIC_NAME_LENGTH) {
    return false;
  }
  if (draft.calculation === null) {
    return false;
  }
  if (!isCalculationAllowedWithFilters(draft.calculation, draft.filters)) {
    return false;
  }
  if (
    draft.category === CustomMetricCategory.Funnel &&
    !isValidFunnelTargetStep(draft.funnelStep)
  ) {
    return false;
  }
  return PRIMARY_SELECTIONS_BY_CATEGORY[draft.category].every((selection) => {
    const value = draft[selection.field];
    return value !== null && value !== '';
  });
};
