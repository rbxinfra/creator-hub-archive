import {
  RAQIV2Dimension,
  RAQIV2ExperimentationMetrics,
  RAQIV2Metric,
} from '@rbx/creator-analytics/configured';
import logAnalyticsError from '@modules/charts-generic/utils/logAnalyticsError';
import type {
  CreateExperimentDataMetricConfiguration,
  ProductExperimentMetricConfiguration,
  ExperimentCustomMetricInputInlineDefinition,
  ExperimentCustomMetricMetricDefinition,
  ExperimentMetricInput,
  ExperimentMetricOutput,
  MetricDefinitionSpec,
  MetricFilterInput,
  MetricTemplateType as ApiMetricTemplateType,
} from '@modules/clients/analytics/universeExperimentation';
import type { TRAQIV2NumericUIMetric } from '@modules/experience-analytics-shared/constants/AnalyticsMetricDisplayConfig';
import { isValidEnumValue } from '@modules/miscellaneous/utils/enumUtils';
import { ExperimentMetric } from '../../api/universeExperimentationClientEnums';
import type { CustomMetric } from '../types/CustomMetric';
import { CustomMetricCategory } from '../types/CustomMetric';
import { CustomMetricCalculation } from '../types/CustomMetricCalculation';
import type { MetricSelectionConfiguration } from '../types/MetricSelectionConfiguration';
import { MetricTemplateType } from '../types/MetricTemplateType';
import { CALCULATIONS_BY_CATEGORY, getMetricPrimaryValue } from './customMetricOptions';
import { ADS_GOAL_METRIC } from './goalMetricOptions';

/**
 * Adapter between the create-experiment form's metric-set / custom-metric domain
 * model and the universe-configs backend `metricConfiguration` shape
 * (creator-experience-config #780 write path, #800 read path).
 *
 * Pure functions only — no React or query concerns — so the mapping stays
 * unit-testable, mirroring `customMetricOptions.ts`.
 *
 * On the wire each goal/learning metric is either a stable *named* metric
 * (`metricName`, a `RAQIV2Metric` value that is a member of
 * `RAQIV2ExperimentationMetrics`) or a creator-defined custom metric carried
 * under `customMetric.inlineDefinition`. The first goal metric is the primary
 * goal. NOTE: custom metrics currently fail at the gateway until CES supports
 * them — only named metrics + the template type persist today. This wiring is
 * gated behind the `isCustomMetricsBackendEnabled` flag.
 */

/**
 * One entry of the resolved, ordered goal-metric list read from a
 * metricConfiguration: either a built-in metric or a resolved custom metric.
 * Preserves the backend ordering (the primary goal is first) so the review can
 * render the goals faithfully, including custom metrics.
 */
export type OrderedGoalMetric =
  | { type: 'builtIn'; metric: ExperimentMetric }
  | { type: 'custom'; customMetric: CustomMetric };

// Local metric-set enum → backend `MetricTemplateType` const-object value.
const METRIC_TEMPLATE_TYPE_TO_API: Record<MetricTemplateType, ApiMetricTemplateType> = {
  [MetricTemplateType.Default]: 'METRIC_TEMPLATE_TYPE_DEFAULT',
  [MetricTemplateType.Ads]: 'METRIC_TEMPLATE_TYPE_ADS',
  [MetricTemplateType.Custom]: 'METRIC_TEMPLATE_TYPE_CUSTOM',
};

const API_TO_METRIC_TEMPLATE_TYPE: Partial<Record<ApiMetricTemplateType, MetricTemplateType>> = {
  METRIC_TEMPLATE_TYPE_DEFAULT: MetricTemplateType.Default,
  METRIC_TEMPLATE_TYPE_ADS: MetricTemplateType.Ads,
  METRIC_TEMPLATE_TYPE_CUSTOM: MetricTemplateType.Custom,
};

/**
 * The primary goal metric (a local `ExperimentMetric`) → the corresponding
 * `RAQIV2Metric` member of `RAQIV2ExperimentationMetrics` sent as `metricName`.
 *
 * WARNING: these pairings are inferred from metric names, not a backend
 * contract. Confirm with the backend/analytics owners before enabling the flag
 * in any non-dev environment (see the plan's risk notes). A dev-time assertion
 * below fails loud if a mapped value is not an experimentation metric.
 */
const EXPERIMENT_METRIC_TO_RAQIV2_EXPERIMENTATION_METRIC: Record<ExperimentMetric, RAQIV2Metric> = {
  [ExperimentMetric.PlaytimePerUser]: RAQIV2Metric.AveragePlayTimeMinutesPerDAU,
  [ExperimentMetric.Day1Retention]: RAQIV2Metric.D1Retention,
  [ExperimentMetric.Day7Retention]: RAQIV2Metric.D7Retention,
  [ExperimentMetric.PayerConversionRate]: RAQIV2Metric.PayingUsersCVR,
  [ExperimentMetric.AverageRevenuePerUser]: RAQIV2Metric.AverageRevenuePerUser,
  [ExperimentMetric.AverageRevenuePerPayingUser]: RAQIV2Metric.AverageRevenuePerPayingUser,
  [ExperimentMetric.AverageSessionTime]: RAQIV2Metric.AverageSessionLengthMinutes,
  // Ads metric-set goals. These are the ads members of
  // `RAQIV2ExperimentationMetrics`, so the membership assertion below passes and
  // they are sent as named `metricName` goal metrics.
  [ExperimentMetric.AdsPublisherReportingArpu]: RAQIV2Metric.AdsPublisherReportingArpu,
  [ExperimentMetric.AdsPublisherReportingVideo2DAdsPerDUV]:
    RAQIV2Metric.AdsPublisherReportingVideo2DAdsPerDUV,
  [ExperimentMetric.AdsPublisherReportingVideo2DReachRatio]:
    RAQIV2Metric.AdsPublisherReportingVideo2DReachRatio,
  [ExperimentMetric.AdsPublisherReportingVideo2DImpressions]:
    RAQIV2Metric.AdsPublisherReportingVideo2DImpressions,
  [ExperimentMetric.AdsPublisherReportingVideo2DRevenueRobux]:
    RAQIV2Metric.AdsPublisherReportingVideo2DRevenueRobux,
};

// The experimentation metric allow-list, widened to a plain array for membership
// checks (the export is a readonly tuple of specific members).
const EXPERIMENTATION_METRICS: readonly RAQIV2Metric[] = RAQIV2ExperimentationMetrics;

/**
 * A custom metric's {@link CustomMetricCalculation} → the `RAQIV2Metric` that
 * queries its per-variant result through analytics-query-gateway (filtered by
 * the `ExperimentMetricKey` dimension = the metric definition id).
 *
 * Every custom-metric calculation now has a backing result metric
 * (developer-analytics#3941 custom-event + economy, #3960 funnel; CES#840 + #843
 * mappings). The map stays `Partial`/returns `undefined` for a null calculation
 * (a half-built custom metric) so callers still skip rows they cannot query.
 */
const CUSTOM_METRIC_CALCULATION_TO_RAQIV2_METRIC: Record<
  CustomMetricCalculation,
  TRAQIV2NumericUIMetric
> = {
  // Custom event
  [CustomMetricCalculation.AverageCustomValue]: RAQIV2Metric.ExperimentMetricAverageCustomValue,
  [CustomMetricCalculation.AverageCustomValueAllUsers]:
    RAQIV2Metric.ExperimentMetricAverageCustomValueAllUsers,
  [CustomMetricCalculation.CustomPenetration]: RAQIV2Metric.ExperimentMetricCustomPenetration,
  // Economy
  [CustomMetricCalculation.AverageNetCurrencyDelta]:
    RAQIV2Metric.ExperimentMetricAverageNetCurrencyDelta,
  [CustomMetricCalculation.AverageCurrencySourceDelta]:
    RAQIV2Metric.ExperimentMetricAverageCurrencySourceDelta,
  [CustomMetricCalculation.AverageCurrencySinkDelta]:
    RAQIV2Metric.ExperimentMetricAverageCurrencySinkDelta,
  // Funnel (per-instance = per-session on the result side)
  [CustomMetricCalculation.PerUserFunnelConversion]:
    RAQIV2Metric.ExperimentMetricPerUserFunnelConversion,
  [CustomMetricCalculation.PerInstanceFunnelConversion]:
    RAQIV2Metric.ExperimentMetricPerSessionFunnelConversion,
};

// The RAQI metric that queries a resolved custom metric's per-variant results.
// Total over `CustomMetricCalculation`, so a saved metric always resolves one;
// the drawer's half-built (null-calculation) state never reaches here.
export const customMetricCalculationToRAQIV2Metric = (
  calculation: CustomMetricCalculation,
): TRAQIV2NumericUIMetric => CUSTOM_METRIC_CALCULATION_TO_RAQIV2_METRIC[calculation];

// Reverse lookup: a custom metric's calculation → the category that offers it.
// Built from `CALCULATIONS_BY_CATEGORY` so the two never drift.
const CATEGORY_BY_CALCULATION: Partial<Record<CustomMetricCalculation, CustomMetricCategory>> = {};
Object.values(CustomMetricCategory).forEach((category) => {
  CALCULATIONS_BY_CATEGORY[category].forEach((calculation) => {
    CATEGORY_BY_CALCULATION[calculation] = category;
  });
});

// Map the local `ExperimentMetric` to its experimentation `RAQIV2Metric`,
// logging (but not throwing) if it is somehow not an experimentation metric.
const toExperimentationMetricName = (goalMetric: ExperimentMetric): RAQIV2Metric => {
  const metricName = EXPERIMENT_METRIC_TO_RAQIV2_EXPERIMENTATION_METRIC[goalMetric];
  if (!EXPERIMENTATION_METRICS.includes(metricName)) {
    logAnalyticsError(
      `experimentMetricConfiguration: ${metricName} is not a member of RAQIV2ExperimentationMetrics`,
    );
  }
  return metricName;
};

// Inverse of the goal-metric map: the `RAQIV2Metric` name sent on the wire →
// local `ExperimentMetric`. Used to hydrate built-in goal/learning metrics from
// a read `metricConfiguration` (the legacy `universeGoalMetrics` list is empty
// once an experiment uses the metricConfiguration path).
const RAQIV2_EXPERIMENTATION_METRIC_TO_EXPERIMENT_METRIC = new Map<string, ExperimentMetric>(
  Object.values(ExperimentMetric).map((experimentMetric) => [
    EXPERIMENT_METRIC_TO_RAQIV2_EXPERIMENTATION_METRIC[experimentMetric],
    experimentMetric,
  ]),
);

/**
 * Map the built-in (named) metrics of a read metricConfiguration selection back
 * to local `ExperimentMetric`s, preserving order. Custom-metric entries (no
 * `metricName`) are skipped — they are surfaced via
 * {@link metricConfigurationToFormFields} instead — as are unrecognized names.
 */
export const metricSelectionBuiltInMetrics = (
  entries: ExperimentMetricOutput[] | undefined,
): ExperimentMetric[] =>
  (entries ?? []).flatMap((entry) => {
    if (entry.metricName === undefined) {
      return [];
    }
    const experimentMetric = RAQIV2_EXPERIMENTATION_METRIC_TO_EXPERIMENT_METRIC.get(
      entry.metricName,
    );
    if (experimentMetric === undefined) {
      logAnalyticsError(
        `experimentMetricConfiguration: unknown built-in goal metric name "${entry.metricName}"`,
      );
      return [];
    }
    return [experimentMetric];
  });

// The wire filters for a custom metric: its explicit dimension filters plus the
// category's primary selection(s) folded in as filters. Null primary values and
// value-less filters are dropped (progressive-fill / half-open rows).
const customMetricToFilters = (metric: CustomMetric): MetricFilterInput[] => {
  const filters: MetricFilterInput[] = [];

  const primary = getMetricPrimaryValue(metric);
  if (primary.value !== null) {
    filters.push({ dimension: primary.dimension, values: [primary.value] });
  }
  // Funnel is the only two-primary category — `getMetricPrimaryValue` returns
  // only the funnel name, so append the target step separately.
  if (metric.category === CustomMetricCategory.Funnel && metric.funnelStep !== null) {
    filters.push({ dimension: RAQIV2Dimension.FunnelStep, values: [metric.funnelStep] });
  }

  metric.filters.forEach((filter) => {
    if (filter.values.length > 0) {
      filters.push({ dimension: filter.dimension, values: [...filter.values] });
    }
  });

  return filters;
};

// A single custom metric → an `ExperimentMetricInput` carrying an inline
// definition. `metricName` is the `CustomMetricCalculation` value verbatim;
// `displayName` is the creator-provided name.
// The inline definition (metric name + display name + folded filters) sent for
// a custom metric, regardless of whether it ends up as a new inline metric or
// the updated spec of an existing one.
const buildInlineDefinition = (
  metric: CustomMetric,
): ExperimentCustomMetricInputInlineDefinition => ({
  metricName: metric.calculation,
  displayName: metric.name,
  filters: customMetricToFilters(metric),
});

// Order-sensitive structural equality of two inline definitions, used to tell an
// unchanged hydrated metric from an edited one. Both sides come from
// `buildInlineDefinition`, so the filter order is already normalized.
const sameInlineDefinition = (
  a: ExperimentCustomMetricInputInlineDefinition,
  b: ExperimentCustomMetricInputInlineDefinition,
): boolean => {
  if (a.metricName !== b.metricName || a.displayName !== b.displayName) {
    return false;
  }
  const aFilters = a.filters ?? [];
  const bFilters = b.filters ?? [];
  return (
    aFilters.length === bFilters.length &&
    aFilters.every((filter, index) => {
      const other = bFilters[index];
      const values = filter.values ?? [];
      const otherValues = other.values ?? [];
      return (
        filter.dimension === other.dimension &&
        values.length === otherValues.length &&
        values.every((value, valueIndex) => value === otherValues[valueIndex])
      );
    })
  );
};

/**
 * A custom metric → an `ExperimentMetricInput`, choosing the correct write
 * oneof from the metric's backend provenance:
 *
 * - No `sourceDefinition` (created this session) → `inlineDefinition` (a new
 *   metric).
 * - Has `sourceDefinition` and unchanged vs its `original` → `metricDefinitionReference`
 *   (keep the pinned definition; no new version).
 * - Has `sourceDefinition` and edited (or `original` unavailable) →
 *   `metricDefinitionUpdate`, preserving the original id/version rather than
 *   creating a brand-new inline metric.
 */
export const customMetricToMetricInput = (
  metric: CustomMetric,
  original?: CustomMetric,
): ExperimentMetricInput => {
  const inlineDefinition = buildInlineDefinition(metric);
  const source = metric.sourceDefinition;

  if (!source) {
    return { customMetric: { inlineDefinition } };
  }

  const currentDefinition = { id: source.id, version: source.version };

  if (original && sameInlineDefinition(inlineDefinition, buildInlineDefinition(original))) {
    return { customMetric: { metricDefinitionReference: currentDefinition } };
  }

  return {
    customMetric: { metricDefinitionUpdate: { currentDefinition, spec: inlineDefinition } },
  };
};

/**
 * A custom goal metric → the `ExperimentMetricInput` sent for its MDE. Always the
 * inline spec, even for a saved metric: MDE only needs the definition, and the
 * spec reflects unsaved edits in the form.
 */
export const customMetricToMdeGoalMetricInput = (metric: CustomMetric): ExperimentMetricInput => ({
  customMetric: { inlineDefinition: buildInlineDefinition(metric) },
});

// A named goal metric → an `ExperimentMetricInput`.
const namedMetricInput = (goalMetric: ExperimentMetric): ExperimentMetricInput => ({
  metricName: toExperimentationMetricName(goalMetric),
});

/**
 * Build the backend `metricConfiguration` from a {@link MetricSelectionConfiguration}.
 *
 * - The primary goal is the single `goalMetrics` entry: the custom metric named
 *   by `goalCustomMetricClientId` if set (and present), otherwise the built-in
 *   `goalMetric`. The Ads set always sends {@link ADS_GOAL_METRIC}, ignoring
 *   `goalMetric` — the backend's Ads template only resolves for that goal.
 * - For the Custom set the remaining (non-primary) custom metrics are sent as
 *   `learningMetrics`, not goals — only the chosen primary is a goal metric.
 */
export const buildMetricConfiguration = ({
  metricTemplateType,
  goalMetric,
  goalCustomMetricClientId,
  customMetrics,
  originalCustomMetrics = [],
}: MetricSelectionConfiguration): CreateExperimentDataMetricConfiguration => {
  // A custom metric can only be the primary goal for the Custom set. Gating here
  // means a stale custom-goal selection left over from switching to Default/Ads
  // is never sent as the primary goal.
  const primaryCustomMetric =
    metricTemplateType === MetricTemplateType.Custom && goalCustomMetricClientId
      ? customMetrics.find((metric) => metric.id === goalCustomMetricClientId)
      : undefined;

  // Match each hydrated metric to its pristine original (by backend definition
  // id) so `customMetricToMetricInput` can tell unchanged from edited.
  const originalById = new Map<number, CustomMetric>();
  originalCustomMetrics.forEach((metric) => {
    if (metric.sourceDefinition) {
      originalById.set(metric.sourceDefinition.id, metric);
    }
  });
  const toInput = (metric: CustomMetric): ExperimentMetricInput =>
    customMetricToMetricInput(
      metric,
      metric.sourceDefinition ? originalById.get(metric.sourceDefinition.id) : undefined,
    );

  const goalMetrics: ExperimentMetricInput[] = [];
  if (metricTemplateType === MetricTemplateType.Ads) {
    goalMetrics.push(namedMetricInput(ADS_GOAL_METRIC));
  } else if (primaryCustomMetric) {
    goalMetrics.push(toInput(primaryCustomMetric));
  } else if (goalMetric) {
    goalMetrics.push(namedMetricInput(goalMetric));
  }

  // For the Custom set the non-primary custom metrics are tracked as learning
  // metrics, so only the chosen primary goal ends up as a goal metric. For the
  // other sets no learning metrics are sent (the backend applies its defaults).
  const learningMetrics: ExperimentMetricInput[] =
    metricTemplateType === MetricTemplateType.Custom
      ? customMetrics.filter((metric) => metric.id !== primaryCustomMetric?.id).map(toInput)
      : [];

  return {
    metricTemplateType: METRIC_TEMPLATE_TYPE_TO_API[metricTemplateType],
    metricSelection: {
      goalMetrics,
      // Only include the key when there are learning metrics to send, so the
      // Default/Ads payload shape (goal-only) is unchanged.
      ...(learningMetrics.length > 0 ? { learningMetrics } : {}),
    },
  };
};

// Backend `MetricTemplateType` → local metric-set enum (null for INVALID/unknown).
export const toMetricTemplateType = (
  apiType: ApiMetricTemplateType | undefined,
): MetricTemplateType | null => (apiType ? (API_TO_METRIC_TEMPLATE_TYPE[apiType] ?? null) : null);

// Client id for a custom metric hydrated from the read. Keyed on the backend
// definition id so it is stable across renders and lets the primary-goal
// reference (`goalCustomMetricClientId`) resolve to the same metric.
const hydratedCustomMetricClientId = (
  def: ExperimentCustomMetricMetricDefinition,
  index: number,
): string => `hydrated-metric-${def.id ?? index}`;

/**
 * Map the read-side resolved `metricConfiguration` (creator-experience-config
 * #815) into the setup-form fields: the metric set, the custom metrics to show
 * in the card, and which custom metric (if any) is the primary goal.
 *
 * The metric selection is ordered — `goalMetrics[0]` is the primary goal — and
 * each entry is either a built-in `metricName` or a resolved `customMetric`
 * (id/version + spec). Built-in goal metrics are hydrated separately from the
 * legacy goal-metric list, so only custom metrics are surfaced here.
 */
export const metricConfigurationToFormFields = (
  config: ProductExperimentMetricConfiguration,
): {
  metricTemplateType: MetricTemplateType | null;
  customMetrics: CustomMetric[];
  goalCustomMetricClientId: string | null;
} => {
  const goalMetrics = config.metricSelection?.goalMetrics ?? [];
  const learningMetrics = config.metricSelection?.learningMetrics ?? [];

  const customMetrics: CustomMetric[] = [];
  [...goalMetrics, ...learningMetrics].forEach((entry, index) => {
    const def = entry.customMetric;
    // Skip built-in metrics and unresolvable references (no spec).
    if (!def?.spec) {
      return;
    }
    const metric = reconstructCustomMetric(def.spec, hydratedCustomMetricClientId(def, index));
    if (metric) {
      // Carry the backend definition id/version so edits reference/update this
      // metric in place rather than creating a new inline metric.
      if (def.id != null && def.version != null) {
        metric.sourceDefinition = { id: def.id, version: def.version };
      }
      customMetrics.push(metric);
    }
  });

  // The primary goal is the first goal metric; when it is a resolvable custom
  // metric, mark it as the selected custom goal.
  const primaryDefinition = goalMetrics[0]?.customMetric;
  const primaryClientId = primaryDefinition?.spec
    ? hydratedCustomMetricClientId(primaryDefinition, 0)
    : null;
  const goalCustomMetricClientId =
    primaryClientId && customMetrics.some((metric) => metric.id === primaryClientId)
      ? primaryClientId
      : null;

  return {
    metricTemplateType: toMetricTemplateType(config.metricTemplateType),
    customMetrics,
    goalCustomMetricClientId,
  };
};

/**
 * Reconstruct a form `CustomMetric` from a backend metric definition spec
 * (`ExperimentCustomMetric.metricDefinition.spec`), the inverse of
 * `customMetricToMetricInput`. The category and primary selection are inferred
 * from the spec's filter dimensions; remaining filters become the metric's
 * dimension filters. Returns `null` (and logs) for specs that don't map cleanly.
 */
export const reconstructCustomMetric = (
  spec: MetricDefinitionSpec,
  id: string,
): CustomMetric | null => {
  const { metricName } = spec;
  if (metricName === undefined || !isValidEnumValue(CustomMetricCalculation, metricName)) {
    logAnalyticsError(
      `experimentMetricConfiguration: unknown custom metric calculation "${String(metricName)}"`,
    );
    return null;
  }
  const calculation = metricName;
  const category = CATEGORY_BY_CALCULATION[calculation];
  if (category === undefined) {
    return null;
  }

  const specFilters = spec.filters ?? [];
  const findFirstValue = (dimension: RAQIV2Dimension): string | null =>
    specFilters.find((filter) => filter.dimension === dimension)?.values?.[0] ?? null;

  // Primary-selection dimensions are pulled out; everything else is a filter.
  const primaryDimensions = new Set<string>();
  const base = {
    id,
    name: spec.displayName ?? '',
    calculation,
  };

  switch (category) {
    case CustomMetricCategory.Economy: {
      primaryDimensions.add(RAQIV2Dimension.CurrencyType);
      return {
        ...base,
        category: CustomMetricCategory.Economy,
        currency: findFirstValue(RAQIV2Dimension.CurrencyType),
        filters: reconstructFilters(specFilters, primaryDimensions),
      };
    }
    case CustomMetricCategory.Funnel: {
      primaryDimensions.add(RAQIV2Dimension.FunnelName);
      primaryDimensions.add(RAQIV2Dimension.FunnelStep);
      return {
        ...base,
        category: CustomMetricCategory.Funnel,
        funnel: findFirstValue(RAQIV2Dimension.FunnelName),
        funnelStep: findFirstValue(RAQIV2Dimension.FunnelStep),
        filters: reconstructFilters(specFilters, primaryDimensions),
      };
    }
    case CustomMetricCategory.Custom: {
      primaryDimensions.add(RAQIV2Dimension.CustomEventName);
      return {
        ...base,
        category: CustomMetricCategory.Custom,
        customEvent: findFirstValue(RAQIV2Dimension.CustomEventName),
        filters: reconstructFilters(specFilters, primaryDimensions),
      };
    }
    default: {
      const exhaustiveCheck: never = category;
      throw new Error(`Unhandled custom metric category: ${String(exhaustiveCheck)}`);
    }
  }
};

// Wire filters minus the primary-selection dimensions, narrowed back to the
// domain `RAQIMetricFilter<RAQIV2Dimension>` shape. Dimensions that aren't valid
// `RAQIV2Dimension` members are skipped.
const reconstructFilters = (specFilters: MetricFilterInput[], primaryDimensions: Set<string>) =>
  specFilters.flatMap((filter) => {
    const { dimension } = filter;
    if (
      dimension === undefined ||
      primaryDimensions.has(dimension) ||
      !isValidEnumValue(RAQIV2Dimension, dimension)
    ) {
      return [];
    }
    return [{ dimension, values: [...(filter.values ?? [])] }];
  });

/**
 * Map a read metricConfiguration goal/learning selection into the ordered
 * {@link OrderedGoalMetric} list — built-in metrics and resolved custom metrics
 * interleaved in backend order (the primary goal is first). Entries that don't
 * resolve (unknown built-in name, custom metric without a spec, unmappable spec)
 * are skipped. Used to render both the goals on the review page and the goal/
 * learning results on the results tab faithfully, including custom metrics.
 *
 * Custom entries carry their backend `sourceDefinition` (id/version) so the
 * results query can filter by `ExperimentMetricKey` = the definition id.
 */
export const metricSelectionOrderedMetrics = (
  entries: ExperimentMetricOutput[] | undefined,
): OrderedGoalMetric[] =>
  (entries ?? []).flatMap((entry, index): OrderedGoalMetric[] => {
    if (entry.metricName !== undefined) {
      const metric = RAQIV2_EXPERIMENTATION_METRIC_TO_EXPERIMENT_METRIC.get(entry.metricName);
      if (metric === undefined) {
        logAnalyticsError(
          `experimentMetricConfiguration: unknown built-in goal metric name "${entry.metricName}"`,
        );
        return [];
      }
      return [{ type: 'builtIn', metric }];
    }

    const def = entry.customMetric;
    if (def?.spec) {
      const customMetric = reconstructCustomMetric(
        def.spec,
        hydratedCustomMetricClientId(def, index),
      );
      if (customMetric) {
        // Carry the backend definition id/version so the results query can
        // filter by `ExperimentMetricKey` = the definition id.
        if (def.id != null && def.version != null) {
          customMetric.sourceDefinition = { id: def.id, version: def.version };
        }
        return [{ type: 'custom', customMetric }];
      }
    }
    return [];
  });
