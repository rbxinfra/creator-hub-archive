'use memo';

import type { FC } from 'react';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  RAQIV2Dimension,
  RAQIV2UIMetric,
  RAQIV2UIPseudoDimension,
} from '@rbx/creator-hub-analytics-config';
import type {
  TRAQIV2Dimension,
  TRAQIV2UIMetricFanoutDimensionValues,
} from '@rbx/creator-hub-analytics-config';
import { Button } from '@rbx/foundation-ui';
import { useTranslation } from '@rbx/intl';
import { makeStyles } from '@rbx/ui';
import useTranslationWrapper from '@modules/analytics-translations/useTranslationWrapper';
import { translationKey } from '@modules/analytics-translations/wrapperFunctions';
import { TranslationNamespace } from '@modules/miscellaneous/localization';
import legacyFiltersToRAQIV2 from '../../adapters/legacyFiltersToRAQIV2';
import { withoutSupersededDimensions } from '../../chartConfigurator/ChartConfiguratorDimensions';
import {
  isChartConfiguratorMetric,
  type TChartConfiguratorMetrics,
} from '../../chartConfigurator/chartConfiguratorMetricsConfig';
import {
  setComputedMetricValidationError,
  setComputedMetricFormulaLabel,
} from '../../chartConfigurator/computedMetricValidationStore';
import isDurationChartMetric from '../../chartConfigurator/isDurationChartMetric';
import validateComputedMetricSemantics, {
  ComputedMetricSemanticErrorType,
  type ComputedMetricSemanticError,
  type ComputedMetricSemanticsChartContext,
} from '../../chartConfigurator/validateComputedMetricSemantics';
import {
  isNumericUIMetric,
  type TRAQIV2NumericUIMetric,
} from '../../constants/AnalyticsMetricDisplayConfig';
import type { UIFilters } from '../../layout/ExperienceAnalyticsPageControlBar/filterUtils';
import useTextFilterValidation from '../../text-filter/useTextFilterValidation';
import type {
  AtomicMetricLike,
  ComputedMetric,
  ComputedMetricSource,
  ComputedMetricSourceFilter,
} from '../../types/ComputedMetric';
import {
  getUIMetricFromAtomicMetricLike,
  isCustomEventsAtomicMetricLike,
} from '../../types/ComputedMetric';
import { serializeComputedMetricToQueryParam } from '../../types/ComputedMetricQueryParam';
import {
  COMPUTED_METRIC_VARIABLE_KEYS,
  parseComputedMetricFormula,
  type FormulaParseResult,
} from '../../utils/computedMetrics/parseComputedMetricFormula';
import extractPseudoDimensionsFromFilters, {
  hasPseudoDimensionValues,
} from '../../utils/extractPseudoDimensionsFromFilters';
import { getFanoutOwnedDimension, type MetricVariant } from '../../utils/metricVariant';
import ChartConfiguratorFormulaCard from './ChartConfiguratorFormulaCard';
import ChartConfiguratorMetricSourceCard, {
  type ExploreModeMetricSourceFilterDrawerConfig,
} from './ChartConfiguratorMetricSourceCard';
import { customEventsMetric } from './useChartConfiguratorSourceSelection';

const EMPTY_BREAKDOWN: readonly TRAQIV2Dimension[] = [];

export type MetricSource = {
  key: string;
  metric: TChartConfiguratorMetrics | null;
  // Real query filters only. Fanout pseudo-dimensions (AggregationType /
  // PercentileType) and source identity (CustomEventName) are stored
  // separately and structurally excluded from this slot by
  // `ComputedMetricSourceFilter`, so the partition is enforced at the type
  // level both inside the builder and when emitting downstream
  // `ComputedMetricSource` payloads.
  filters?: readonly ComputedMetricSourceFilter[];
  customEventName?: string;
  pseudoDimensionValues?: TRAQIV2UIMetricFanoutDimensionValues;
};

export type ComputedMetricDraft = {
  readonly sources: readonly MetricSource[];
  readonly formula: string;
  readonly name?: string;
};

// A MetricSource becomes "complete" once the user has picked a numeric metric
// for it. Only complete sources can be serialized to a ComputedMetricSource
// and emitted downstream; the equation-builder effect won't compose a
// ComputedMetric until every source in `sources` is complete.
type CompleteMetricSource = MetricSource & { metric: TRAQIV2NumericUIMetric };

const isCompleteMetricSource = (source: MetricSource): source is CompleteMetricSource =>
  source.metric !== null && isNumericUIMetric(source.metric);

const areMetricSourcesComplete = (
  sources: readonly MetricSource[],
): sources is readonly [CompleteMetricSource, ...CompleteMetricSource[]] =>
  sources.length > 0 && sources.every(isCompleteMetricSource);

export const getReferencedMetricSourcesForFormula = (
  sources: readonly MetricSource[],
  formula: string,
): {
  parseResult: FormulaParseResult | undefined;
  referencedSources: readonly MetricSource[];
} => {
  const variableKeys = sources.map((source) => source.key);
  const parseResult = formula.trim()
    ? parseComputedMetricFormula(formula, variableKeys)
    : undefined;
  const referencedSources = parseResult?.ok
    ? sources.filter((source) => parseResult.identifiers.includes(source.key))
    : [];

  return { parseResult, referencedSources };
};

export const clearBreakdownOwnedPseudoDimensionValues = (
  values: TRAQIV2UIMetricFanoutDimensionValues | undefined,
  breakdown: readonly TRAQIV2Dimension[],
): TRAQIV2UIMetricFanoutDimensionValues | undefined => {
  if (!values) {
    return undefined;
  }
  const nextValues: TRAQIV2UIMetricFanoutDimensionValues = {
    aggregationType: breakdown.includes(RAQIV2UIPseudoDimension.AggregationType)
      ? null
      : values.aggregationType,
    percentile: breakdown.includes(RAQIV2UIPseudoDimension.PercentileType)
      ? null
      : values.percentile,
  };
  return hasPseudoDimensionValues(nextValues) ? nextValues : undefined;
};

/**
 * Drawer payloads omit AggregationType / PercentileType while a page-level
 * breakdown owns those axes. Merge the omitted fields back from existing
 * source state so a later drawer save does not wipe them; they stay in
 * `sources` and reappear in the UI when ownership ends.
 */
export const mergeSourcePseudoDimensionValuesPreservingBreakdownOwned = (
  existing: TRAQIV2UIMetricFanoutDimensionValues | undefined,
  fromDrawer: TRAQIV2UIMetricFanoutDimensionValues,
  breakdown: readonly TRAQIV2Dimension[],
): TRAQIV2UIMetricFanoutDimensionValues | undefined => {
  const nextValues: TRAQIV2UIMetricFanoutDimensionValues = {
    aggregationType: breakdown.includes(RAQIV2UIPseudoDimension.AggregationType)
      ? (existing?.aggregationType ?? null)
      : fromDrawer.aggregationType,
    percentile: breakdown.includes(RAQIV2UIPseudoDimension.PercentileType)
      ? (existing?.percentile ?? null)
      : fromDrawer.percentile,
  };
  return hasPseudoDimensionValues(nextValues) ? nextValues : undefined;
};

export const buildComputedMetricSourceFromMetricSource = (
  source: Pick<MetricSource, 'key' | 'filters' | 'customEventName' | 'pseudoDimensionValues'> & {
    metric: TRAQIV2NumericUIMetric;
  },
): ComputedMetricSource => {
  const metric: AtomicMetricLike =
    source.metric === customEventsMetric && source.customEventName
      ? {
          metric: RAQIV2UIMetric.CustomEventsV2,
          customEventName: source.customEventName,
          ...(source.pseudoDimensionValues?.aggregationType
            ? { aggregationType: source.pseudoDimensionValues.aggregationType }
            : {}),
        }
      : source.metric;
  return {
    key: source.key,
    metric,
    filters: source.filters,
    ...(source.pseudoDimensionValues
      ? { pseudoDimensionValues: source.pseudoDimensionValues }
      : {}),
  };
};

export type SourceFilterDimensionsByMetric = Partial<
  Record<TChartConfiguratorMetrics, ExploreModeMetricSourceFilterDrawerConfig['dimensions']>
>;

type ChartConfiguratorEquationBuilderProps = {
  availableMetrics: TChartConfiguratorMetrics[];
  sourceFilterResource?: ExploreModeMetricSourceFilterDrawerConfig['resource'];
  sourceFilterDimensionsByMetric?: SourceFilterDimensionsByMetric;
  onComputedMetricChange: (cm: ComputedMetric | null) => void;
  onComputedMetricDraftChange?: (draft: ComputedMetricDraft) => void;
  initialComputedMetric?: ComputedMetric | null;
  initialComputedMetricDraft?: ComputedMetricDraft;
  defaultMetric?: TChartConfiguratorMetrics | null;
  chartContext?: ComputedMetricSemanticsChartContext;
  metricVariant?: MetricVariant | null;
  /** Starts with the formula input open when embedded in a formula column editor. */
  initiallyExpandFormula?: boolean;
};

const nextVariableKey = (sources: MetricSource[]): string | null => {
  const used = new Set(sources.map((s) => s.key));
  const available = COMPUTED_METRIC_VARIABLE_KEYS.find((key) => !used.has(key));
  return available ?? null;
};

const createInitialSources = (
  initialComputedMetric: ComputedMetric | null | undefined,
  defaultMetric: TChartConfiguratorMetrics | null | undefined,
): MetricSource[] =>
  initialComputedMetric
    ? initialComputedMetric.sources.slice(0, COMPUTED_METRIC_VARIABLE_KEYS.length).map((source) => {
        const uiMetric = getUIMetricFromAtomicMetricLike(source.metric);
        return {
          key: source.key,
          metric: isChartConfiguratorMetric(uiMetric) ? uiMetric : null,
          filters: source.filters,
          customEventName: isCustomEventsAtomicMetricLike(source.metric)
            ? source.metric.customEventName
            : undefined,
          pseudoDimensionValues: {
            aggregationType: isCustomEventsAtomicMetricLike(source.metric)
              ? (source.metric.aggregationType ??
                source.pseudoDimensionValues?.aggregationType ??
                null)
              : (source.pseudoDimensionValues?.aggregationType ?? null),
            percentile: source.pseudoDimensionValues?.percentile ?? null,
          },
        };
      })
    : [{ key: 'A', metric: defaultMetric ?? null }];

export type ComputedMetricValidation = {
  computedMetric: ComputedMetric | null;
  semanticErrors: readonly ComputedMetricSemanticError[];
  hasValidationError: boolean;
  formulaLabel: string | undefined;
};

export const deriveComputedMetricValidation = ({
  sources,
  formula,
  confirmedFormulaName,
  availableMetrics,
  chartContext,
}: {
  sources: readonly MetricSource[];
  formula: string;
  confirmedFormulaName: string;
  availableMetrics: readonly TChartConfiguratorMetrics[];
  chartContext?: ComputedMetricSemanticsChartContext;
}): ComputedMetricValidation => {
  const formulaLabel = confirmedFormulaName.trim() || undefined;
  const { parseResult, referencedSources } = getReferencedMetricSourcesForFormula(sources, formula);
  const referencedSourcesComplete = areMetricSourcesComplete(referencedSources);
  const hasDurationSource = referencedSources.some(
    (source) => source.metric && isDurationChartMetric(source.metric),
  );

  if (!formula.trim() || !parseResult?.ok || !referencedSourcesComplete || hasDurationSource) {
    return {
      computedMetric: null,
      semanticErrors: [],
      hasValidationError: false,
      formulaLabel,
    };
  }

  const hasUnreadyCustomEventSource = referencedSources.some(
    (source) => source.metric === customEventsMetric && !source.customEventName,
  );
  if (hasUnreadyCustomEventSource) {
    return {
      computedMetric: null,
      semanticErrors: [],
      hasValidationError: true,
      formulaLabel,
    };
  }

  const [firstSource, ...otherSources] = referencedSources;
  const computedMetric: ComputedMetric = {
    sources: [
      buildComputedMetricSourceFromMetricSource(firstSource),
      ...otherSources.map(buildComputedMetricSourceFromMetricSource),
    ],
    name: formulaLabel,
    formula,
  };
  const semanticsResult = validateComputedMetricSemantics(
    computedMetric,
    availableMetrics,
    chartContext,
  );

  return {
    computedMetric: semanticsResult.isValid ? computedMetric : null,
    semanticErrors: semanticsResult.errors,
    hasValidationError: false,
    formulaLabel,
  };
};

const useStyles = makeStyles()(() => ({
  root: {
    display: 'flex',
    flexDirection: 'column',
    gap: '12px',
  },
  addButton: {
    alignSelf: 'flex-start',
  },
}));

const ChartConfiguratorEquationBuilder: FC<ChartConfiguratorEquationBuilderProps> = ({
  availableMetrics,
  sourceFilterResource,
  sourceFilterDimensionsByMetric,
  onComputedMetricChange,
  onComputedMetricDraftChange,
  initialComputedMetric,
  initialComputedMetricDraft,
  defaultMetric,
  chartContext,
  metricVariant,
  initiallyExpandFormula = false,
}) => {
  const {
    classes: { root, addButton },
  } = useStyles();
  const { tPendingTranslation } = useTranslationWrapper(useTranslation());
  const addMetricLabel = tPendingTranslation(
    'Add metric',
    'Button label to add another metric source to the equation builder.',
    translationKey('Label.ExploreMode.AddMetric', TranslationNamespace.Analytics),
  );
  const formulaNameBlockedError = tPendingTranslation(
    'This name contains words that aren’t allowed. Please choose a different name.',
    'Error shown below the formula name input when the entered name fails text moderation (e.g. profanity).',
    translationKey('Error.ExploreMode.FormulaNameBlocked', TranslationNamespace.Analytics),
  );

  const [sources, setSources] = useState<MetricSource[]>(
    () =>
      initialComputedMetricDraft?.sources.map((source) => ({ ...source })) ??
      createInitialSources(initialComputedMetric, defaultMetric),
  );
  const [formula, setFormula] = useState(
    () =>
      initialComputedMetricDraft?.formula ??
      initialComputedMetric?.formula ??
      (defaultMetric ? 'A' : ''),
  );
  // Leave the editable formula-name input empty until the user types into it.
  // The card and chart title both fall back to "Untitled formula" when this
  // is empty, so we never thread the raw formula expression — or any
  // placeholder seed value — into the saved metric or the chart title.
  const [formulaName, setFormulaName] = useState(
    () => initialComputedMetricDraft?.name ?? initialComputedMetric?.name ?? '',
  );
  const [expandedCardIndex, setExpandedCardIndex] = useState<number | null>(() =>
    initiallyExpandFormula ? sources.length : null,
  );
  const lastEmittedComputedMetricRef = useRef<string | null>(
    initialComputedMetric ? serializeComputedMetricToQueryParam(initialComputedMetric) : null,
  );

  const variableKeys = useMemo(() => sources.map((s) => s.key), [sources]);
  const canAddSource = sources.length < COMPUTED_METRIC_VARIABLE_KEYS.length;
  const breakdown = useMemo<readonly TRAQIV2Dimension[]>(() => {
    const fanoutOwnedDimension = getFanoutOwnedDimension(metricVariant);
    return fanoutOwnedDimension ? [fanoutOwnedDimension] : EMPTY_BREAKDOWN;
  }, [metricVariant]);
  const breakdownOwnedPseudoDimensionSet = useMemo(() => new Set<string>(breakdown), [breakdown]);

  // Strictly non-optimistic moderation of the typed formula name: only the
  // `confirmedFormulaName` returned by the hook flows downstream into the
  // emitted computed metric and chart title, so a name that's still being
  // checked or has been blocked never reaches persisted state.
  //
  // We deliberately do NOT seed `initialConfirmedValue` from
  // `initialComputedMetric?.name`: that value is reflected from the URL,
  // which is sharable, untrusted user input. Treating it as already-moderated
  // would let a profanity-laden URL bypass the text-filter service. Letting
  // the hook re-validate the seed through the normal pending → ok flow costs
  // one moderation call on page load when there's a pre-existing name, which
  // is cheap.
  const { confirmedValue: confirmedFormulaName, isBlocked: isFormulaNameBlocked } =
    useTextFilterValidation(formulaName);

  const nameError = isFormulaNameBlocked ? formulaNameBlockedError : undefined;

  useEffect(() => {
    return () => {
      setComputedMetricValidationError(false);
      setComputedMetricFormulaLabel(undefined);
    };
  }, []);

  const validation = useMemo(
    () =>
      deriveComputedMetricValidation({
        sources,
        formula,
        confirmedFormulaName,
        availableMetrics,
        chartContext,
      }),
    [sources, formula, confirmedFormulaName, availableMetrics, chartContext],
  );

  useEffect(() => {
    onComputedMetricDraftChange?.({
      sources,
      formula,
      ...(formulaName ? { name: formulaName } : {}),
    });
  }, [formula, formulaName, onComputedMetricDraftChange, sources]);

  // Publish from one synchronization point after state, moderation, or parent
  // context changes. Publication is idempotent, including the computed-metric
  // callback.
  useEffect(() => {
    setComputedMetricFormulaLabel(validation.formulaLabel);
    setComputedMetricValidationError(validation.hasValidationError);

    const serializedComputedMetric = validation.computedMetric
      ? serializeComputedMetricToQueryParam(validation.computedMetric)
      : null;
    if (lastEmittedComputedMetricRef.current !== serializedComputedMetric) {
      lastEmittedComputedMetricRef.current = serializedComputedMetric;
      onComputedMetricChange(validation.computedMetric);
    }
  }, [onComputedMetricChange, validation]);

  const handleAddSource = useCallback(() => {
    setSources((previousSources) => {
      const key = nextVariableKey(previousSources);
      return key ? [...previousSources, { key, metric: null }] : previousSources;
    });
  }, []);

  const handleRemoveSource = useCallback((index: number) => {
    setSources((previousSources) =>
      previousSources.length <= 1
        ? previousSources
        : previousSources.filter((_, sourceIndex) => sourceIndex !== index),
    );
    setExpandedCardIndex(null);
  }, []);

  const handleMetricChange = useCallback(
    (index: number, metric: TChartConfiguratorMetrics | null) => {
      setSources((previousSources) =>
        previousSources.map((source, sourceIndex) => {
          if (sourceIndex !== index) {
            return source;
          }
          const wasCustomEvents = source.metric === customEventsMetric;
          const isCustomEvents = metric === customEventsMetric;
          if (wasCustomEvents && !isCustomEvents) {
            return {
              ...source,
              metric,
              filters: undefined,
              customEventName: undefined,
              pseudoDimensionValues: undefined,
            };
          }
          return { ...source, metric };
        }),
      );
    },
    [],
  );
  // Translate the internal split (`filters` + `pseudoDimensionValues`) into
  // the flat `UIFilters` shape the drawer expects. The drawer is oblivious
  // to the split — it keeps rendering an AggregationType / PercentileType
  // chip alongside real filter chips.
  const sourceStateToUIFiltersForDisplay = useCallback(
    (
      source: Pick<MetricSource, 'filters' | 'customEventName' | 'pseudoDimensionValues'>,
    ): UIFilters => {
      const uiFilters: UIFilters =
        source.filters?.map((filter) => ({
          dimension: filter.dimension,
          values: [...filter.values],
        })) ?? [];
      if (source.customEventName) {
        uiFilters.push({
          dimension: RAQIV2Dimension.CustomEventName,
          values: [source.customEventName],
        });
      }
      const visiblePseudoDimensionValues = clearBreakdownOwnedPseudoDimensionValues(
        source.pseudoDimensionValues,
        breakdown,
      );
      if (visiblePseudoDimensionValues?.aggregationType) {
        uiFilters.push({
          dimension: RAQIV2UIPseudoDimension.AggregationType,
          values: [visiblePseudoDimensionValues.aggregationType],
        });
      }
      if (visiblePseudoDimensionValues?.percentile) {
        uiFilters.push({
          dimension: RAQIV2UIPseudoDimension.PercentileType,
          values: [visiblePseudoDimensionValues.percentile],
        });
      }
      return uiFilters;
    },
    [breakdown],
  );
  const handleSourceFiltersChange = useCallback(
    (index: number, nextFilters: UIFilters) => {
      const raqiFilters = legacyFiltersToRAQIV2(nextFilters);
      const sourceMetric = sources[index]?.metric ?? undefined;
      // Split at the drawer seam into three slots:
      //   1. `pseudoDimensionValues` — fanout pseudo-dimensions (extracted
      //      structurally below, narrowing the residue to `RAQIV2APIQueryFilter`).
      //   2. `customEventName` — source identity for CustomEventsV2.
      //   3. `filters` — real, source-scoped query filters; narrowed via a
      //      type-guarded `.filter` so the slot's stored type is
      //      `ComputedMetricSourceFilter`, matching `MetricSource.filters`
      //      and (transitively) `ComputedMetricSource.filters`.
      // Downstream consumers (DAG builder, serializer) never see mixed state.
      const { realFilters, pseudoDimensionValues } = extractPseudoDimensionsFromFilters(
        raqiFilters,
        sourceMetric,
      );
      const customEventName = realFilters.find(
        (filter) => filter.dimension === RAQIV2Dimension.CustomEventName,
      )?.values[0];
      const sourceFilters = realFilters.filter(
        (filter): filter is ComputedMetricSourceFilter =>
          filter.dimension !== RAQIV2Dimension.CustomEventName && filter.values.length > 0,
      );
      setSources((previousSources) =>
        previousSources.map((source, sourceIndex) =>
          sourceIndex === index
            ? {
                ...source,
                filters: sourceFilters.length > 0 ? sourceFilters : undefined,
                customEventName,
                pseudoDimensionValues: mergeSourcePseudoDimensionValuesPreservingBreakdownOwned(
                  source.pseudoDimensionValues,
                  pseudoDimensionValues,
                  breakdown,
                ),
              }
            : source,
        ),
      );
    },
    [breakdown, sources],
  );
  const getSourceFilterDrawerConfigForMetric = useCallback(
    (
      sourceMetric: TChartConfiguratorMetrics | null,
      sourceFilters: UIFilters,
    ): ExploreModeMetricSourceFilterDrawerConfig | undefined => {
      if (!sourceMetric || !sourceFilterResource) {
        return undefined;
      }
      const dimensions = withoutSupersededDimensions(
        sourceFilterDimensionsByMetric?.[sourceMetric] ?? [],
        sourceFilters.map((filter) => filter.dimension),
      ).filter((dimension) => !breakdownOwnedPseudoDimensionSet.has(dimension));
      if (dimensions.length === 0) {
        return undefined;
      }
      return {
        resource: sourceFilterResource,
        dimensions,
      };
    },
    [breakdownOwnedPseudoDimensionSet, sourceFilterDimensionsByMetric, sourceFilterResource],
  );

  const handleClearSourceFilters = useCallback(
    (index: number) => {
      setSources((previousSources) =>
        previousSources.map((source, sourceIndex) =>
          sourceIndex === index
            ? {
                ...source,
                filters: undefined,
                customEventName: undefined,
                pseudoDimensionValues: mergeSourcePseudoDimensionValuesPreservingBreakdownOwned(
                  source.pseudoDimensionValues,
                  { aggregationType: null, percentile: null },
                  breakdown,
                ),
              }
            : source,
        ),
      );
    },
    [breakdown],
  );

  const handleToggleSourceExpand = useCallback((index: number) => {
    setExpandedCardIndex((previousIndex) => (previousIndex === index ? null : index));
  }, []);

  const formulaCardIndex = sources.length;
  const isFormulaExpanded = expandedCardIndex === formulaCardIndex;
  const handleToggleFormulaExpand = useCallback(() => {
    setExpandedCardIndex((previousIndex) =>
      previousIndex === formulaCardIndex ? null : formulaCardIndex,
    );
  }, [formulaCardIndex]);

  const semanticErrorMessages = useMemo(() => {
    if (validation.semanticErrors.length === 0) {
      return [];
    }
    return validation.semanticErrors.map((error) => {
      switch (error.type) {
        case ComputedMetricSemanticErrorType.UnsupportedSource:
          return tPendingTranslation(
            'One or more selected metrics are not supported in this context',
            'Error shown when a computed metric includes a source metric that is not available in explore mode.',
            translationKey(
              'Error.ExploreMode.UnsupportedSourceMetric',
              TranslationNamespace.Analytics,
            ),
          );
        case ComputedMetricSemanticErrorType.NoSharedDateRanges:
          return tPendingTranslation(
            'Selected metrics do not share a compatible time range',
            'Error shown when the source metrics in a computed metric have no overlapping date range options.',
            translationKey('Error.ExploreMode.NoSharedDateRanges', TranslationNamespace.Analytics),
          );
        case ComputedMetricSemanticErrorType.NoSharedGranularities:
          return tPendingTranslation(
            'Selected metrics do not share a compatible time interval',
            'Error shown when the source metrics in a computed metric have no shared granularity options for the current date range.',
            translationKey(
              'Error.ExploreMode.NoSharedGranularities',
              TranslationNamespace.Analytics,
            ),
          );
        default:
          return tPendingTranslation(
            'The selected metric combination is not valid',
            'Generic fallback error when a computed metric combination fails semantic validation.',
            translationKey(
              'Error.ExploreMode.InvalidMetricCombination',
              TranslationNamespace.Analytics,
            ),
          );
      }
    });
  }, [validation.semanticErrors, tPendingTranslation]);

  return (
    <div className={root}>
      {sources.map((source, index) => {
        const uiFiltersForSource = sourceStateToUIFiltersForDisplay(source);
        const filterSummary =
          uiFiltersForSource.length > 0
            ? uiFiltersForSource.map((f) => `${f.dimension}: ${f.values.join(', ')}`).join(' | ')
            : undefined;
        return (
          <ChartConfiguratorMetricSourceCard
            key={source.key}
            variableKey={source.key}
            metric={source.metric}
            isExpanded={expandedCardIndex === index}
            onToggleExpand={() => handleToggleSourceExpand(index)}
            onMetricChange={(m) => handleMetricChange(index, m)}
            onClearFilters={() => handleClearSourceFilters(index)}
            sourceFilters={uiFiltersForSource}
            onSourceFiltersChange={(nextFilters) => handleSourceFiltersChange(index, nextFilters)}
            sourceFilterDrawerConfig={getSourceFilterDrawerConfigForMetric(
              source.metric,
              uiFiltersForSource,
            )}
            onRemove={sources.length > 1 ? () => handleRemoveSource(index) : undefined}
            availableMetrics={availableMetrics}
            filterSummary={filterSummary}
            customEventResource={sourceFilterResource}
            hideCustomEventAggregation={breakdownOwnedPseudoDimensionSet.has(
              RAQIV2UIPseudoDimension.AggregationType,
            )}
          />
        );
      })}

      <ChartConfiguratorFormulaCard
        formula={formula}
        formulaName={formulaName}
        displayName={confirmedFormulaName}
        variableKeys={variableKeys}
        isExpanded={isFormulaExpanded}
        onToggleExpand={handleToggleFormulaExpand}
        onFormulaChange={setFormula}
        onNameChange={setFormulaName}
        semanticErrors={semanticErrorMessages}
        nameError={nameError}
      />

      <div className={addButton}>
        <Button
          variant='Utility'
          size='Small'
          icon='icon-filled-plus-large'
          isDisabled={!canAddSource}
          onClick={handleAddSource}>
          {addMetricLabel}
        </Button>
      </div>
    </div>
  );
};

export default ChartConfiguratorEquationBuilder;
