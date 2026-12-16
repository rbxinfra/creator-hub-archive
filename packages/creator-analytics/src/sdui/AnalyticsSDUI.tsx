import React, {
  createContext,
  type FC,
  type ReactNode,
  useCallback,
  useContext,
  useMemo,
  useRef,
  useState,
} from 'react';
import { ErrorBoundary } from 'react-error-boundary';
import type { SelectionCallback } from '@rbx/analytics-ui';
import { Button } from '@rbx/foundation-ui';
import {
  AnalyticsSummaryCardByType,
  AnalyticsMetricSummaryItem,
} from '../core/cards/AnalyticsSummaryCard';
import {
  AnalyticsChart,
  CoreAnalyticsChartType,
  type CoreAdditionalMetricSpec,
} from '../core/charts/AnalyticsChart';
import { AnalyticsChartPlaceholder } from '../core/charts/AnalyticsChartPlaceholder';
import { AnalyticsTabbedChart, type CoreChartTabSpec } from '../core/charts/AnalyticsTabbedChart';
import {
  AnalyticsTabbedTableShell,
  type CoreTabbedTableTabItem,
} from '../core/charts/AnalyticsTabbedTable';
import { AnalyticsTable } from '../core/charts/AnalyticsTable';
import {
  AnalyticsTabbedTimeComparatorCharts,
  AnalyticsTimeComparatorColumnChart,
  type CoreLabeledTimeWindowSpec,
  type CoreTabbedTimeComparatorTabSpec,
} from '../core/charts/AnalyticsTimeComparatorChart';
import type { CoreQueryFilter } from '../core/client/gatewayClient';
import { AnalyticsSurfaceAnnotationsControl } from '../core/controls/AnalyticsAnnotationsControl';
import { AnalyticsSurfaceBreakdownControl } from '../core/controls/AnalyticsBreakdownControl';
import { AnalyticsSurfaceDateRangeControl } from '../core/controls/AnalyticsDateRangeControl';
import { AnalyticsSurfaceGranularityControl } from '../core/controls/AnalyticsGranularityControl';
import { AnalyticsControlBar } from '../core/controls/FilterControls/AnalyticsControlBar';
import { AnalyticsSurfaceFilterChips } from '../core/controls/FilterControls/AnalyticsFilterChips';
import {
  AnalyticsFilterDrawer,
  AnalyticsFilterDrawerEnumChoice,
  AnalyticsFilterDrawerTextChoice,
} from '../core/controls/FilterControls/AnalyticsFilterDrawer';
import { updateCoreFilterValues } from '../core/controls/filterStateUtils';
import { useAnalyticsHost } from '../core/host/AnalyticsHostProvider';
import { useCoreChartPresentation } from '../core/host/useCoreChartPresentation';
import {
  AnalyticsDimensionSubcontext,
  AnalyticsTimeRangeSubcontext,
  CoreTimeRangeSubcontextMode,
  type CoreDimensionSubcontextControlSpec,
  type CoreSubcontextExecutionContext,
} from '../core/layout/AnalyticsControlledSubcontext';
import {
  AnalyticsSpecialLayout,
  CoreSpecialLayoutType,
  type CoreSpecialLayoutSpec,
} from '../core/layout/AnalyticsSpecialLayouts';
import {
  AnalyticsChartGrid,
  AnalyticsChartGridItem,
  AnalyticsSectionHeader,
  AnalyticsSurfaceLayout,
  type CoreSurfaceTabItem,
} from '../core/layout/AnalyticsSurfaceLayout';
import type { CoreComputedMetricSpec } from '../core/query/aceDagRunner';
import { useCoreDimensionValues } from '../core/query/useCoreAnalyticsQuery';
import { useAnalyticsSurfaceState } from '../core/state/AnalyticsSurfaceStateScope';
import {
  resolveEffectiveMetricQuery,
  supportedMetricFilters,
} from '../core/state/effectiveMetricQuery';
import {
  ANALYTICS_TRANSLATION_NAMESPACE,
  CoreChartSummaryType,
  type DimensionMetadata,
  type MetricMetadata,
} from '../core/types/metadata';
import { AnalyticsDimensionValueType, type AnalyticsChartResource } from '../core/types/protocol';
import { getUnsupportedDimensionFilterValues } from '../core/utils/dimensionValues';
import {
  NEEDS_BREAKDOWN_FOR_BAR_CHART_DESCRIPTOR,
  getPageGranularityOptionsFromMeta,
} from '../core/utils/granularity';
import { resolveApiMetricFromMeta } from '../core/utils/metricVariant';
import { getClosestAllowedGranularity } from '../core/utils/seriesGranularities';
import {
  AnalyticsSduiGroupScope,
  AnalyticsSduiRootContextProvider,
  useAnalyticsSduiContext,
} from './AnalyticsSduiScopeContext';
import { collectMetricIdsFromSduiNode } from './collectMetricIds';
import { SduiDescription } from './SduiDescription';
import {
  getSduiFilterOptions,
  getSduiPickerDimensions,
  isSduiRankedDimension,
} from './sduiDimensions';
import type {
  AnalyticsSduiChartNode,
  AnalyticsSduiDimensionSubcontextControlSpec,
  AnalyticsSduiGroupScopeNode,
  AnalyticsSduiChartPlaceholderNode,
  AnalyticsSduiControlBarNode,
  AnalyticsSduiControlledSubcontextNode,
  AnalyticsSduiControlNode,
  AnalyticsSduiCustomRendererMap,
  AnalyticsSduiDocument,
  AnalyticsSduiExecuteOperation,
  AnalyticsSduiFilterChipsNode,
  AnalyticsSduiFilterTriggerNode,
  AnalyticsSduiGranularityControlNode,
  AnalyticsSduiNode,
  AnalyticsSduiSpecialLayoutNode,
  AnalyticsSduiSummaryCardNode,
  AnalyticsSduiSummaryItemNode,
  AnalyticsSduiSurfaceLayoutNode,
  AnalyticsSduiTabbedChartNode,
  AnalyticsSduiTabbedTableNode,
  AnalyticsSduiTabbedTimeComparatorChartNode,
  AnalyticsSduiTableNode,
  AnalyticsSduiTimeComparatorChartNode,
  AnalyticsSduiTimeWindowSpec,
} from './types';
import { useAnalyticsTemplate } from './useAnalyticsTemplate';
import { readDocumentDimensions, requireNumericSduiMetric } from './wireValidation';

type SduiSubcontextOverrideValue = {
  readonly context: CoreSubcontextExecutionContext;
  readonly chartControl: ReactNode;
  readonly onSelectChartRegion: SelectionCallback<number> | null;
};

const SduiSubcontextOverrideContext = createContext<SduiSubcontextOverrideValue | null>(null);

const SduiSubcontextOverrideProvider: FC<
  SduiSubcontextOverrideValue & { readonly children: ReactNode }
> = ({ context, chartControl, onSelectChartRegion, children }) => {
  const value = useMemo<SduiSubcontextOverrideValue>(
    () => ({ context, chartControl, onSelectChartRegion }),
    [chartControl, context, onSelectChartRegion],
  );
  return (
    <SduiSubcontextOverrideContext.Provider value={value}>
      {children}
    </SduiSubcontextOverrideContext.Provider>
  );
};

const mergeFilters = (
  base: readonly CoreQueryFilter[] | undefined,
  extra: readonly CoreQueryFilter[] | undefined,
): readonly CoreQueryFilter[] | undefined => {
  if (!base || base.length === 0) {
    return extra;
  }
  if (!extra || extra.length === 0) {
    return base;
  }
  return [...base, ...extra];
};

const toDate = (raw: string | Date): Date => (raw instanceof Date ? raw : new Date(raw));

const resolveAllowedGranularity = (
  metricMeta: MetricMetadata,
  startDate: Date,
  endDate: Date,
  granularity: ReturnType<typeof useAnalyticsSurfaceState>['granularity'],
) =>
  getClosestAllowedGranularity({
    startDate,
    endDate,
    granularity,
    supportedGranularities: metricMeta.supportedGranularities,
  });

const resolveTimeWindows = (
  specs: readonly AnalyticsSduiTimeWindowSpec[],
  resolveText: (text: AnalyticsSduiTimeWindowSpec['label']) => string | undefined,
): CoreLabeledTimeWindowSpec[] =>
  specs.map((spec) => ({
    label: resolveText(spec.label),
    startTime: toDate(spec.startTime),
    endTime: toDate(spec.endTime),
  }));

const useDimensionChoices = (
  dimensionMeta: DimensionMetadata,
  context: CoreSubcontextExecutionContext,
  enabled = true,
) => {
  const sdui = useAnalyticsSduiContext();
  const { rendererDeps } = useCoreChartPresentation();
  const contextApiMetrics = useMemo(
    () =>
      sdui.scopedMetricIds
        .map((id) => sdui.metrics[id])
        .filter((m): m is MetricMetadata => m !== undefined)
        .map((m) => resolveApiMetricFromMeta(m, {})),
    [sdui.metrics, sdui.scopedMetricIds],
  );

  const usesLookup =
    enabled &&
    (dimensionMeta.valueType === AnalyticsDimensionValueType.Dynamic ||
      dimensionMeta.valueType === AnalyticsDimensionValueType.DynamicWithPreset);
  const dynamicQuery = useCoreDimensionValues({
    resource: sdui.resource,
    dimensionMeta,
    dimensionMetaById: sdui.dimensions,
    contextApiMetrics,
    startTime: context.timeSpec.startTime,
    endTime: context.timeSpec.endTime,
    filter: context.filter,
    enabled: usesLookup,
  });

  // A disabled query can still expose a cached result or error from a previous control.
  const observed = usesLookup ? dynamicQuery.values : undefined;
  const displayMap = useMemo(
    () => getSduiFilterOptions(dimensionMeta, rendererDeps, observed),
    [dimensionMeta, observed, rendererDeps],
  );
  const errorMessage =
    usesLookup && dynamicQuery.queryError
      ? rendererDeps.translate({
          key: 'Message.RequestFailedTitle',
          namespace: ANALYTICS_TRANSLATION_NAMESPACE,
        })
      : undefined;
  return { displayMap, isLoading: dynamicQuery.isDataLoading, errorMessage };
};

const useExecutionContext = () => {
  const surface = useAnalyticsSurfaceState();
  const override = useContext(SduiSubcontextOverrideContext);
  const context = useMemo<CoreSubcontextExecutionContext>(
    () =>
      override?.context ?? {
        timeSpec: {
          startTime: surface.startDate,
          endTime: surface.endDate,
          rangeType: surface.rangeType,
        },
        granularity: surface.granularity,
        breakdown: surface.breakdown,
        filter: surface.queryFilters,
      },
    [
      override,
      surface.startDate,
      surface.endDate,
      surface.rangeType,
      surface.granularity,
      surface.breakdown,
      surface.queryFilters,
    ],
  );
  return {
    context,
    override,
    comparison: surface.comparison,
    annotations: surface.selectedAnnotationTypes,
  };
};

const SduiDynamicOrEnumFilterChoice: FC<{
  readonly dimensionMeta: DimensionMetadata;
  readonly isFreeText?: boolean;
  readonly onSubmit: (dimension: string, values: string[]) => void;
}> = ({ dimensionMeta, isFreeText = false, onSubmit }) => {
  const { context } = useExecutionContext();
  const { displayMap, isLoading, errorMessage } = useDimensionChoices(
    dimensionMeta,
    context,
    !isFreeText,
  );
  const host = useAnalyticsHost();
  const { filters } = useAnalyticsSurfaceState();

  const currentSelected = useMemo(() => {
    const found = filters.find((f) => f.dimension === dimensionMeta.id);
    return found ? [...found.values] : [];
  }, [dimensionMeta.id, filters]);

  const handleSubmit = useCallback(
    (nextValues: string[]) => {
      const denied = getUnsupportedDimensionFilterValues(dimensionMeta);
      const cleaned = nextValues.filter((v) => v.trim().length > 0 && !denied.has(v));
      onSubmit(dimensionMeta.id, cleaned);
    },
    [dimensionMeta, onSubmit],
  );

  const dimensionLabel = host.translate(dimensionMeta.name);

  const options = useMemo(() => [...displayMap.keys()], [displayMap]);

  const formatOption = useCallback((opt: string) => displayMap.get(opt) ?? opt, [displayMap]);

  if (isFreeText) {
    return (
      <AnalyticsFilterDrawerTextChoice
        name={dimensionLabel}
        initial={currentSelected[0] ?? ''}
        onChangeSubmit={handleSubmit}
      />
    );
  }

  return (
    <AnalyticsFilterDrawerEnumChoice
      name={dimensionLabel}
      enumOptions={options}
      optionOrder={dimensionMeta.optionOrder}
      initial={currentSelected}
      formatOption={formatOption}
      onChangeSubmit={handleSubmit}
      description={
        dimensionMeta.descriptionKey ? host.translate(dimensionMeta.descriptionKey) : undefined
      }
      multiple={!dimensionMeta.singular}
      isLoading={isLoading}
      errorMessage={errorMessage}
    />
  );
};

const SduiFilterTriggerControl: FC<{
  readonly node: AnalyticsSduiFilterTriggerNode;
}> = ({ node }) => {
  const sdui = useAnalyticsSduiContext();
  const { setFilters } = useAnalyticsSurfaceState();
  const [drawerOpen, setDrawerOpen] = useState(false);
  // Apply emits each changed choice synchronously before closing. Commit the whole
  // drawer once so two filters don't push competing updates to the same URL.
  const submitted = useRef(new Map<string, string[]>());
  const collectChoice = useCallback((dimension: string, values: string[]) => {
    submitted.current.set(dimension, values);
  }, []);
  const handleClose = useCallback(() => {
    const changes = [...submitted.current];
    submitted.current.clear();
    if (changes.length) {
      setFilters((previous) =>
        changes.reduce(
          (current, [dimension, values]) => updateCoreFilterValues(current, dimension, values),
          previous,
        ),
      );
    }
    setDrawerOpen(false);
  }, [setFilters]);

  const drawerDimensions = useMemo(
    () => getSduiPickerDimensions(node.dimensionIds, sdui.dimensions).filter((d) => d.isFilterable),
    [node.dimensionIds, sdui.dimensions],
  );

  const triggerText = sdui.resolveText(
    node.buttonLabel ?? { key: 'Action.FilterBy', namespace: ANALYTICS_TRANSLATION_NAMESPACE },
  );
  const drawerTitle =
    sdui.resolveText(
      node.drawerTitle ?? {
        key: 'Description.FilterDrawer.FilterByCategory',
        namespace: ANALYTICS_TRANSLATION_NAMESPACE,
      },
    ) ?? '';

  const handleResetAll = useCallback(() => {
    setFilters((previous) => previous.filter((f) => !node.dimensionIds.includes(f.dimension)));
    setDrawerOpen(false);
  }, [node.dimensionIds, setFilters]);

  if (drawerDimensions.length === 0) {
    return null;
  }

  return (
    <span className='[display:contents]'>
      <Button variant='Standard' size='Medium' onClick={() => setDrawerOpen(true)}>
        {triggerText}
      </Button>
      <AnalyticsFilterDrawer
        title={drawerTitle}
        open={drawerOpen}
        onClose={handleClose}
        onResetAll={handleResetAll}>
        <div className='flex flex-col gap-large'>
          {drawerDimensions.map((dim) => (
            <SduiDynamicOrEnumFilterChoice
              key={dim.id}
              dimensionMeta={dim}
              onSubmit={collectChoice}
              isFreeText={node.freeTextDimensionIds?.includes(dim.id)}
            />
          ))}
        </div>
      </AnalyticsFilterDrawer>
    </span>
  );
};

// Matches legacy Creator Hub control-bar selector widths so labels and menu descriptions have room.
const CONTROL_BAR_SELECTOR_CLASS = 'width-[150px] small:width-[220px]';
const CONTROL_BAR_MIN_MENU_WIDTH_PX = 220;
const CONTROL_BAR_MENU_PROPS = {
  className: CONTROL_BAR_SELECTOR_CLASS,
  minMenuWidth: CONTROL_BAR_MIN_MENU_WIDTH_PX,
};

const SduiGranularityControlRenderer: FC<{
  readonly node: AnalyticsSduiGranularityControlNode;
}> = ({ node }) => {
  const sdui = useAnalyticsSduiContext();
  const surface = useAnalyticsSurfaceState();

  const targetMetricIds = node.metricIds ?? sdui.scopedMetricIds;
  const metricsMeta = useMemo(
    () =>
      targetMetricIds
        .map((id) => sdui.metrics[id])
        .filter((m): m is MetricMetadata => m !== undefined),
    [sdui.metrics, targetMetricIds],
  );

  const options = useMemo(
    () =>
      getPageGranularityOptionsFromMeta({
        metricsMeta,
        startDate: surface.startDate,
        endDate: surface.endDate,
        breakdown: surface.breakdown,
        // oxlint-disable-next-line typescript/no-unnecessary-boolean-literal-compare -- wire dictionaries can omit dimensions referenced by a control.
        isDurationBucketDimension: (id) => sdui.dimensions[id]?.isDurationBucket === true,
        configOptions: node.granularityOptions,
        configConstraints: node.constraints,
        needsBreakdownMessageKey: NEEDS_BREAKDOWN_FOR_BAR_CHART_DESCRIPTOR,
      }),
    [
      metricsMeta,
      node.granularityOptions,
      node.constraints,
      sdui.dimensions,
      surface.breakdown,
      surface.endDate,
      surface.startDate,
    ],
  );

  return <AnalyticsSurfaceGranularityControl options={options} {...CONTROL_BAR_MENU_PROPS} />;
};

const AnalyticsSduiControlRenderer: FC<{
  readonly node: AnalyticsSduiControlNode;
}> = ({ node }) => {
  const sdui = useAnalyticsSduiContext();
  switch (node.type) {
    case 'DateRangeControl':
      return (
        <AnalyticsSurfaceDateRangeControl
          label={sdui.resolveText(node.label)}
          dateRangeOptions={node.dateRangeOptions}
          className={CONTROL_BAR_SELECTOR_CLASS}
        />
      );
    case 'GranularityControl':
      return <SduiGranularityControlRenderer node={node} />;
    case 'BreakdownControl': {
      const effectiveIds =
        node.dimensionIds ??
        Object.keys(sdui.dimensions).filter((id) =>
          sdui.scopedMetricIds.some((mId) => sdui.metrics[mId]?.supportedDimensions.includes(id)),
        );
      const dimensions = getSduiPickerDimensions(effectiveIds, sdui.dimensions);
      return (
        <AnalyticsSurfaceBreakdownControl dimensions={dimensions} {...CONTROL_BAR_MENU_PROPS} />
      );
    }
    case 'AnnotationsControl':
      return <AnalyticsSurfaceAnnotationsControl {...CONTROL_BAR_MENU_PROPS} />;
    case 'FilterTrigger':
      return <SduiFilterTriggerControl node={node} />;
    default: {
      const exhaustiveCheck: never = node;
      throw new Error(`Unhandled SDUI control node: ${String(exhaustiveCheck)}`);
    }
  }
};

const SduiFilterChipsRenderer: FC<{
  readonly node: AnalyticsSduiFilterChipsNode;
}> = ({ node }) => {
  const sdui = useAnalyticsSduiContext();
  const drawerDimensions = useMemo(
    () => getSduiPickerDimensions(node.dimensionIds, sdui.dimensions).filter((d) => d.isFilterable),
    [node.dimensionIds, sdui.dimensions],
  );

  return (
    <AnalyticsSurfaceFilterChips
      drawerDimensions={drawerDimensions}
      dimensionsShownElsewhere={node.dimensionsShownElsewhere}
      allKnownDimensions={sdui.dimensions}
    />
  );
};

const renderControlBarProps = (controlBar: AnalyticsSduiControlBarNode) => ({
  leftSideControls: controlBar.leftControls?.map((ctrl, idx) => (
    <AnalyticsSduiControlRenderer key={ctrl.id ?? `${ctrl.type}-${idx}`} node={ctrl} />
  )),
  rightSideControls: controlBar.rightControls?.map((ctrl, idx) => (
    <AnalyticsSduiControlRenderer key={ctrl.id ?? `${ctrl.type}-${idx}`} node={ctrl} />
  )),
  row2Controls: controlBar.row2Controls?.map((ctrl, idx) => (
    <AnalyticsSduiControlRenderer key={ctrl.id ?? `${ctrl.type}-${idx}`} node={ctrl} />
  )),
  filterChips: controlBar.filterChips ? (
    <SduiFilterChipsRenderer node={controlBar.filterChips} />
  ) : undefined,
});

const EMPTY_QUERY_FILTERS: readonly CoreQueryFilter[] = [];

const SduiChartRenderer: FC<{
  readonly node: AnalyticsSduiChartNode;
}> = ({ node }) => {
  const sdui = useAnalyticsSduiContext();
  const { context, override, comparison, annotations } = useExecutionContext();
  const metricMeta = sdui.metrics[node.metricId];
  const {
    overrides,
    additionalFilters,
    fixedBreakdown,
    disableSurfaceBreakdown,
    secondaryMetricId,
    secondaryOverrides,
    useSecondaryYAxis,
  } = node;
  const effective = useMemo(
    () =>
      metricMeta &&
      resolveEffectiveMetricQuery(metricMeta, context, {
        overrides,
        additionalFilters,
        fixedBreakdown,
        disableSurfaceBreakdown,
      }),
    [metricMeta, context, overrides, additionalFilters, fixedBreakdown, disableSurfaceBreakdown],
  );
  const secondary = secondaryMetricId ? sdui.metrics[secondaryMetricId] : undefined;
  const computedSecondary = secondaryMetricId
    ? sdui.computedMetrics?.[secondaryMetricId]
    : undefined;
  const secondarySpec = useMemo<CoreAdditionalMetricSpec | undefined>(() => {
    if (!secondary) {
      return undefined;
    }
    // Both series start from the surface, never from each other's resolved query.
    const query = resolveEffectiveMetricQuery(secondary, context, {
      overrides: secondaryOverrides,
      disableSurfaceBreakdown,
    });
    return {
      ...query,
      filter: query.filter ?? EMPTY_QUERY_FILTERS,
      metricMeta: secondary,
      computedMetric: computedSecondary,
      useSecondaryYAxis,
    };
  }, [
    secondary,
    context,
    secondaryOverrides,
    disableSurfaceBreakdown,
    computedSecondary,
    useSecondaryYAxis,
  ]);
  const bounds = context.timeAxisBounds;
  const xAxisBounds = useMemo<[number, number] | undefined>(
    () =>
      bounds && bounds !== 'disabled' ? [bounds[0].getTime(), bounds[1].getTime()] : undefined,
    [bounds],
  );
  if (!metricMeta || !effective) {
    return (
      <AnalyticsChartPlaceholder
        titleLabel={sdui.resolveText(node.titleOverride) ?? node.metricId}
        state='no-data'
      />
    );
  }
  const shared = {
    ...effective,
    chartKey: node.chartKey,
    resource: sdui.resource,
    metricMeta,
    metricMetaById: sdui.metrics,
    computedMetric: sdui.computedMetrics?.[node.metricId],
    dimensionMetaById: sdui.dimensions,
    summaryTypes: node.summaryTypes,
    fetchComparison:
      !node.disableComparison && comparison.enabled
        ? { ...comparison, granularity: effective.granularity }
        : undefined,
    titleOverride: sdui.resolveText(
      node.titleByGranularity?.[effective.granularity] ?? node.titleOverride,
    ),
    tooltipOverride: sdui.resolveText(
      node.tooltipByGranularity?.[effective.granularity] ?? node.tooltipOverride,
    ),
    subtitleLabel: sdui.resolveText(node.subtitle),
    chartControl: override?.chartControl,
    onSelectChartRegion: override?.onSelectChartRegion,
    height: node.height,
  };
  const type =
    node.chartType ??
    (node.secondaryMetricId
      ? CoreAnalyticsChartType.MultiMetricSpline
      : CoreAnalyticsChartType.Spline);
  if (node.secondaryMetricId && type !== CoreAnalyticsChartType.MultiMetricSpline) {
    throw new Error('Secondary metrics require a multi-metric spline chart');
  }
  if (type !== CoreAnalyticsChartType.Spline && type !== CoreAnalyticsChartType.MultiMetricSpline) {
    return <AnalyticsChart {...shared} chartType={type} />;
  }
  const quotaId = node.quotaOverlay?.type === 'Metric' ? node.quotaOverlay.metricId : undefined;
  if (quotaId && sdui.metrics[quotaId]) {
    requireNumericSduiMetric(sdui.metrics[quotaId]);
  }
  const overlays = {
    constantBand: node.constantBand,
    quotaOverlay: node.quotaOverlay,
    benchmarkOverlay: node.benchmarkOverlay,
    enabledAnnotationIds: node.enabledAnnotationIds ?? annotations,
    xAxisBounds,
  };
  if (type === CoreAnalyticsChartType.MultiMetricSpline) {
    if (!secondarySpec) {
      throw new Error('SDUI multi-metric charts require secondary metric metadata');
    }
    return (
      <AnalyticsChart
        {...shared}
        {...overlays}
        chartType={type}
        secondaryMetricSpec={secondarySpec}
      />
    );
  }
  return <AnalyticsChart {...shared} {...overlays} chartType={type} />;
};

const SduiChartPlaceholderRenderer: FC<{
  readonly node: AnalyticsSduiChartPlaceholderNode;
}> = ({ node }) => {
  const sdui = useAnalyticsSduiContext();
  return (
    <AnalyticsChartPlaceholder
      titleLabel={sdui.resolveText(node.title) ?? ''}
      titleTooltipLabel={sdui.resolveText(node.tooltip)}
      state={node.state}
      noDataDescription={sdui.resolveText(node.noDataDescription)}
      chartHeight={node.height}
    />
  );
};

const SduiTimeComparatorChartRenderer: FC<{
  readonly node: AnalyticsSduiTimeComparatorChartNode;
}> = ({ node }) => {
  const sdui = useAnalyticsSduiContext();
  const surface = useAnalyticsSurfaceState();
  const subcontextOverride = useContext(SduiSubcontextOverrideContext);
  const metricMeta = sdui.metrics[node.metricId];

  const labeledTimeSpecs = useMemo(
    () => resolveTimeWindows(node.labeledTimeSpecs, sdui.resolveText),
    [node.labeledTimeSpecs, sdui.resolveText],
  );

  if (!metricMeta) {
    return null;
  }

  const baseGranularity =
    node.granularity ?? subcontextOverride?.context.granularity ?? surface.granularity;
  const firstWindow = labeledTimeSpecs[0];
  const effectiveGranularity = resolveAllowedGranularity(
    metricMeta,
    firstWindow?.startTime ?? surface.startDate,
    firstWindow?.endTime ?? surface.endDate,
    baseGranularity,
  );
  const baseFilters = subcontextOverride ? subcontextOverride.context.filter : surface.queryFilters;

  return (
    <AnalyticsTimeComparatorColumnChart
      resource={sdui.resource}
      metricMeta={metricMeta}
      dimensionMetaById={sdui.dimensions}
      labeledTimeSpecs={labeledTimeSpecs}
      granularity={effectiveGranularity}
      filter={mergeFilters(supportedMetricFilters(metricMeta, baseFilters), node.additionalFilters)}
      titleLabel={sdui.resolveText(node.titleOverride)}
      titleTooltipLabel={sdui.resolveText(node.tooltipOverride)}
      chartHeight={node.height}
    />
  );
};

const SduiTabbedTimeComparatorChartRenderer: FC<{
  readonly node: AnalyticsSduiTabbedTimeComparatorChartNode;
}> = ({ node }) => {
  const sdui = useAnalyticsSduiContext();
  const surface = useAnalyticsSurfaceState();
  const subcontextOverride = useContext(SduiSubcontextOverrideContext);

  const baseGranularity = subcontextOverride?.context.granularity ?? surface.granularity;
  const baseFilters = subcontextOverride ? subcontextOverride.context.filter : surface.queryFilters;

  const tabs = useMemo<CoreTabbedTimeComparatorTabSpec[]>(
    () =>
      node.tabs.flatMap((tab) => {
        const metricMeta = sdui.metrics[tab.metricId];
        if (!metricMeta) {
          return [];
        }
        const windows = resolveTimeWindows(tab.labeledTimeSpecs, sdui.resolveText);
        const effectiveGranularity = resolveAllowedGranularity(
          metricMeta,
          windows[0]?.startTime ?? surface.startDate,
          windows[0]?.endTime ?? surface.endDate,
          tab.granularity ?? baseGranularity,
        );
        return [
          {
            key: tab.key,
            label: sdui.resolveText(tab.label) ?? tab.key,
            resource: sdui.resource,
            metricMeta,
            dimensionMetaById: sdui.dimensions,
            labeledTimeSpecs: windows,
            granularity: effectiveGranularity,
            filter: mergeFilters(
              supportedMetricFilters(metricMeta, baseFilters),
              tab.additionalFilters,
            ),
            chartHeight: tab.height,
          },
        ];
      }),
    [baseFilters, baseGranularity, node.tabs, sdui, surface.endDate, surface.startDate],
  );

  if (tabs.length === 0) {
    return null;
  }

  return (
    <AnalyticsTabbedTimeComparatorCharts
      titleLabel={sdui.resolveText(node.title) ?? ''}
      titleTooltipLabel={sdui.resolveText(node.tooltip)}
      tabs={tabs}
    />
  );
};

const SduiTabbedChartRenderer: FC<{
  readonly node: AnalyticsSduiTabbedChartNode;
}> = ({ node }) => {
  const sdui = useAnalyticsSduiContext();
  const { context, override, comparison, annotations } = useExecutionContext();
  const resolvedTabs = useMemo<CoreChartTabSpec[]>(
    () =>
      node.tabs.flatMap((tab) => {
        const metricMeta = sdui.metrics[tab.metricId];
        if (!metricMeta) {
          return [];
        }
        const effective = resolveEffectiveMetricQuery(metricMeta, context, {
          overrides: tab.overrides,
          fixedBreakdown: tab.fixedBreakdown,
          disableSurfaceBreakdown: node.disableSurfaceBreakdown,
          additionalFilters: mergeFilters(node.additionalFilters, tab.filter),
        });
        return [
          {
            key: tab.key,
            chartKey: tab.chartKey,
            metricMeta,
            effectiveQuery: effective,
            labelOverride: sdui.resolveText(
              tab.titleByGranularity?.[effective.granularity] ?? tab.labelOverride,
            ),
            tooltipOverride: sdui.resolveText(
              tab.tooltipByGranularity?.[effective.granularity] ?? tab.tooltipOverride,
            ),
            chartType: tab.chartType,
            tabSummaryType: tab.tabSummaryType,
          },
        ];
      }),
    [context, node, sdui],
  );
  if (!resolvedTabs.length) {
    return null;
  }
  return (
    <AnalyticsTabbedChart
      resource={sdui.resource}
      tabs={resolvedTabs}
      enabledAnnotationIds={annotations}
      dimensionMetaById={sdui.dimensions}
      timeSpec={context.timeSpec}
      granularity={context.granularity}
      fetchComparison={
        !node.disableComparison && comparison.enabled
          ? { ...comparison, granularity: context.granularity }
          : undefined
      }
      titleLabel={sdui.resolveText(node.title)}
      titleTooltipLabel={sdui.resolveText(node.tooltip)}
      defaultActiveTabKey={node.defaultActiveTabKey}
      chartControl={override?.chartControl}
      height={node.height}
    />
  );
};

const SduiTableRenderer: FC<{
  readonly node: Omit<AnalyticsSduiTableNode, 'type'>;
}> = ({ node }) => {
  const sdui = useAnalyticsSduiContext();
  const { context, override } = useExecutionContext();
  const metricMeta = sdui.metrics[node.metricId];
  if (!metricMeta) {
    return (
      <AnalyticsChartPlaceholder
        titleLabel={sdui.resolveText(node.titleOverride) ?? node.metricId}
        state='no-data'
      />
    );
  }
  const effective = resolveEffectiveMetricQuery(metricMeta, context, {
    ...node,
    fixedBreakdown: node.breakdownDimensionIds,
  });
  return (
    <AnalyticsTable
      {...effective}
      resource={sdui.resource}
      metricMeta={metricMeta}
      dimensionMetaById={sdui.dimensions}
      titleOverride={sdui.resolveText(node.titleOverride)}
      tooltipOverride={sdui.resolveText(node.tooltipOverride)}
      subtitleLabel={sdui.resolveText(node.subtitle)}
      summaryType={node.summaryType}
      chartControl={override?.chartControl}
      pageSize={node.pageSize}
    />
  );
};

const SduiTabbedTableRenderer: FC<{
  readonly node: AnalyticsSduiTabbedTableNode;
}> = ({ node }) => {
  const sdui = useAnalyticsSduiContext();
  const subcontextOverride = useContext(SduiSubcontextOverrideContext);

  const shellTabs = useMemo<CoreTabbedTableTabItem<Omit<AnalyticsSduiTableNode, 'type'>>[]>(
    () =>
      node.tabs.map((tab) => {
        const warningText = sdui.resolveText(tab.footerWarning);
        return {
          key: tab.key,
          label: sdui.resolveText(tab.label) ?? tab.key,
          footerWarning: warningText ? (
            <span className='text-caption-large content-muted'>{warningText}</span>
          ) : undefined,
          table: tab.table,
          control: tab.control
            ? {
                key: tab.control.key,
                label: sdui.resolveText(tab.control.label) ?? tab.control.key,
                defaultOptionKey: tab.control.defaultOptionKey,
                options: tab.control.options.map((opt) => ({
                  key: opt.key,
                  label: sdui.resolveText(opt.label) ?? opt.key,
                  config: opt.table,
                })),
              }
            : undefined,
        };
      }),
    [node.tabs, sdui],
  );

  return (
    <AnalyticsTabbedTableShell
      title={sdui.resolveText(node.title) ?? ''}
      tooltip={sdui.resolveText(node.tooltip)}
      tabs={shellTabs}
      defaultActiveTabKey={node.defaultActiveTabKey}
      chartControl={subcontextOverride?.chartControl}
      renderTable={(tableSpec) => <SduiTableRenderer node={tableSpec} />}
    />
  );
};

const SduiSummaryCardRenderer: FC<{
  readonly node: AnalyticsSduiSummaryCardNode;
}> = ({ node }) => {
  const sdui = useAnalyticsSduiContext();
  const { context } = useExecutionContext();
  const metricMeta = sdui.metrics[node.metricId];
  if (!metricMeta) {
    return null;
  }
  const effective = resolveEffectiveMetricQuery(metricMeta, context, node);
  const common = {
    ...effective,
    resource: sdui.resource,
    metricMeta,
    dimensionMetaById: sdui.dimensions,
    fullWidth: node.fullWidth,
    labelOverride: sdui.resolveText(node.labelOverride),
    tooltipOverride: sdui.resolveText(node.tooltipOverride),
  };
  switch (node.cardType) {
    case 'Item':
      return (
        <AnalyticsSummaryCardByType
          {...common}
          cardType='Item'
          itemDimensionId={node.itemDimensionId}
          summaryType={node.summaryType}
        />
      );
    case 'TopBreakdown':
      return (
        <AnalyticsSummaryCardByType
          {...common}
          cardType='TopBreakdown'
          breakdownDimensionId={node.breakdownDimensionId}
        />
      );
    case 'Metric':
    case undefined:
      return (
        <AnalyticsSummaryCardByType
          {...common}
          cardType='Metric'
          summaryType={node.summaryType}
          subtitle={sdui.resolveText(node.subtitle)}
          truncateLabelWithTooltip={node.truncateLabelWithTooltip}
          showComparisonChip={node.showComparisonChip}
          unavailableValue={node.unavailableValue}
        />
      );
    default: {
      const exhaustive: never = node;
      throw new Error(`Unknown summary card ${String(exhaustive)}`);
    }
  }
};

const SduiSummaryItemRenderer: FC<{
  readonly node: AnalyticsSduiSummaryItemNode;
}> = ({ node }) => {
  const sdui = useAnalyticsSduiContext();
  const { context } = useExecutionContext();
  const metricMeta = sdui.metrics[node.metricId];
  if (!metricMeta) {
    return null;
  }
  const {
    timeSpec,
    granularity: effectiveGranularity,
    filter: effectiveFilters,
    limit,
  } = resolveEffectiveMetricQuery(metricMeta, context, node);

  return (
    <AnalyticsMetricSummaryItem
      resource={sdui.resource}
      metricMeta={metricMeta}
      dimensionMetaById={sdui.dimensions}
      timeSpec={timeSpec}
      granularity={effectiveGranularity}
      filter={effectiveFilters}
      limit={limit}
      summaryType={node.summaryType ?? { type: CoreChartSummaryType.Average }}
      label={sdui.resolveText(node.labelOverride)}
      showComparisonChip={node.showComparisonChip}
      variant={node.variant}
    />
  );
};

const SduiSpecialLayoutRenderer: FC<{
  readonly node: AnalyticsSduiSpecialLayoutNode;
}> = ({ node }) => {
  const sdui = useAnalyticsSduiContext();

  const spec = useMemo<CoreSpecialLayoutSpec<AnalyticsSduiNode>>(() => {
    switch (node.layoutType) {
      case CoreSpecialLayoutType.VerticalPriorityLayout:
        return {
          type: CoreSpecialLayoutType.VerticalPriorityLayout,
          firstColumn: node.firstColumn,
          secondColumn: node.secondColumn,
        };
      case CoreSpecialLayoutType.FullWidthLayout:
        return {
          type: CoreSpecialLayoutType.FullWidthLayout,
          items: node.items,
        };
      case CoreSpecialLayoutType.RowLayout:
        return {
          type: CoreSpecialLayoutType.RowLayout,
          items: node.items,
        };
      case CoreSpecialLayoutType.TwoPerRowLayout:
        return {
          type: CoreSpecialLayoutType.TwoPerRowLayout,
          items: node.items,
          stackOnCompact: node.stackOnCompact,
        };
      case CoreSpecialLayoutType.DropdownSelectorLayout:
        return {
          type: CoreSpecialLayoutType.DropdownSelectorLayout,
          id: node.id,
          label: sdui.resolveText(node.label) ?? '',
          items: node.items.map((item) => ({
            key: item.key,
            label: sdui.resolveText(item.label) ?? item.key,
            value: item.child,
          })),
        };
      case CoreSpecialLayoutType.SectionTitle:
        return {
          type: CoreSpecialLayoutType.SectionTitle,
          id: node.id,
          title: sdui.resolveText(node.title) ?? '',
          tooltip: sdui.resolveText(node.tooltip),
          subtitle: sdui.resolveText(node.subtitle),
        };
      default: {
        const exhaustiveCheck: never = node;
        throw new Error(`Unsupported SDUI special layout: ${String(exhaustiveCheck)}`);
      }
    }
  }, [node, sdui]);

  return (
    <AnalyticsSpecialLayout
      spec={spec}
      getItemKey={(child, idx) => child.id ?? `${child.type}-${idx}`}
      renderItem={(child) => <AnalyticsSduiNodeRenderer node={child} />}
    />
  );
};

const SduiControlledSubcontextRenderer: FC<{
  readonly node: AnalyticsSduiControlledSubcontextNode;
}> = ({ node }) => {
  const { context: baseContext, override: parentOverride } = useExecutionContext();
  if (node.subcontextType === 'TimeRangeOverride') {
    return (
      <AnalyticsTimeRangeSubcontext
        baseContext={baseContext}
        mode={node.mode ?? CoreTimeRangeSubcontextMode.DateRangeDropdown}
        dateRangeOptions={node.dateRangeOptions}
        defaultDateRangeType={node.defaultDateRangeType}
        granularityByDateRangeOverride={node.granularityByDateRangeOverride}
        onSelectChartRegion={parentOverride?.onSelectChartRegion}
        renderBody={({ context, chartControl, onSelectChartRegion }) => (
          <SduiSubcontextOverrideProvider
            context={context}
            chartControl={chartControl}
            onSelectChartRegion={onSelectChartRegion}>
            <AnalyticsSduiNodeRenderer node={node.body} />
          </SduiSubcontextOverrideProvider>
        )}
      />
    );
  }

  if (node.subcontextType !== 'DimensionFilterAndBreakdownOverride') {
    const exhaustive: never = node;
    throw new Error(`Unknown subcontext ${String(exhaustive)}`);
  }
  return (
    <DimensionControlList
      controls={node.controls}
      context={baseContext}
      resolved={[]}
      index={0}
      render={(controls) => (
        <AnalyticsDimensionSubcontext
          baseContext={baseContext}
          controls={controls}
          onSelectChartRegion={parentOverride?.onSelectChartRegion}
          renderBody={(props) => (
            <SduiSubcontextOverrideProvider {...props}>
              <AnalyticsSduiNodeRenderer node={node.body} />
            </SduiSubcontextOverrideProvider>
          )}
        />
      )}
    />
  );
};

type DimensionControlListProps = {
  readonly controls: readonly AnalyticsSduiDimensionSubcontextControlSpec[];
  readonly context: CoreSubcontextExecutionContext;
  readonly resolved: readonly CoreDimensionSubcontextControlSpec[];
  readonly index: number;
  readonly render: (controls: readonly CoreDimensionSubcontextControlSpec[]) => ReactNode;
};
// Each query is owned by a keyed component, not a hook in a variable-length loop.
const DimensionControlList: FC<DimensionControlListProps> = (props) => {
  const sdui = useAnalyticsSduiContext();
  const control = props.controls[props.index];
  if (!control) {
    return props.render(props.resolved);
  }
  const dimension = sdui.dimensions[control.filterDimensionId];
  if (!dimension) {
    return <DimensionControlList {...props} index={props.index + 1} />;
  }
  // Unlike an optional picker entry, a subcontext declares the query semantics of its body.
  // Dropping a ranked filter/breakdown here would show a different population.
  const rankedId = [
    dimension.id,
    ...control.breakdownDimensionIds,
    ...(control.unfilteredBreakdownDimensionIds ?? []),
  ].find((id) => isSduiRankedDimension(sdui.dimensions[id]));
  if (rankedId) {
    throw new Error(`SDUI subcontext dimension ${rankedId} requires a Top-N query planner.`);
  }
  return (
    <DimensionControlChoice key={dimension.id} {...props} control={control} dimension={dimension} />
  );
};
const DimensionControlChoice: FC<
  DimensionControlListProps & {
    readonly control: AnalyticsSduiDimensionSubcontextControlSpec;
    readonly dimension: DimensionMetadata;
  }
> = ({ control, dimension, ...props }) => {
  const sdui = useAnalyticsSduiContext();
  const { displayMap, isLoading, errorMessage } = useDimensionChoices(dimension, props.context);
  const denied = getUnsupportedDimensionFilterValues(dimension);
  const spec = {
    isLoading,
    errorMessage,
    filterDimension: dimension.id,
    label: sdui.resolveText(control.label ?? dimension.name) ?? dimension.id,
    multiple: control.multiple,
    options: Array.from(displayMap, ([value, label]) => ({ value, label })),
    defaultSelectedValues: control.defaultSelectedValues?.filter((v) => !denied.has(v)),
    pinnedValues: control.pinnedValues?.filter((v) => !denied.has(v)),
    breakdownDimensions: control.breakdownDimensionIds,
    unfilteredBreakdownDimensions: control.unfilteredBreakdownDimensionIds,
    filterSummaryToDefaultValue: control.filterSummaryToDefaultValue,
  };
  return (
    <DimensionControlList {...props} resolved={[...props.resolved, spec]} index={props.index + 1} />
  );
};

const SduiSurfaceLayoutRenderer: FC<{
  readonly node: AnalyticsSduiSurfaceLayoutNode;
}> = ({ node }) => {
  const sdui = useAnalyticsSduiContext();
  const [selectedTabId, setSelectedTabId] = useState<string>(
    () => node.defaultTabId ?? node.tabs?.[0]?.id ?? '',
  );

  const tabItems = useMemo<CoreSurfaceTabItem[] | undefined>(
    () =>
      node.tabs?.map((tab) => ({
        id: tab.id,
        label: sdui.resolveText(tab.label) ?? tab.id,
      })),
    [node.tabs, sdui],
  );

  const activeTab = useMemo(() => {
    if (!node.tabs || node.tabs.length === 0) {
      return undefined;
    }
    return node.tabs.find((tab) => tab.id === selectedTabId) ?? node.tabs[0];
  }, [node.tabs, selectedTabId]);

  const controlBarProps = node.controlBar ? renderControlBarProps(node.controlBar) : undefined;

  return (
    <AnalyticsSurfaceLayout
      title={sdui.resolveText(node.title)}
      description={
        node.description && node.descriptionLinks ? (
          <SduiDescription
            text={node.description}
            links={node.descriptionLinks}
            underline={node.descriptionLinkUnderline}
          />
        ) : (
          sdui.resolveText(node.description)
        )
      }
      tabs={tabItems}
      activeTabId={activeTab?.id}
      onTabChange={setSelectedTabId}
      controlBarProps={controlBarProps}>
      <div className='flex flex-col gap-large width-full min-width-0'>
        {activeTab ? (
          <AnalyticsSduiNodeRenderer key={activeTab.id} node={activeTab.content} />
        ) : null}
        {node.children?.map((child, idx) => (
          <AnalyticsSduiNodeRenderer key={child.id ?? `${child.type}-${idx}`} node={child} />
        ))}
      </div>
    </AnalyticsSurfaceLayout>
  );
};

const SduiGroupScopeRenderer: FC<{ readonly node: AnalyticsSduiGroupScopeNode }> = ({ node }) => {
  const childMetricIds = useMemo(
    () =>
      Array.from(
        new Set(node.children.flatMap((child) => collectMetricIdsFromSduiNode(child, false))),
      ),
    [node.children],
  );
  return (
    <AnalyticsSduiGroupScope scope={node.scope} scopedMetricIds={childMetricIds}>
      <div className='flex flex-col gap-large width-full min-width-0'>
        {node.children.map((child, idx) => (
          <AnalyticsSduiNodeRenderer key={child.id ?? `${child.type}-${idx}`} node={child} />
        ))}
      </div>
    </AnalyticsSduiGroupScope>
  );
};

export const AnalyticsSduiNodeRenderer: FC<{
  readonly node: AnalyticsSduiNode;
}> = ({ node }) => {
  const sdui = useAnalyticsSduiContext();

  switch (node.type) {
    case 'SurfaceLayout':
      return <SduiSurfaceLayoutRenderer node={node} />;
    case 'GroupScope':
      return <SduiGroupScopeRenderer node={node} />;
    case 'ControlBar':
      return <AnalyticsControlBar {...renderControlBarProps(node)} />;
    case 'FilterChips':
      return <SduiFilterChipsRenderer node={node} />;
    case 'SectionHeader':
      return (
        <AnalyticsSectionHeader
          id={node.id}
          title={sdui.resolveText(node.title) ?? ''}
          tooltip={sdui.resolveText(node.tooltip)}
          subtitle={sdui.resolveText(node.subtitle)}
        />
      );
    case 'ChartGrid':
      return (
        <AnalyticsChartGrid>
          {node.items.map((item, idx) => (
            <AnalyticsChartGridItem key={item.id ?? `grid-item-${idx}`} colSpan={item.colSpan}>
              <AnalyticsSduiNodeRenderer node={item.child} />
            </AnalyticsChartGridItem>
          ))}
        </AnalyticsChartGrid>
      );
    case 'SpecialLayout':
      return <SduiSpecialLayoutRenderer node={node} />;
    case 'ControlledSubcontext':
      return <SduiControlledSubcontextRenderer node={node} />;
    case 'Chart':
      return <SduiChartRenderer node={node} />;
    case 'ChartPlaceholder':
      return <SduiChartPlaceholderRenderer node={node} />;
    case 'TimeComparatorChart':
      return <SduiTimeComparatorChartRenderer node={node} />;
    case 'TabbedTimeComparatorChart':
      return <SduiTabbedTimeComparatorChartRenderer node={node} />;
    case 'TabbedChart':
      return <SduiTabbedChartRenderer node={node} />;
    case 'Table':
      return <SduiTableRenderer node={node} />;
    case 'TabbedTable':
      return <SduiTabbedTableRenderer node={node} />;
    case 'SummaryCard':
      return <SduiSummaryCardRenderer node={node} />;
    case 'SummaryItem':
      return <SduiSummaryItemRenderer node={node} />;
    case 'Custom': {
      const Renderer = Object.hasOwn(sdui.customNodeRenderers ?? {}, node.componentKey)
        ? sdui.customNodeRenderers?.[node.componentKey]
        : undefined;
      return Renderer ? (
        <Renderer
          node={node}
          resource={sdui.resource}
          operations={sdui.operations}
          executeOperation={sdui.executeOperation}
        />
      ) : null;
    }
    default: {
      const exhaustiveCheck: never = node;
      throw new Error(`Unhandled SDUI node type: ${String(exhaustiveCheck)}`);
    }
  }
};

type RenderOptions = {
  /** Override the template provider's heading policy for this render only. */
  readonly hidePageTitle?: boolean;
  readonly computedMetrics?: Readonly<Record<string, CoreComputedMetricSpec>>;
  readonly customNodeRenderers?: AnalyticsSduiCustomRendererMap;
  /**
   * Optional executor for auxiliary non-RAQI REST operations declared beside
   * `tree` in the Template Management envelope (e.g., top developer product
   * catalogs, eligibility checks, or alert mutations). RAQI and ACE DAG
   * analytics queries continue to use the host's raw gateway API or prebuilt client.
   */
  readonly executeOperation?: AnalyticsSduiExecuteOperation;
};

type DocumentProps = RenderOptions & {
  readonly templateKey?: never;
  readonly document: AnalyticsSduiDocument;
  readonly resource: AnalyticsChartResource;
};

type TemplateProps = RenderOptions & {
  readonly templateKey: string;
  readonly document?: never;
  readonly resource?: never;
  /** Pure host hook for adding trusted nodes after validation, without changing the shared response. */
  readonly extendDocument?: (document: AnalyticsSduiDocument) => AnalyticsSduiDocument;
};

const AnalyticsDocument: FC<
  DocumentProps & {
    readonly fromTemplate?: boolean;
    readonly extendDocument?: TemplateProps['extendDocument'];
  }
> = ({
  document: input,
  fromTemplate = false,
  extendDocument,
  hidePageTitle,
  computedMetrics,
  resource,
  customNodeRenderers,
  executeOperation,
}) => {
  // Run host extensions inside the template boundary, never in the shared query.
  const document = useMemo(
    () => (extendDocument ? extendDocument(input) : input),
    [extendDocument, input],
  );
  const root = useMemo(() => {
    if (
      hidePageTitle &&
      document.root.type === 'SurfaceLayout' &&
      document.root.title !== undefined
    ) {
      return { ...document.root, title: undefined };
    }
    return document.root;
  }, [document.root, hidePageTitle]);
  const dimensions = useMemo(
    () => readDocumentDimensions(document.dimensions),
    [document.dimensions],
  );
  const rootMetricIds = useMemo(() => {
    // Validate direct documents too, before mounting *any* query-enabled subtree.
    for (const id of collectMetricIdsFromSduiNode(document.root, true, (metricId, type) => {
      if (computedMetrics?.[metricId] && type !== 'Chart') {
        throw new Error(`Computed metric ${metricId} requires a Chart node, not ${type}`);
      }
    })) {
      const meta = document.metrics[id];
      if (meta) {
        requireNumericSduiMetric(meta);
      } else if (computedMetrics?.[id]) {
        throw new Error(`Missing SDUI presentation metadata for computed metric ${id}`);
      }
    }
    return collectMetricIdsFromSduiNode(document.root);
  }, [document.root, document.metrics, computedMetrics]);

  return (
    <AnalyticsSduiRootContextProvider
      key={JSON.stringify([resource.type, resource.id, document.identity ?? document.root.id])}
      fromTemplate={fromTemplate}
      resource={resource}
      metrics={document.metrics}
      computedMetrics={computedMetrics}
      dimensions={dimensions}
      scopedMetricIds={rootMetricIds}
      operations={document.operations}
      executeOperation={executeOperation}
      customNodeRenderers={customNodeRenderers}>
      <AnalyticsSduiGroupScope scope={document.rootScope} scopedMetricIds={rootMetricIds}>
        <AnalyticsSduiNodeRenderer node={root} />
      </AnalyticsSduiGroupScope>
    </AnalyticsSduiRootContextProvider>
  );
};

export type AnalyticsSDUIProps = DocumentProps | TemplateProps;

const AnalyticsTemplate: FC<TemplateProps> = ({ templateKey, hidePageTitle, ...extensions }) => {
  const { onError } = useAnalyticsHost();
  const {
    source,
    defaultHidePageTitle,
    document,
    documentKey,
    dataUpdatedAt,
    isPending,
    isFetching,
    refetch,
  } = useAnalyticsTemplate(templateKey);
  const { resource, refreshResource, Loading, LoadError } = source;
  // Retry a failed render on successful refresh even if Query reused the identical payload.
  const resetKeys = useMemo(
    () => [document, dataUpdatedAt, resource.type, resource.id],
    [document, dataUpdatedAt, resource.type, resource.id],
  );
  const retry = useCallback(() => {
    void refetch({ cancelRefetch: false });
  }, [refetch]);
  const reportRenderError = useCallback(() => {
    // A renderer exception can contain values from a private draft.
    onError?.(new Error('Analytics template render failed'), {
      scope: 'template',
      stage: 'render',
    });
  }, [onError]);

  if (resource.isLoading) {
    return <Loading />;
  }
  if (!(resource.id > 0)) {
    return <LoadError onRetry={refreshResource} />;
  }
  if (isPending) {
    return <Loading />;
  }
  const fallback = isFetching ? <Loading /> : <LoadError onRetry={retry} />;
  if (!document) {
    return fallback;
  }
  return (
    <ErrorBoundary
      key={documentKey}
      resetKeys={resetKeys}
      onError={reportRenderError}
      fallback={fallback}>
      <AnalyticsDocument
        {...extensions}
        document={document}
        resource={resource}
        hidePageTitle={hidePageTitle ?? defaultHidePageTitle}
        fromTemplate
      />
    </ErrorBoundary>
  );
};

/** Resolve a host-mapped template or render an already adapted document directly. */
export const AnalyticsSDUI: FC<AnalyticsSDUIProps> = (props) =>
  props.templateKey === undefined ? (
    <AnalyticsDocument {...props} />
  ) : (
    <AnalyticsTemplate {...props} />
  );

export default AnalyticsSDUI;
