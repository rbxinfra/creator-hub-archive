import type { FC } from 'react';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  RAQIV2Dimension,
  RAQIV2UIMetric,
  RAQIV2UIPseudoDimension,
  getSelectableGranularitiesForMetric,
  type RAQIV2DateRangeType,
  type TRAQIV2Dimension,
} from '@rbx/creator-analytics/configured';
import { IconButton, Tooltip, TooltipTrigger } from '@rbx/foundation-ui';
import { withTranslation, useTranslation } from '@rbx/intl';
import { makeStyles, useMediaQuery } from '@rbx/ui';
import type { FormattedText } from '@modules/analytics-translations/types';
import useTranslationWrapper from '@modules/analytics-translations/useTranslationWrapper';
import wellKnownAnalyticsTranslationNamespaces from '@modules/analytics-translations/wellKnownAnalyticsTranslationNamespaces';
import { translationKey } from '@modules/analytics-translations/wrapperFunctions';
import { ChartType } from '@modules/charts-generic/charts/types/ChartTypes';
import { StatusBanners } from '@modules/charts-generic/components/StatusBanner';
import { useAnalyticsCurrentDateRangeBundle } from '@modules/charts-generic/context/AnalyticsQueryDateRangeBundleContext';
import logAnalyticsError from '@modules/charts-generic/utils/logAnalyticsError';
import type { ChartResource as RAQIV2ChartResource } from '@modules/clients/analytics/analyticsRAQIShared';
import { AnnotationType } from '@modules/clients/analytics/annotations/annotations';
import AnalyticsAlertClientProvider from '@modules/experience-alerts/components/AnalyticsAlertClientProvider';
import { analyticsAlertControlPlaneClient } from '@modules/experience-alerts/constants/types';
import { buildConfiguratorPageTimeRangeOptions } from '@modules/experience-analytics-shared/chartConfigurator/buildConfiguratorPageTimeRangeOptions';
import {
  isChartConfiguratorSupportedChartType,
  type ChartConfiguratorChartType,
} from '@modules/experience-analytics-shared/chartConfigurator/ChartConfiguratorChartTypes';
import {
  getChartConfiguratorDimensions,
  getChartConfiguratorFilterOnlyDimensions,
  getChartConfiguratorSourceFilterDimensionsByMetric,
  getSharedChartConfiguratorDimensions,
  toSelectableBreakdownDimensions,
  withoutSupersededDimensions,
} from '@modules/experience-analytics-shared/chartConfigurator/ChartConfiguratorDimensions';
import type { TChartConfiguratorMetrics } from '@modules/experience-analytics-shared/chartConfigurator/chartConfiguratorMetricsConfig';
import {
  useComputedMetricValidationError,
  useComputedMetricFormulaLabel,
} from '@modules/experience-analytics-shared/chartConfigurator/computedMetricValidationStore';
import {
  ChartConfiguratorChartTypeOrder,
  deriveChartTypeAvailability,
  isChartTypeCompatibleWithGranularity,
  resolveGranularitySelection,
} from '@modules/experience-analytics-shared/chartConfigurator/controlledChartConfiguratorState';
import getSharedGranularityOptionsForMetrics from '@modules/experience-analytics-shared/chartConfigurator/getSharedGranularityOptionsForMetrics';
import isDurationChartMetric, {
  isDurationChartType,
} from '@modules/experience-analytics-shared/chartConfigurator/isDurationChartMetric';
import {
  getMetricForL7Smoothing,
  isPureL7SmoothingComputedMetric,
} from '@modules/experience-analytics-shared/chartConfigurator/l7MetricMapping';
import { useActiveMetricForQuery } from '@modules/experience-analytics-shared/chartConfigurator/useActiveMetricForQuery';
import ChartConfigurator from '@modules/experience-analytics-shared/components/chartConfigurator/ChartConfigurator';
import type { SourceFilterDimensionsByMetric } from '@modules/experience-analytics-shared/components/chartConfigurator/ChartConfiguratorEquationBuilder';
import ChartConfiguratorPreview from '@modules/experience-analytics-shared/components/chartConfigurator/ChartConfiguratorPreview';
import ChartConfiguratorSidebar from '@modules/experience-analytics-shared/components/chartConfigurator/ChartConfiguratorSidebar';
import {
  assertUnhandledSidebarAction,
  type ChartConfiguratorSidebarAction,
  type ChartConfiguratorSidebarProps,
} from '@modules/experience-analytics-shared/components/chartConfigurator/ChartConfiguratorSidebarModelTypes';
import ChartConfiguratorDateRangeControl from '@modules/experience-analytics-shared/components/chartConfigurator/components/ChartConfiguratorDateRangeControl';
import {
  applyCollapseToFilters,
  buildSeededComputedMetricFromSimple,
  collapseComputedMetricToSimple,
  stripSourceOwnedFilters,
} from '@modules/experience-analytics-shared/components/chartConfigurator/computedMetricUrlOwnership';
import {
  useChartConfiguratorSourceSelection,
  isCustomEventsQueryReady,
  customEventsMetric,
} from '@modules/experience-analytics-shared/components/chartConfigurator/useChartConfiguratorSourceSelection';
import getDimensionRenderer from '@modules/experience-analytics-shared/components/getDimensionRenderer';
import { SourceMetricContextProvider } from '@modules/experience-analytics-shared/components/RAQIV2/layout/RAQIV2ConfigurablePageContext';
import type { AnalyticsTableMetricColumn } from '@modules/experience-analytics-shared/components/RAQIV2/table/AnalyticsTableMetricColumn';
import buildAnalyticsTableConfig, {
  mergePerColumnAndPageLevelFilters,
} from '@modules/experience-analytics-shared/components/RAQIV2/table/buildAnalyticsTableConfig';
import buildTableMetricColumnInputs from '@modules/experience-analytics-shared/components/RAQIV2/table/buildTableMetricColumnInputs';
import getAnalyticsMetricDisplayConfig, {
  isNumericUIMetric,
} from '@modules/experience-analytics-shared/constants/AnalyticsMetricDisplayConfig';
import { getFilterBarDimensionForRAQIV2Dimension } from '@modules/experience-analytics-shared/constants/FilterDimensionConfig';
import {
  getChartConfigFromPredefinedChart,
  getExploreModeChartType,
  getL7BaseChartConfigForMetric,
  getTitleKeyFromPredefinedChart,
  getTooltipKeyFromPredefinedChart,
  type TRAQIV2PredefinedChartKey,
} from '@modules/experience-analytics-shared/constants/RAQIV2PredefinedChartConfig';
import { AnalyticsContextLayerInnerProvider } from '@modules/experience-analytics-shared/context/AnalyticsContextLayerProvider';
import { useAnalyticsCurrentBreakdownBundle } from '@modules/experience-analytics-shared/context/AnalyticsCurrentBreakdownBundleProvider';
import { useRAQIAnalyticsCurrentFilterBundle } from '@modules/experience-analytics-shared/context/AnalyticsCurrentFilterBundleProvider';
import { uiGranularityToQueryGranularity } from '@modules/experience-analytics-shared/context/AnalyticsCurrentGranularityProvider';
import { UniversePerformanceRaqiClientProvider } from '@modules/experience-analytics-shared/context/UniversePerformanceRaqiClientProvider';
import useQueryBasedMetricVariant from '@modules/experience-analytics-shared/context/useQueryBasedMetricVariant';
import useCreateAlertAction from '@modules/experience-analytics-shared/createAlert/useCreateAlertAction';
import { ExploreModeAlertSelectionProvider } from '@modules/experience-analytics-shared/exploreMode/ExploreModeAlertSelectionContext';
import {
  getL7SmoothingDisabledReason,
  isL7SmoothingDisabled,
} from '@modules/experience-analytics-shared/exploreMode/l7SmoothingEligibility';
import useCurrentChartContext from '@modules/experience-analytics-shared/exploreMode/useCurrentChartContext';
import { getBenchmarkBannerTargets } from '@modules/experience-analytics-shared/hooks/useAnalyticsBenchmarks';
import { useUniverseResource } from '@modules/experience-analytics-shared/hooks/useChartResourceProvider';
import useOnSelectChartRegion from '@modules/experience-analytics-shared/hooks/useOnSelectChartRegion';
import useRAQIV2TranslationDependencies from '@modules/experience-analytics-shared/hooks/useRAQIV2TranslationDependencies';
import { useAnalyticsBannerConfiguration } from '@modules/experience-analytics-shared/hooks/useStatusConfiguration';
import ExperienceAnalyticsFilterChips from '@modules/experience-analytics-shared/layout/ExperienceAnalyticsFilterChips';
import { getFilterValueForDimension } from '@modules/experience-analytics-shared/layout/ExperienceAnalyticsPageControlBar/filterUtils';
import { logGranularityChange } from '@modules/experience-analytics-shared/logging/experienceAnalyticsUnifiedLogger';
import {
  getUIMetricFromAtomicMetricLike,
  isComputedMetric,
  type ComputedMetric,
  type MetricLike,
} from '@modules/experience-analytics-shared/types/ComputedMetric';
import type {
  AnalyticsPageConfigAnnotationOptions,
  CreatorAnalyticsPageSurfaceConfig,
} from '@modules/experience-analytics-shared/types/RAQIV2PageConfig';
import type RAQIV2TableContext from '@modules/experience-analytics-shared/types/RAQIV2TableContext';
import getReferencedComputedMetricSources from '@modules/experience-analytics-shared/utils/computedMetrics/getReferencedComputedMetricSources';
import computeRAQIV2SpecOverride from '@modules/experience-analytics-shared/utils/computeRAQIV2SpecOverride';
import { calculateDatesFromRangeType } from '@modules/experience-analytics-shared/utils/dateRangeUtils';
import extractPseudoDimensionsFromFilters, {
  hasPseudoDimensionValues,
} from '@modules/experience-analytics-shared/utils/extractPseudoDimensionsFromFilters';
import getApiMetricsForMetricLike from '@modules/experience-analytics-shared/utils/getApiMetricsForMetricLike';
import { getQuotaConfigForMetric } from '@modules/experience-analytics-shared/utils/getQuotaConfigForMetric';
import isMetricFanoutDimension from '@modules/experience-analytics-shared/utils/isMetricFanoutDimension';
import {
  hasChartBreakdown,
  mergeMetricVariantIntoBreakdown,
  metricVariantAllowedForFilterOnlyDimensions,
  supportedMetricVariantForDimensions,
} from '@modules/experience-analytics-shared/utils/metricVariant';
import {
  getSeriesDefaultGranularity,
  type TUIGranularity,
} from '@modules/experience-analytics-shared/utils/seriesGranularities';
import { useUnifiedLoggerProvider } from '@modules/miscellaneous/hooks/UnifiedLoggerProvider';
import { TranslationNamespace } from '@modules/miscellaneous/localization';
import { creatorHub } from '@modules/miscellaneous/urls';
import { isValidEnumValue } from '@modules/miscellaneous/utils/enumUtils';
import AddToDashboardPickerCta from '../../../custom-dashboards/components/AddToDashboardPickerCta';
import {
  buildChartTileFromEditor,
  customEventFiltersToMetricVariant,
} from '../../../custom-dashboards/pages/chartEditor/chartTileDraft';
import type { ChartTileConfig } from '../../../custom-dashboards/types';
import { createTileId } from '../../../custom-dashboards/utils/createTileId';
import type { ExploreModeLaunchIntent } from '../useExploreModeLaunchIntent';
import ExplorePageFilterButton from './components/ExploreFilterButton';
import ExploreModeAnnotationsControl from './components/ExploreModeAnnotationsControl';
import ExploreModeCTAs, { type ExploreModeCtaAction } from './components/ExploreModeCTAs';
import ExploreModeMobileWrapper from './components/ExploreModeMobileWrapper';
import ExploreModeSourceQueryDialog from './ExploreModeSourceQueryDialog';
import useCollapsedPrimaryRail from './useCollapsedPrimaryRail';
import useCollapseNux from './useCollapseNux';
import useExploreControlledChartConfiguratorCoreUrlSync from './useExploreControlledChartConfiguratorCoreUrlSync';
import useExploreModeExport from './useExploreModeExport';
import useExploreModeHasCustomEventsProbe from './useExploreModeHasCustomEventsProbe';
import useExploreModeLastSourcePersistence from './useExploreModeLastSourcePersistence';
import useExploreModeOverlayState from './useExploreModeOverlayState';
import { copyShareLinkToClipboard } from './utils/copyShareLink';
import { getDefaultEventTypeForMetric } from './utils/getDefaultEventTypeForMetric';

const exploreTableDimensionOptions = { includeItemSku: true } as const;

const sourceOwnedFilterDimensions: readonly TRAQIV2Dimension[] = [
  RAQIV2Dimension.CustomEventName,
  RAQIV2UIPseudoDimension.AggregationType,
];

// Spacing on the elements below is expressed via Foundation Tailwind utility
// classes (gap-medium, padding-y-large, etc.) applied directly in JSX. The
// remaining declarations here are layout/structural properties that don't
// have Tailwind equivalents in the legacy `makeStyles` flow.
const useStyles = makeStyles()(() => ({
  root: {
    display: 'flex',
    flexDirection: 'column',
    height: 'calc(100vh - var(--app-header-height, 56px))',
  },
  subtitle: {
    fontSize: '14px',
    lineHeight: '20px',
    color: 'var(--content-muted)',
    margin: 0,
    padding: 0,
  },
  layout: {
    display: 'flex',
    flexDirection: 'row',
    flex: 1,
    minHeight: 0,
    overflow: 'hidden',
    // Pair with ChartConfiguratorSidebar inlineFocusRingInset so outline-focus /
    // selected strokes are not clipped by this row's overflow:hidden.
    paddingLeft: 'calc(2 * var(--stroke-thicker))',
    marginLeft: 'calc(-2 * var(--stroke-thicker))',
  },
  configuratorShell: {
    flex: 1,
    minHeight: 0,
  },
  chartArea: {
    display: 'flex',
    flexDirection: 'column',
    flex: 1,
    minWidth: '300px',
    overflow: 'auto',
  },
  topBar: {
    display: 'flex',
    flexDirection: 'row',
    alignItems: 'flex-end',
    justifyContent: 'space-between',
    flexWrap: 'wrap',
    borderBottom: '1px solid var(--stroke-default)',
    position: 'relative',
    // Must be > 1 so the configure-icon Tooltip (which opens `bottom-center`
    // and grows toward the chart) paints above the chart card's outlined
    // border. The chart card wrapper (`contentLayer` in
    // ChartCardDragAndResizeContainer) also uses `zIndex: 1`, and as a later
    // sibling it would otherwise win the stacking tie.
    zIndex: 2,
  },
  topBarLeft: {
    display: 'flex',
    flexDirection: 'row',
    alignItems: 'flex-end',
  },
  topBarRight: {
    display: 'flex',
    flexDirection: 'row',
    alignItems: 'flex-end',
  },
  topBarDropdownWrapper: {
    display: 'flex',
    flexDirection: 'column',
    width: '220px',
  },
  // Settings (configure) icon-button is bottom-aligned with the date-range and
  // filter dropdowns above. Stack it inside a column so the tooltip lifts above
  // the chart's top border instead of clipping to it.
  configureIconWrapper: {
    display: 'flex',
    flexDirection: 'column',
    justifyContent: 'flex-end',
    alignSelf: 'flex-end',
  },
  chartBody: {
    flex: 1,
    minHeight: 0,
  },
  mobileChartArea: {
    display: 'flex',
    flexDirection: 'column',
    flex: 1,
    minWidth: 0,
    overflow: 'auto',
    width: '100%',
  },
}));

const getExploreSurfaceAnnotationOptions = (): AnalyticsPageConfigAnnotationOptions => ({
  supportedAnnotationTypes: [
    AnnotationType.AdsActivity,
    AnnotationType.PlaceIcon,
    AnnotationType.PlaceThumbnail,
    AnnotationType.PlaceVideo,
    AnnotationType.PlaceVersion,
    AnnotationType.Benchmark,
    AnnotationType.LiveEvent,
    AnnotationType.CustomMatchmaking,
    AnnotationType.RetentionCorhortDisclaimer,
    AnnotationType.ConfigVersion,
    AnnotationType.EngineRelease,
    AnnotationType.Announcement,
    AnnotationType.ConfiguredAlertIncident,
  ],
  // `ConfiguredAlertIncident` is intentionally NOT in the default set on
  // Explore Mode: the annotation type is now derived from the cascading
  // sub-menu's `?annotation_alertId` selection (enabled iff at least one
  // alert is pinned). The sync-on-selection effect in
  // `ExploreModeAnnotationsControl` is the only writer that flips it on /
  // off in `selectedAnnotationOptions`.
  defaultAnnotationTypes: [],
  showAnnotationsControl: true,
});

export type SidebarPageContentProps = {
  controlledConfigurator: ReturnType<typeof useExploreControlledChartConfiguratorCoreUrlSync>;
  displayMetric: TChartConfiguratorMetrics | null;
  displaySourceMetrics: readonly TChartConfiguratorMetrics[];
  hasUnsupportedSourceMetrics: boolean;
  hasSharedDateRanges: boolean;
  preset: TRAQIV2PredefinedChartKey | null;
  dimensions: readonly TRAQIV2Dimension[];
  resource: RAQIV2ChartResource;
  dateRangeOptions: readonly RAQIV2DateRangeType[];
  availableMetrics: TChartConfiguratorMetrics[];
  sourceFilterDimensionsByMetric?: SourceFilterDimensionsByMetric;
  priorUri: string | null;
  clearPreset: () => void;
};

export const SidebarPageContent: FC<SidebarPageContentProps> = ({
  controlledConfigurator,
  displayMetric,
  displaySourceMetrics,
  hasUnsupportedSourceMetrics,
  hasSharedDateRanges,
  preset,
  dimensions,
  resource,
  dateRangeOptions,
  availableMetrics,
  sourceFilterDimensionsByMetric,
  priorUri,
  clearPreset,
}) => {
  'use memo';

  const {
    classes: {
      root,
      subtitle,
      layout,
      configuratorShell,
      chartArea,
      topBar,
      topBarLeft,
      topBarRight,
      topBarDropdownWrapper,
      configureIconWrapper,
      chartBody,
      mobileChartArea,
    },
  } = useStyles();

  const isMobile = useMediaQuery('(max-width: 600px)');
  const [isConfigureSheetOpen, setIsConfigureSheetOpen] = useState(false);
  const handleOpenConfigureSheet = useCallback(() => setIsConfigureSheetOpen(true), []);
  const { isSidebarCollapsed, showCollapseNux, handleCollapseSidebar, handleExpandSidebar } =
    useCollapseNux();

  // When entering Explore Mode from a chart, benchmark card, or insights tile
  // (priorUri is set), collapse the Hub-wide primary rail so the chart gets
  // the full canvas. The hook snapshots the rail's prior open state on entry
  // and restores it on unmount. The configure sidebar still respects the
  // user's persisted preference in this case — only the Hub chrome is
  // overridden.
  useCollapsedPrimaryRail(Boolean(priorUri));

  const {
    state: controlledState,
    overlayState,
    tableAdditionalColumns,
    annotationOptions,
    setMetric: setControlledMetric,
    setCustomEventSource: setControlledCustomEventSource,
    setMetricWithGranularity: setControlledMetricWithGranularity,
    setComputedMetric: setControlledComputedMetric,
    setChartType,
    setChartTypeWithGranularity: setControlledChartTypeWithGranularity,
    setCustomDateRangeWithGranularity,
    setDateRangeTypeWithGranularity,
    setGranularity: setControlledGranularity,
    setOperationsToggle,
    setSmoothingOption,
    setOverlayOption,
    setBenchmarkOverlayType,
    setComparisonOffset,
    setComparisonCustomStartDate,
    setTableAdditionalColumns,
    setTableColumns,
    setAnnotationOptions,
  } = controlledConfigurator;
  const {
    metric,
    computedMetric,
    chartTypeOverride: controlledChartTypeOverride,
    granularity: controlledGranularity,
    isOperationsToggleOn,
    operationsDraftMetric,
    smoothingOption,
    tableColumns,
  } = controlledState;
  const executionMetric: MetricLike | null = computedMetric ?? metric;

  const setComputedMetric = useCallback(
    (nextComputedMetric: ComputedMetric | null) => {
      clearPreset();
      setControlledComputedMetric(nextComputedMetric);
    },
    [clearPreset, setControlledComputedMetric],
  );

  const { translate } = useRAQIV2TranslationDependencies();
  const { tPendingTranslation } = useTranslationWrapper(useTranslation());
  const configureIconAriaLabel = tPendingTranslation(
    'Adjust more chart settings',
    'Aria label and tooltip for the icon button that re-opens the chart configuration drawer.',
    translationKey('Action.ExploreMode.ConfigureIcon', TranslationNamespace.Analytics),
  );
  const configureNuxTooltipLabel = tPendingTranslation(
    'Click Configure to adjust chart settings',
    'Tooltip shown on the Configure button the first time a user collapses the sidebar.',
    translationKey('Description.ExploreMode.CollapseNuxTooltip', TranslationNamespace.Analytics),
  );
  const untitledFormulaLabel = tPendingTranslation(
    '(Untitled formula)',
    'Default name shown for a formula that has not been named yet.',
    translationKey('Label.ExploreMode.UntitledFormula', TranslationNamespace.Analytics),
  );
  const exploreSubtitleLabel = tPendingTranslation(
    'Deep dive into your data with custom visualizations',
    'Subtitle text describing the explore mode page functionality.',
    translationKey('Description.ExploreMode.Subtitle', TranslationNamespace.Analytics),
  );
  const emptyStateTitleLabel = tPendingTranslation(
    '(empty)',
    'Title shown in the empty state when no chart data is available.',
    translationKey('Label.ExploreMode.EmptyState.Title', TranslationNamespace.Analytics),
  );
  const emptyStateSubtitleLabel = tPendingTranslation(
    'Average over selected time period',
    'Subtitle shown in the empty state describing the default aggregation method.',
    translationKey('Label.ExploreMode.EmptyState.Subtitle', TranslationNamespace.Analytics),
  );
  const noTableMetricLabel = tPendingTranslation(
    'Select a metric to populate the table',
    'Empty state shown in explore mode when no metric column is configured for the table view.',
    translationKey('Label.ExploreMode.Table.NoMetric', TranslationNamespace.Analytics),
  );
  const computedMetricErrorDescription = tPendingTranslation(
    'Unable to compute formula. Check metric sources for errors.',
    'Error description shown in the chart area when a computed metric cannot be executed due to validation errors.',
    translationKey('Error.ExploreMode.ComputedMetricError', TranslationNamespace.Analytics),
  );
  const shareLabel = tPendingTranslation(
    'Share',
    'Button label to share the current explore mode view.',
    translationKey('Action.ExploreMode.Share', TranslationNamespace.Analytics),
  );
  const shareTooltipLabel = tPendingTranslation(
    'Copy a link to this page onto your clipboard',
    'Tooltip text for the share action that copies the current page URL.',
    translationKey('Description.PagePermalinkTooltip', TranslationNamespace.Analytics),
  );
  const closeLabel = tPendingTranslation(
    'Close',
    'Button label to close the dialog.',
    translationKey('Action.ExploreMode.Close', TranslationNamespace.Analytics),
  );
  const downloadCsvLabel = tPendingTranslation(
    'Download CSV',
    'Menu item label to download chart data as a CSV file.',
    translationKey('Action.ExploreMode.DownloadCsv', TranslationNamespace.Analytics),
  );
  const moreOptionsLabel = tPendingTranslation(
    'More options',
    'Aria label for the more options menu button.',
    translationKey('Action.ExploreMode.MoreOptions', TranslationNamespace.Analytics),
  );
  const viewSourceQueryLabel = tPendingTranslation(
    'View source query',
    'Menu item label to view the source query for the chart.',
    translationKey('Action.ExploreMode.ViewSourceQuery', TranslationNamespace.Analytics),
  );
  const copyLabel = tPendingTranslation(
    'Copy',
    'Button label to copy content to clipboard.',
    translationKey('Action.ExploreMode.Copy', TranslationNamespace.Analytics),
  );
  const copiedLabel = tPendingTranslation(
    'Copied!',
    'Button label shown after content is copied to clipboard.',
    translationKey('Message.Copied', TranslationNamespace.Analytics),
  );
  const closeHref = useMemo(() => {
    if (priorUri) {
      return priorUri;
    }
    return creatorHub.dashboard.getExperienceOverviewUrl(resource.id);
  }, [priorUri, resource.id]);

  // The View Events primary button only renders for metrics with a
  // corresponding live-events stream (custom events, economy, funnels). For
  // those surfaces we collapse the Share CTA into the overflow menu so the
  // header doesn't grow a fourth top-level button. Reuse the View Events
  // button's own gating helper so the two stay in lockstep — if the View
  // Events button starts/stops rendering for a metric, Share's placement
  // updates with it.
  const showViewEvents = useMemo(
    () => getDefaultEventTypeForMetric(displayMetric) !== null,
    [displayMetric],
  );

  // Returns the success boolean so ExploreModeCTAs can gate its
  // post-click feedback (the inline-button "Copied!" tooltip and the
  // overflow-trigger flash for the menu-item form) on whether the
  // clipboard write actually went through. The shared util has already
  // swallowed + logged any failure.
  const handleShare = useCallback(() => copyShareLinkToClipboard(), []);

  const [sourceDialogOpen, setSourceDialogOpen] = useState(false);

  const handleOpenSourceDialog = useCallback(() => {
    setSourceDialogOpen(true);
  }, []);
  const handleCloseSourceDialog = useCallback(() => {
    setSourceDialogOpen(false);
  }, []);

  const dateRangeBundle = useAnalyticsCurrentDateRangeBundle();
  const chartContextFromProvider = useCurrentChartContext({
    resource,
    dimensions,
    // Source identity and fanout selections are source/sidebar state, not
    // page-level chart-context filters. Keep chart-context filters to the real
    // dimensions shared by the active source metrics.
    filterDimensions: dimensions,
    metric: displayMetric,
    constraintMetrics: displaySourceMetrics,
  });
  const requestedGranularity = controlledConfigurator.isGranularityExplicit
    ? controlledGranularity
    : chartContextFromProvider.granularity;
  const granularitySelection = useMemo(
    () =>
      resolveGranularitySelection({
        metrics: displaySourceMetrics,
        requestedGranularity,
        startDate: chartContextFromProvider.timeSpec.startTime,
        endDate: chartContextFromProvider.timeSpec.endTime,
        breakdown: chartContextFromProvider.breakdown,
      }),
    [
      chartContextFromProvider.breakdown,
      chartContextFromProvider.timeSpec.endTime,
      chartContextFromProvider.timeSpec.startTime,
      displaySourceMetrics,
      requestedGranularity,
    ],
  );
  const chartContext = useMemo(
    () => ({
      ...chartContextFromProvider,
      granularity: granularitySelection.effectiveGranularity,
    }),
    [chartContextFromProvider, granularitySelection.effectiveGranularity],
  );
  const setMetric = useCallback(
    (nextMetric: TChartConfiguratorMetrics | null) => {
      clearPreset();
      if (!nextMetric) {
        setControlledMetric(nextMetric);
        return;
      }
      const selection = resolveGranularitySelection({
        metrics: [nextMetric],
        requestedGranularity,
        startDate: chartContextFromProvider.timeSpec.startTime,
        endDate: chartContextFromProvider.timeSpec.endTime,
        breakdown: chartContextFromProvider.breakdown,
      });
      if (!selection.isRequestedGranularitySupported) {
        setControlledMetricWithGranularity(nextMetric, selection.effectiveGranularity);
        return;
      }
      setControlledMetric(nextMetric);
    },
    [
      chartContextFromProvider.breakdown,
      chartContextFromProvider.timeSpec.endTime,
      chartContextFromProvider.timeSpec.startTime,
      clearPreset,
      requestedGranularity,
      setControlledMetric,
      setControlledMetricWithGranularity,
    ],
  );

  const setCustomEventSource = useCallback(
    (customEventName: string) => {
      clearPreset();
      setControlledCustomEventSource(customEventName);
    },
    [clearPreset, setControlledCustomEventSource],
  );

  const hasComputedMetricExecution = Boolean(executionMetric && isComputedMetric(executionMetric));
  const defaultChartType = useMemo<ChartConfiguratorChartType>(() => {
    if (!displayMetric) {
      return ChartType.Spline;
    }
    const chartType = getExploreModeChartType(preset, displayMetric, chartContext, {
      isExecutingComputedMetric: hasComputedMetricExecution,
    });
    return isChartConfiguratorSupportedChartType(chartType) ? chartType : ChartType.Spline;
  }, [preset, displayMetric, chartContext, hasComputedMetricExecution]);

  const isDurationMetric = displayMetric ? isDurationChartMetric(displayMetric) : false;
  const isChartTypeAvailable = useCallback(
    (chartType: ChartConfiguratorChartType): boolean => {
      if (isDurationChartType(chartType)) {
        return isDurationMetric;
      }
      if (chartType === ChartType.Area) {
        return defaultChartType === ChartType.Area;
      }
      if (
        chartType === ChartType.Spline ||
        chartType === ChartType.Column ||
        chartType === ChartType.Bar ||
        chartType === ChartType.Pie
      ) {
        return !isDurationMetric;
      }
      return true;
    },
    [defaultChartType, isDurationMetric],
  );
  const { availableChartTypes, supportedChartTypes, chartTypeSupport } = useMemo(
    () =>
      deriveChartTypeAvailability({
        displayMetric,
        isChartTypeAvailable,
        isL7SmoothingEnabled: controlledConfigurator.isL7SmoothingEnabled,
      }),
    [controlledConfigurator.isL7SmoothingEnabled, displayMetric, isChartTypeAvailable],
  );

  const { unifiedLogger } = useUnifiedLoggerProvider();
  // Drop a cumulative chart-type override (Bar/Pie) once granularity is coerced
  // to a time-bucketed value — e.g. carrying Cumulative + Bar into a computed
  // formula whose metrics can't be cumulative. Without this the chart renders a
  // bar against a daily series and silently plots only the first bucket. The
  // override stays in URL/reducer state so it re-applies if granularity returns
  // to Cumulative.
  const chartTypeOverride =
    controlledChartTypeOverride &&
    supportedChartTypes.includes(controlledChartTypeOverride) &&
    isChartTypeCompatibleWithGranularity(controlledChartTypeOverride, chartContext.granularity)
      ? controlledChartTypeOverride
      : null;
  const setChartTypeOverride = setChartType;
  const setChartTypeWithGranularity = useCallback(
    (type: ChartConfiguratorChartType | null, granularity: TUIGranularity) => {
      const queryGranularity = uiGranularityToQueryGranularity[granularity];
      setControlledChartTypeWithGranularity(type, granularity);
      logGranularityChange(unifiedLogger, { newGranularity: queryGranularity });
    },
    [setControlledChartTypeWithGranularity, unifiedLogger],
  );
  // Granularity-only changes must preserve the current chart type override.
  // Routing through `setChartTypeWithGranularity(null, …)` would serialize
  // `chartType: null`, clearing the URL param and reseeding the configurator
  // back to the default chart type (Spline) — dropping Bar/Pie/Table.
  const setGranularity = useCallback(
    (granularity: TUIGranularity) => {
      const queryGranularity = uiGranularityToQueryGranularity[granularity];
      setControlledGranularity(granularity);
      logGranularityChange(unifiedLogger, { newGranularity: queryGranularity });
    },
    [setControlledGranularity, unifiedLogger],
  );
  const handleDateRangePresetChange = useCallback(
    (rangeType: RAQIV2DateRangeType) => {
      const { startDate, endDate } = calculateDatesFromRangeType({
        rangeType,
        maxEndDate: dateRangeBundle.maxEndDate,
        minStartDate: dateRangeBundle.minStartDate,
        maxRangeDays: dateRangeBundle.maxRangeDays,
      });
      const selection = resolveGranularitySelection({
        metrics: displaySourceMetrics,
        requestedGranularity: getSeriesDefaultGranularity(startDate, endDate),
        startDate,
        endDate,
        breakdown: chartContextFromProvider.breakdown,
      });
      setDateRangeTypeWithGranularity(rangeType, selection.effectiveGranularity);
      if (selection.effectiveGranularity !== controlledGranularity) {
        logGranularityChange(unifiedLogger, {
          newGranularity: uiGranularityToQueryGranularity[selection.effectiveGranularity],
        });
      }
    },
    [
      chartContextFromProvider.breakdown,
      controlledGranularity,
      dateRangeBundle.maxEndDate,
      dateRangeBundle.maxRangeDays,
      dateRangeBundle.minStartDate,
      displaySourceMetrics,
      setDateRangeTypeWithGranularity,
      unifiedLogger,
    ],
  );
  const handleCustomDateRangeChange = useCallback(
    (startDate: Date, endDate: Date) => {
      const selection = resolveGranularitySelection({
        metrics: displaySourceMetrics,
        requestedGranularity: getSeriesDefaultGranularity(startDate, endDate),
        startDate,
        endDate,
        breakdown: chartContextFromProvider.breakdown,
      });
      setCustomDateRangeWithGranularity(startDate, endDate, selection.effectiveGranularity);
      if (selection.effectiveGranularity !== controlledGranularity) {
        logGranularityChange(unifiedLogger, {
          newGranularity: uiGranularityToQueryGranularity[selection.effectiveGranularity],
        });
      }
    },
    [
      chartContextFromProvider.breakdown,
      controlledGranularity,
      displaySourceMetrics,
      setCustomDateRangeWithGranularity,
      unifiedLogger,
    ],
  );
  const onSelectChartRegion = useOnSelectChartRegion(handleCustomDateRangeChange);
  useEffect(() => {
    if (controlledChartTypeOverride && !supportedChartTypes.includes(controlledChartTypeOverride)) {
      setChartType(null, { skipHistory: true });
    }
  }, [controlledChartTypeOverride, supportedChartTypes, setChartType]);

  const selectedChartType: ChartConfiguratorChartType = chartTypeOverride ?? defaultChartType;

  const isTableMode = selectedChartType === ChartType.Table;
  const filterOnlyDimensions = useMemo(
    () => getChartConfiguratorFilterOnlyDimensions(selectedChartType),
    [selectedChartType],
  );
  // Duration charts plot a bucketed, non-temporal x-axis, so a time-domain
  // 7-day moving average is not applicable. The control is still rendered so
  // the user sees the option and understands why it's unavailable (tooltip).
  const l7SmoothingDisabledReason = getL7SmoothingDisabledReason({
    selectedChartType,
    granularity: chartContext.granularity,
  });
  const isL7SmoothingDisabledFlag = isL7SmoothingDisabled({
    selectedChartType,
    granularity: chartContext.granularity,
  });

  const isL7SmoothingEnabled =
    !isL7SmoothingDisabledFlag && controlledConfigurator.isL7SmoothingEnabled;

  const {
    activeMetricForQuery,
    isActiveMetricComputed,
    effectiveComputedMetric,
    computedMetricChartTitleLabel,
  } = useActiveMetricForQuery({
    executionMetric,
    computedMetric,
    operationsDraftMetric,
    isOperationsToggleOn,
  });

  const hasSharedGranularities = useMemo(() => {
    if (!activeMetricForQuery || !isComputedMetric(activeMetricForQuery)) {
      return true;
    }
    if (!displaySourceMetrics.length || hasUnsupportedSourceMetrics) {
      return false;
    }
    return (
      getSharedGranularityOptionsForMetrics({
        metrics: displaySourceMetrics,
        startDate: chartContext.timeSpec.startTime,
        endDate: chartContext.timeSpec.endTime,
        breakdown: chartContext.breakdown,
      }).length > 0
    );
  }, [
    activeMetricForQuery,
    chartContext.breakdown,
    chartContext.timeSpec.endTime,
    chartContext.timeSpec.startTime,
    displaySourceMetrics,
    hasUnsupportedSourceMetrics,
  ]);
  // The equation builder pre-validates unsupported sources and date range
  // compatibility (DSA-5506) so these checks should rarely trigger during
  // interactive editing.  They remain as a defensive fallback for computed
  // metrics loaded from URL query params that bypass the builder.
  const isComputedMetricConstraintsIncompatible = useMemo(
    () =>
      Boolean(
        activeMetricForQuery &&
        isComputedMetric(activeMetricForQuery) &&
        (hasUnsupportedSourceMetrics || !hasSharedDateRanges || !hasSharedGranularities),
      ),
    [
      activeMetricForQuery,
      hasSharedDateRanges,
      hasSharedGranularities,
      hasUnsupportedSourceMetrics,
    ],
  );

  const hasBuilderValidationError = useComputedMetricValidationError();
  const builderFormulaLabel = useComputedMetricFormulaLabel();
  const isComputedMetricError =
    hasBuilderValidationError || isComputedMetricConstraintsIncompatible;

  const effectiveRaqiDimensions = useMemo(() => {
    const dims: TRAQIV2Dimension[] = [...dimensions];
    if (!dims.includes(RAQIV2Dimension.CustomEventName)) {
      dims.push(RAQIV2Dimension.CustomEventName);
    }
    if (!dims.includes(RAQIV2UIPseudoDimension.AggregationType)) {
      dims.push(RAQIV2UIPseudoDimension.AggregationType);
    }
    return dims;
  }, [dimensions]);

  const { filters, onFiltersChange, raqiFilters, clearFilterDimensions } =
    useRAQIAnalyticsCurrentFilterBundle(effectiveRaqiDimensions);
  // Primitive (`string | undefined`); recomputed each render — dep arrays
  // downstream compare by value via `Object.is`, so `useMemo` would add
  // overhead without changing render behavior.
  const selectedCustomEventNameForTitle =
    displayMetric === customEventsMetric
      ? (getFilterValueForDimension(filters, RAQIV2Dimension.CustomEventName, null)?.trim() ??
        undefined)
      : undefined;

  // Reset All in Explore Mode wipes *every* filter from the URL — both the
  // filters applicable to the current metric and any greyed-out orphan filters
  // carried over from another metric. We batch the removal into a single
  // setFilterParams call so the router only pushes one update.
  const clearAllFilters = useCallback(() => {
    const allDimensions = raqiFilters.map(({ dimension }) => dimension);
    if (allDimensions.length > 0) {
      clearFilterDimensions(allDimensions);
    }
  }, [raqiFilters, clearFilterDimensions]);

  const { sourceFilter, isCustomEventsMode, filteredMetrics, handleSourceChange } =
    useChartConfiguratorSourceSelection({
      metric,
      setMetric,
      availableMetrics,
      translate,
      filters,
    });

  // Probe for custom-events existence only while the page has nothing
  // selected — once a metric or computed metric is in play, the default
  // source decision is moot, and the probe's network/cache work is wasted.
  // The probe itself reads its localStorage cache synchronously and
  // short-circuits a fetch when a non-stale answer already exists.
  const hasCustomEventsProbeEnabled = !metric && !computedMetric;
  const hasCustomEventsState = useExploreModeHasCustomEventsProbe(
    resource,
    hasCustomEventsProbeEnabled,
  );

  const { didAutoSelectCustomEvents } = useExploreModeLastSourcePersistence({
    universeId: resource.id,
    metric,
    setMetric,
    setCustomEventSource,
    computedMetric,
    filters,
    hasCustomEvents: hasCustomEventsState,
  });

  const selectedCustomEventNameFilter = useMemo(
    () => getFilterValueForDimension(filters, RAQIV2Dimension.CustomEventName, null),
    [filters],
  );
  const previousCustomEventNameFilterRef = useRef<string | null>(null);

  useEffect(() => {
    const previousCustomEventNameFilter = previousCustomEventNameFilterRef.current;
    previousCustomEventNameFilterRef.current = selectedCustomEventNameFilter;
    if (
      isOperationsToggleOn ||
      !isCustomEventsMode ||
      selectedCustomEventNameFilter === null ||
      selectedCustomEventNameFilter === previousCustomEventNameFilter ||
      metric === customEventsMetric
    ) {
      return;
    }

    setMetric(customEventsMetric);
  }, [isCustomEventsMode, metric, isOperationsToggleOn, selectedCustomEventNameFilter, setMetric]);

  const isCustomEventsReady = useMemo(
    () => isCustomEventsQueryReady(isCustomEventsMode, metric, filters),
    [isCustomEventsMode, metric, filters],
  );

  const resolvedMetricForQuery = useMemo(() => {
    if (!activeMetricForQuery || isComputedMetricConstraintsIncompatible) {
      return null;
    }
    if (isComputedMetric(activeMetricForQuery)) {
      if (!isL7SmoothingEnabled && activeMetricForQuery.l7Smoothing) {
        const { l7Smoothing: _l7Smoothing, ...withoutL7Smoothing } = activeMetricForQuery;
        return withoutL7Smoothing;
      }
      return activeMetricForQuery;
    }
    if (!isCustomEventsReady) {
      return null;
    }
    const activeUIMetric = getUIMetricFromAtomicMetricLike(activeMetricForQuery);
    if (!isNumericUIMetric(activeUIMetric)) {
      return null;
    }
    const { pseudoDimensionValues } = extractPseudoDimensionsFromFilters(
      raqiFilters,
      activeUIMetric,
    );
    return getMetricForL7Smoothing(activeUIMetric, isL7SmoothingEnabled, {
      ...(activeUIMetric === customEventsMetric && selectedCustomEventNameFilter
        ? { customEventName: selectedCustomEventNameFilter }
        : {}),
      ...(hasPseudoDimensionValues(pseudoDimensionValues) ? { pseudoDimensionValues } : {}),
    });
  }, [
    activeMetricForQuery,
    isComputedMetricConstraintsIncompatible,
    isL7SmoothingEnabled,
    isCustomEventsReady,
    raqiFilters,
    selectedCustomEventNameFilter,
  ]);

  const benchmarkEligibilitySpec = useMemo(() => {
    if (isActiveMetricComputed || !resolvedMetricForQuery) {
      return null;
    }
    const overlayMetricVariant = metricVariantAllowedForFilterOnlyDimensions(
      chartContext.metricVariant,
      filterOnlyDimensions,
    );
    const baseSpec = {
      ...chartContext,
      metric: resolvedMetricForQuery,
      // Overlay gates (`allowBenchmarks`, quota, comparison) still key off
      // `breakdown[]`. Merge fanout back so a percentile-only chart disables
      // them the same way a Place breakdown does.
      breakdown: mergeMetricVariantIntoBreakdown(
        chartContext.breakdown ?? [],
        overlayMetricVariant,
      ),
      metricVariant: overlayMetricVariant,
    };
    const exploreModeSpecOverride = displayMetric
      ? getAnalyticsMetricDisplayConfig(displayMetric).exploreModeSpecOverride
      : undefined;
    return exploreModeSpecOverride
      ? computeRAQIV2SpecOverride(baseSpec, exploreModeSpecOverride)
      : baseSpec;
  }, [
    chartContext,
    displayMetric,
    filterOnlyDimensions,
    isActiveMetricComputed,
    resolvedMetricForQuery,
  ]);

  const quotaConfigForDisplayMetric = useMemo(() => {
    if (isActiveMetricComputed || !displayMetric) {
      return undefined;
    }
    // Read the quota directly off the active metric's display config rather
    // than going through `preset`. The preset URL param is only present when
    // the source chart was registered as a centralized predefined chart key
    // (`chartKey: RAQIV2PredefinedChartKey.X`) — the cloud-services chart
    // configs (DataStore, MemoryStore, etc.) deliberately omit `chartKey`,
    // so a preset-gated path silently dropped quota lines for those metrics
    // even when codegen exposed a `quotaConfig`. `getQuotaConfigForMetric`
    // already short-circuits to `undefined` when the variant is `Metric` but
    // the companion isn't a numeric UI metric we can chart, and the chart-
    // type gate (Spline-only) is enforced at the `getOverlayAvailability`
    // layer below — no need to re-check those here.
    return getQuotaConfigForMetric(displayMetric);
  }, [isActiveMetricComputed, displayMetric]);

  const hasQuota = quotaConfigForDisplayMetric !== undefined;

  const hasOverlayEligibilityBreakdown = hasChartBreakdown(
    benchmarkEligibilitySpec?.breakdown ?? chartContext.breakdown,
    benchmarkEligibilitySpec?.metricVariant ?? chartContext.metricVariant,
  );
  const { benchmarkType: benchmarkOverlayType, comparisonOffset } = overlayState;

  const {
    availableBenchmarkTypes,
    comparisonCustomStartDate,
    effectiveOverlayAvailability,
    isBenchmarkRequested,
    overlayChartOptions,
    overlayOption,
  } = useExploreModeOverlayState({
    dateRangeBundleStartDate: dateRangeBundle.startDate,
    dateRangeBundleMinStartDate: dateRangeBundle.minStartDate,
    overlayState,
    benchmarkEligibilitySpec,
    isActiveMetricComputed,
    selectedChartType,
    hasQuota,
    hasBreakdown: hasOverlayEligibilityBreakdown,
    setBenchmarkOverlayType,
    setComparisonCustomStartDate,
  });

  const chartContextWithPresentation = useMemo(
    () => ({
      ...chartContext,
      overlays: overlayChartOptions,
    }),
    [chartContext, overlayChartOptions],
  );
  const chartContextForQuery = useMemo(() => {
    if (!isActiveMetricComputed || !chartContextWithPresentation.filter?.length) {
      return chartContextWithPresentation;
    }

    const queryFilters = chartContextWithPresentation.filter.filter(
      (filter) =>
        filter.dimension !== RAQIV2Dimension.CustomEventName &&
        !isMetricFanoutDimension(filter.dimension as TRAQIV2Dimension),
    );
    if (queryFilters.length === chartContextWithPresentation.filter.length) {
      return chartContextWithPresentation;
    }

    return {
      ...chartContextWithPresentation,
      filter: queryFilters.length > 0 ? queryFilters : undefined,
    };
  }, [chartContextWithPresentation, isActiveMetricComputed]);

  const setComputedMetricWithSmoothing = useCallback(
    (nextComputedMetric: ComputedMetric | null) => {
      if (!nextComputedMetric) {
        setComputedMetric(null);
        return;
      }
      const nextComputedMetricWithSmoothing = {
        ...nextComputedMetric,
        l7Smoothing: isL7SmoothingEnabled,
      };
      setComputedMetric(nextComputedMetricWithSmoothing);
    },
    [isL7SmoothingEnabled, setComputedMetric],
  );

  // Two-way URL ownership for the "Use operations" toggle.
  //
  // ON: `computedMetric=cm2...` becomes the sole owner of metric identity.
  //     The current simple metric (and any source-owned page-level filters
  //     like `filter_CustomEventName` / `filter_AggregationType`) is lifted
  //     into Metric A and stripped from the URL so the source's typed
  //     fields don't double-apply alongside the page-level filters.
  //
  // OFF: If the computed metric is a single-source identity formula
  //      (`formula: 'A'`, one source, no extra source filters) we collapse
  //      it back to a simple metric and restore the source-owned filters
  //      to the URL. Otherwise we clear computed mode without inventing
  //      simple metric/filter state — the context provider falls back to
  //      the last regular metric for the URL's `metric` param.
  const handleOperationsToggleChange = useCallback(
    (enabled: boolean) => {
      if (enabled === isOperationsToggleOn) {
        return;
      }
      if (enabled) {
        if (computedMetric === null && metric) {
          const seededComputedMetric = buildSeededComputedMetricFromSimple(
            metric,
            filters,
            raqiFilters,
          );
          setOperationsToggle(true, seededComputedMetric);
          const stripped = stripSourceOwnedFilters(filters);
          if (stripped.length !== filters.length) {
            onFiltersChange(stripped);
          }
        } else {
          setOperationsToggle(true, null);
        }
        return;
      }
      if (computedMetric) {
        const collapse = collapseComputedMetricToSimple(computedMetric);
        if (collapse) {
          const restored = applyCollapseToFilters(filters, collapse);
          if (restored !== filters) {
            onFiltersChange(restored);
          }
          setMetric(collapse.metric);
          return;
        }
        setComputedMetricWithSmoothing(null);
      }
      setOperationsToggle(false, null);
    },
    [
      computedMetric,
      filters,
      metric,
      onFiltersChange,
      isOperationsToggleOn,
      raqiFilters,
      setComputedMetricWithSmoothing,
      setMetric,
      setOperationsToggle,
    ],
  );

  const chartSpec = useMemo(() => {
    if (!resolvedMetricForQuery) {
      return null;
    }
    // Gate on `isActiveMetricComputed` (the user's metric), not on
    // `resolvedMetricForQuery`, which may be an L7-smoothing synthetic
    // ComputedMetric wrapper that still needs the atomic metric's override.
    const exploreModeSpecOverride =
      !isActiveMetricComputed && displayMetric
        ? getAnalyticsMetricDisplayConfig(displayMetric).exploreModeSpecOverride
        : undefined;
    const spec = {
      ...(exploreModeSpecOverride
        ? computeRAQIV2SpecOverride(chartContextForQuery, exploreModeSpecOverride)
        : chartContextForQuery),
      metric: resolvedMetricForQuery,
    };
    if (spec.breakdown?.length && filterOnlyDimensions.length) {
      spec.breakdown = spec.breakdown.filter((dim) => !filterOnlyDimensions.includes(dim));
    }
    spec.metricVariant = metricVariantAllowedForFilterOnlyDimensions(
      spec.metricVariant,
      filterOnlyDimensions,
    );
    // Charts still key colors/CSV headers off `spec.breakdown`. Merge fanout
    // back for presentation; `makeRAQIV2Request` lifts it out again so the
    // request breakdown stays real dimensions only.
    spec.breakdown = mergeMetricVariantIntoBreakdown(spec.breakdown ?? [], spec.metricVariant);
    return spec;
  }, [
    resolvedMetricForQuery,
    chartContextForQuery,
    filterOnlyDimensions,
    displayMetric,
    isActiveMetricComputed,
  ]);

  const specJson = useMemo(
    () => (chartSpec ? JSON.stringify(chartSpec, null, 2) : ''),
    [chartSpec],
  );

  const { canExport, handleExport, onChartDataUpdated, onTableExporterReady } =
    useExploreModeExport({
      displayMetric,
      specJson,
      selectedChartType,
    });

  // Derived source columns: when operations is on, every source metric beyond
  // the primary becomes its own column in the table view.
  //
  // When the active primary is itself a computed (formula) metric, the
  // formula's source metrics are an internal implementation detail of the
  // computed result — surfacing them as separate columns would just clutter
  // the table with duplicated/related numbers. The user can still add any of
  // those metrics back as additional columns below the chart type selector.
  const derivedSourceColumns = useMemo<AnalyticsTableMetricColumn[]>(() => {
    if (!isTableMode || !isOperationsToggleOn) {
      return [];
    }
    if (activeMetricForQuery && isComputedMetric(activeMetricForQuery)) {
      return [];
    }
    return displaySourceMetrics
      .filter((m): m is TChartConfiguratorMetrics => m !== displayMetric)
      .map((m) => ({ type: 'metric' as const, key: `derived_${m}`, metric: m }));
  }, [
    isTableMode,
    isOperationsToggleOn,
    displaySourceMetrics,
    displayMetric,
    activeMetricForQuery,
  ]);

  // A shared table breakdown must be available to every query that contributes
  // values. Formula queries only use the sources their expressions reference.
  const { tableConstraintMetrics, hasConstantFormula } = useMemo(() => {
    const metrics = new Set<TChartConfiguratorMetrics>();
    let foundConstantFormula = false;
    if (isTableMode) {
      tableColumns.forEach((column) => {
        if (!column.metric) {
          return;
        }
        if (column.type === 'metric') {
          metrics.add(column.metric);
          return;
        }
        const sources = getReferencedComputedMetricSources(column.metric);
        foundConstantFormula ||= sources.length === 0;
        sources.forEach(({ metric: sourceMetric }) =>
          metrics.add(getUIMetricFromAtomicMetricLike(sourceMetric)),
        );
      });
    }
    return { tableConstraintMetrics: [...metrics], hasConstantFormula: foundConstantFormula };
  }, [isTableMode, tableColumns]);

  // Metrics that the chart-level filter drawer applies to, resolved to API
  // metrics so dynamic filter UIs (e.g. TransactionType) can fetch options
  // via useCurrentAnalyticsPageContextMetrics(). Pseudo-dimension selections
  // (AggregationType / PercentileType) materially change the resolved API
  // metric (e.g. CustomEventsV2 + Sum vs Count), so we honour them per
  // source rather than always defaulting to nulls:
  //   - Computed metric chart mode and table-mode computed primary:
  //     each source carries its own `pseudoDimensionValues`
  //     (per buildComputedMetricDag.resolveSourceMetric).
  //   - Single metric chart mode and table-mode non-computed primary /
  //     derived columns: fall back to the page-level fanout selections in
  //     the chart-level `filters` (extracted via
  //     extractPseudoDimensionsFromFilters).
  //   - Table-mode additional columns: each column scopes its own filters,
  //     so honour any per-column fanout selection.
  const chartContextApiMetrics = useMemo(() => {
    const { pseudoDimensionValues: pagePseudoValues } =
      extractPseudoDimensionsFromFilters(raqiFilters);
    const apiMetrics = new Set(
      getApiMetricsForMetricLike(executionMetric, {
        fallbackPseudoDimensionValues: pagePseudoValues,
        allowedSourceMetrics: displaySourceMetrics,
      }),
    );

    if (!executionMetric || !isComputedMetric(executionMetric)) {
      displaySourceMetrics.forEach((sourceMetric) => {
        getApiMetricsForMetricLike(sourceMetric, {
          fallbackPseudoDimensionValues: pagePseudoValues,
        }).forEach((apiMetric) => apiMetrics.add(apiMetric));
      });
    }

    if (isTableMode && tableConstraintMetrics.length > 0) {
      derivedSourceColumns.forEach((column) => {
        if (column.type !== 'metric' || !column.metric) {
          return;
        }
        getApiMetricsForMetricLike(column.metric, {
          fallbackPseudoDimensionValues: pagePseudoValues,
        }).forEach((apiMetric) => apiMetrics.add(apiMetric));
      });
      tableAdditionalColumns.forEach((column) => {
        if (column.type !== 'metric' || !column.metric) {
          return;
        }
        const { pseudoDimensionValues } = extractPseudoDimensionsFromFilters(column.filters);
        getApiMetricsForMetricLike(column.metric, {
          fallbackPseudoDimensionValues: pseudoDimensionValues,
        }).forEach((apiMetric) => apiMetrics.add(apiMetric));
      });
    }

    return Array.from(apiMetrics);
  }, [
    derivedSourceColumns,
    displaySourceMetrics,
    executionMetric,
    isTableMode,
    raqiFilters,
    tableAdditionalColumns,
    tableConstraintMetrics.length,
  ]);
  // Chart mode keeps the selected-metric API list. Table mode follows the
  // columns the table query actually runs, including formula sources and
  // per-column filters merged with the page filters.
  const bannerTargetMetrics = useMemo(() => {
    if (!isTableMode) {
      return chartContextApiMetrics;
    }

    const pageLevelFilters = chartContextWithPresentation.filter;
    const apiMetrics = new Set<ReturnType<typeof getApiMetricsForMetricLike>[number]>();
    tableColumns.forEach((column) => {
      if (column.metric === null) {
        return;
      }
      const columnFilters =
        column.type === 'formula'
          ? pageLevelFilters
          : mergePerColumnAndPageLevelFilters(column.filters, pageLevelFilters);
      const { pseudoDimensionValues } = extractPseudoDimensionsFromFilters(
        columnFilters,
        column.type === 'metric' && isValidEnumValue(RAQIV2UIMetric, column.metric)
          ? column.metric
          : undefined,
      );
      getApiMetricsForMetricLike(column.metric, {
        fallbackPseudoDimensionValues: pseudoDimensionValues,
      }).forEach((apiMetric) => {
        apiMetrics.add(apiMetric);
      });
    });
    return Array.from(apiMetrics);
  }, [chartContextApiMetrics, chartContextWithPresentation.filter, isTableMode, tableColumns]);
  // Resolved here, from the selected overlay, rather than from the chart: when the benchmark
  // response is empty the overlay falls back to 'none' and the chart stops requesting one.
  const benchmarkBannerTargets = useMemo(
    () =>
      isBenchmarkRequested && benchmarkEligibilitySpec
        ? getBenchmarkBannerTargets(benchmarkEligibilitySpec)
        : [],
    [benchmarkEligibilitySpec, isBenchmarkRequested],
  );
  const bannerTargets = useMemo(
    () => [...bannerTargetMetrics, ...benchmarkBannerTargets],
    [bannerTargetMetrics, benchmarkBannerTargets],
  );
  const { data: activeBanners } = useAnalyticsBannerConfiguration(bannerTargets, resource.id);

  const breakdownDimensions = useMemo(() => {
    if (hasConstantFormula) {
      return [];
    }
    const filtered = toSelectableBreakdownDimensions(
      dimensions.filter((dimension) => !filterOnlyDimensions.includes(dimension)),
    );
    if (!isTableMode || tableConstraintMetrics.length === 0) {
      return filtered;
    }
    const chartConfiguratorDims = getChartConfiguratorDimensions(exploreTableDimensionOptions);
    return filtered.filter((dim) =>
      tableConstraintMetrics.every((m) => {
        const supported = chartConfiguratorDims[m];
        // Every metric is expected to have an entry in the chart configurator
        // dimensions map. A missing entry should never happen in production,
        // but if it does we report it (so we hear about the gap) and treat
        // the metric as supporting no breakdowns rather than silently
        // collapsing the breakdown selector to "everything".
        if (!supported) {
          logAnalyticsError(
            `Chart configurator: metric ${m} is missing from getChartConfiguratorDimensions(); treating as having no supported breakdowns.`,
          );
          return false;
        }
        return supported.includes(dim);
      }),
    );
  }, [dimensions, filterOnlyDimensions, hasConstantFormula, isTableMode, tableConstraintMetrics]);

  const { breakdown } = useAnalyticsCurrentBreakdownBundle(breakdownDimensions);
  const { metricVariant, setBreakdownAndMetricVariant } = useQueryBasedMetricVariant({
    canonicalize: true,
  });
  const supportedMetricVariant = supportedMetricVariantForDimensions(
    metricVariant,
    breakdownDimensions,
  );
  const breakdownForPicker = useMemo(
    () => mergeMetricVariantIntoBreakdown(breakdown, supportedMetricVariant),
    [breakdown, supportedMetricVariant],
  );
  const breakdownOptionDimensions = useMemo(
    () => withoutSupersededDimensions(breakdownDimensions, breakdownForPicker),
    [breakdownDimensions, breakdownForPicker],
  );

  // In table mode, restrict the metrics shown in source/additional selectors
  // to those that support both:
  //   1. every currently-selected breakdown dimension, AND
  //   2. the active time granularity (so the user cannot pick a column whose
  //      query would later be rejected as `UnsupportedGranularity` — e.g.
  //      adding a daily-only metric while the table is bucketed by hour).
  // Outside of table mode the granularity check is handled per-control via
  // `getGranularityOptionsForMetric`, so we don't need to filter it here.
  const tableGranularity = chartContextWithPresentation.granularity;
  const tableAvailableMetrics = useMemo<TChartConfiguratorMetrics[]>(() => {
    if (!isTableMode) {
      return [...availableMetrics];
    }
    const chartConfiguratorDims = getChartConfiguratorDimensions(exploreTableDimensionOptions);
    return availableMetrics.filter((m) => {
      if (breakdownForPicker.length > 0) {
        const supported = chartConfiguratorDims[m] || [];
        if (!breakdownForPicker.every((b) => supported.includes(b))) {
          return false;
        }
      }
      const supportedGranularities = getSelectableGranularitiesForMetric(m);
      // Treat a missing entry as "no granularities supported" (matches the
      // breakdown branch above): better to surface the gap than to silently
      // include a metric whose query would fail at request time.
      if (!supportedGranularities?.includes(tableGranularity)) {
        return false;
      }
      return true;
    });
  }, [availableMetrics, breakdownForPicker, isTableMode, tableGranularity]);

  // Drop any chosen additional-column metric that no longer supports the
  // currently selected breakdowns OR the active granularity. Resets it to
  // null rather than removing the column slot so the user can pick a
  // replacement.
  //
  // We use a functional updater so this effect doesn't have to depend on
  // `tableAdditionalColumns` itself — that dependency would otherwise re-run
  // the effect on every state update it produces, even though the only
  // inputs that should retrigger the reset are the current breakdown
  // selection, granularity, and table-mode toggle.
  useEffect(() => {
    if (!isTableMode) {
      return;
    }
    const chartConfiguratorDims = getChartConfiguratorDimensions(exploreTableDimensionOptions);
    setTableAdditionalColumns((prev) => {
      let changed = false;
      const next = prev.map((col) => {
        if (col.type !== 'metric' || !col.metric) {
          return col;
        }
        const supported = chartConfiguratorDims[col.metric] || [];
        const breakdownOk = breakdownForPicker.every((b) => supported.includes(b));
        const supportedGranularities = getSelectableGranularitiesForMetric(col.metric);
        const granularityOk = supportedGranularities?.includes(tableGranularity) ?? false;
        if (breakdownOk && granularityOk) {
          return col;
        }
        changed = true;
        return { ...col, metric: null, filters: undefined };
      });
      return changed ? next : prev;
    });
  }, [breakdownForPicker, isTableMode, setTableAdditionalColumns, tableGranularity]);

  const handleMetricColumnOrderChange = useCallback(
    (columnKeys: readonly string[]) => {
      const columnsByKey = new Map(tableColumns.map((column) => [column.key, column]));
      const reorderedColumns = columnKeys.flatMap((key) => columnsByKey.get(key) ?? []);
      if (reorderedColumns.length !== columnKeys.length) {
        return;
      }

      let nextReorderedColumnIndex = 0;
      const nextTableColumns = tableColumns.map((column) => {
        if (column.metric === null) {
          return column;
        }
        const nextColumn = reorderedColumns[nextReorderedColumnIndex++];
        return nextColumn ?? column;
      });
      setTableColumns(nextTableColumns);
    },
    [setTableColumns, tableColumns],
  );

  const tableOptions = useMemo(() => {
    if (!chartSpec) {
      return {
        config: null,
        renderEmptyState: (
          <div className='padding-medium text-body-medium'>{noTableMetricLabel}</div>
        ),
      } as const;
    }
    const metricColumns = buildTableMetricColumnInputs(
      tableColumns,
      isL7SmoothingEnabled,
      chartContextWithPresentation.filter,
    );
    if (metricColumns.length === 0) {
      return {
        config: null,
        renderEmptyState: (
          <div className='padding-medium text-body-medium'>{noTableMetricLabel}</div>
        ),
      } as const;
    }
    const context: RAQIV2TableContext = {
      resource: chartSpec.resource,
      timeSpec: chartSpec.timeSpec,
      breakdown: breakdownForPicker,
      granularity: chartContextWithPresentation.granularity,
      filter: chartContextWithPresentation.filter ?? [],
      metricVariant: chartContextWithPresentation.metricVariant,
    };
    const config = buildAnalyticsTableConfig({
      tableKey: 'explore-mode-table',
      breakdown: breakdownForPicker,
      metricColumns,
      pageLevelFilter: chartContextWithPresentation.filter,
      granularity: chartContextWithPresentation.granularity,
    });
    return config
      ? {
          config,
          context,
          onExporterReady: onTableExporterReady,
          onMetricColumnOrderChange: handleMetricColumnOrderChange,
        }
      : { config: null };
  }, [
    chartContextWithPresentation.filter,
    chartContextWithPresentation.granularity,
    chartContextWithPresentation.metricVariant,
    chartSpec,
    breakdownForPicker,
    handleMetricColumnOrderChange,
    isL7SmoothingEnabled,
    noTableMetricLabel,
    onTableExporterReady,
    tableColumns,
  ]);

  const getBreakdownLabel = useCallback(
    (dimension: TRAQIV2Dimension): FormattedText => translate(getDimensionRenderer(dimension).name),
    [translate],
  );

  const filterDrawerDimensions = useMemo(() => {
    const allFilterDims = withoutSupersededDimensions(
      dimensions,
      raqiFilters.map(({ dimension }) => dimension),
    )
      .filter(
        (dim) =>
          dim !== RAQIV2Dimension.CustomEventName &&
          dim !== RAQIV2UIPseudoDimension.AggregationType,
      )
      .flatMap((dim) => getFilterBarDimensionForRAQIV2Dimension(dim) ?? []);

    // Pseudo-dimensions (e.g. TopCountries) can map to the same filter bar dimension
    // as their underlying dimension (e.g. Country), producing duplicates.
    // Dynamic filter dimensions (e.g., TransactionType, CustomField*) are kept here
    // even in operations mode: the chart-level filter button is wrapped in a
    // SourceMetricContextProvider below that supplies the union of source metrics
    // to useCurrentAnalyticsPageContextMetrics(), which dynamic filter UIs need
    // to fetch their option values.
    return [...new Set(allFilterDims)];
  }, [dimensions, raqiFilters]);

  const dispatchSidebarAction = useCallback(
    (action: ChartConfiguratorSidebarAction) => {
      switch (action.type) {
        case 'select-metric':
          setMetric(action.metric);
          return;
        case 'set-computed-metric':
          setComputedMetricWithSmoothing(action.computedMetric);
          return;
        case 'set-source-filter':
          handleSourceChange(action.sourceFilter);
          return;
        case 'set-custom-event-filters':
          onFiltersChange(action.filters);
          return;
        case 'toggle-operations':
          handleOperationsToggleChange(action.isOn);
          return;
        case 'select-chart-type':
          setChartTypeOverride(action.chartType);
          return;
        case 'select-chart-type-with-granularity':
          setChartTypeWithGranularity(action.chartType, action.granularity);
          return;
        case 'select-granularity':
          setGranularity(action.granularity);
          return;
        case 'set-breakdown': {
          setBreakdownAndMetricVariant(action.breakdown);
          return;
        }
        case 'set-overlay-option':
          setOverlayOption(action.overlayOption);
          return;
        case 'set-benchmark-type':
          setBenchmarkOverlayType(action.benchmarkType);
          return;
        case 'set-comparison-offset':
          setComparisonOffset(action.comparisonOffset);
          return;
        case 'set-comparison-custom-start-date':
          setComparisonCustomStartDate(action.comparisonCustomStartDate);
          return;
        case 'set-smoothing-option':
          if (action.smoothingOption !== smoothingOption) {
            clearPreset();
          }
          setSmoothingOption(action.smoothingOption);
          return;
        case 'set-table-columns': {
          setTableColumns(action.tableColumns);
          return;
        }
        default:
          assertUnhandledSidebarAction(action);
      }
    },
    [
      handleOperationsToggleChange,
      handleSourceChange,
      onFiltersChange,
      setBenchmarkOverlayType,
      setBreakdownAndMetricVariant,
      setChartTypeOverride,
      setChartTypeWithGranularity,
      setComparisonCustomStartDate,
      setComparisonOffset,
      setComputedMetricWithSmoothing,
      setGranularity,
      setMetric,
      setOverlayOption,
      setSmoothingOption,
      setTableColumns,
      smoothingOption,
      clearPreset,
    ],
  );

  // Every prop that's identical between the desktop sidebar and the mobile
  // bottom-sheet sidebar. The two call sites only differ on `variant` (sheet vs
  // inline) and `onCollapse` (desktop only), so we keep just those on the
  // individual elements below.
  const sharedSidebarProps = useMemo<ChartConfiguratorSidebarProps>(
    () => ({
      dispatch: dispatchSidebarAction,
      metricControls: {
        metric,
        computedMetric: effectiveComputedMetric,
        availableMetrics: isTableMode ? tableAvailableMetrics : availableMetrics,
        constraintMetrics: displaySourceMetrics,
        sourceFilterResource: resource,
        sourceFilterDimensionsByMetric,
        ...(isOperationsToggleOn
          ? {
              mode: 'operations' as const,
            }
          : isCustomEventsMode
            ? {
                mode: 'custom-events' as const,
                sourceFilter,
                customEventResource: resource,
                filters,
                autoFocusEventName: didAutoSelectCustomEvents,
              }
            : {
                mode: 'metric' as const,
                sourceFilter,
                filteredMetrics,
              }),
      },
      chartControls: {
        chartType: selectedChartType,
        availableChartTypes,
        supportedChartTypes,
        chartTypeSupport,
      },
      granularityControls: {
        chartContext,
        granularitySelection,
      },
      breakdownControls: {
        breakdownDimensions: breakdownOptionDimensions,
        breakdown: breakdownForPicker,
        metricVariant: supportedMetricVariant,
        getBreakdownLabel,
      },
      overlayControls: {
        isEnabled: true,
        overlayOption,
        benchmarkType: benchmarkOverlayType,
        availableBenchmarkTypes,
        comparisonOffset,
        comparisonCustomStartDate,
        overlayAvailability: effectiveOverlayAvailability,
      },
      smoothingControls: {
        smoothingOption,
        isL7SmoothingDisabled: isL7SmoothingDisabledFlag,
        l7SmoothingDisabledReason,
      },
      tableControls: isTableMode
        ? {
            mode: 'table',
            tableColumns,
          }
        : { mode: 'chart' },
    }),
    [
      availableBenchmarkTypes,
      availableChartTypes,
      availableMetrics,
      benchmarkOverlayType,
      breakdownForPicker,
      breakdownOptionDimensions,
      chartTypeSupport,
      comparisonCustomStartDate,
      comparisonOffset,
      didAutoSelectCustomEvents,
      dispatchSidebarAction,
      displaySourceMetrics,
      effectiveComputedMetric,
      effectiveOverlayAvailability,
      filteredMetrics,
      filters,
      getBreakdownLabel,
      granularitySelection,
      isCustomEventsMode,
      isL7SmoothingDisabledFlag,
      isOperationsToggleOn,
      isTableMode,
      l7SmoothingDisabledReason,
      metric,
      supportedMetricVariant,
      overlayOption,
      resource,
      selectedChartType,
      chartContext,
      smoothingOption,
      sourceFilter,
      sourceFilterDimensionsByMetric,
      supportedChartTypes,
      tableAvailableMetrics,
      tableColumns,
    ],
  );

  // "Create alert" deep link for the current Explore Mode selection. There's no
  // predefined-chart spec here, so synthesize one from the live chart context +
  // display metric. Gated to simple (non-computed) metrics — alerts can't target
  // a formula — and the hook returns undefined (item hidden) when the
  // user/universe/metric aren't alert-eligible.
  const createAlertSpec = useMemo(
    () =>
      displayMetric && !isActiveMetricComputed ? { ...chartContext, metric: displayMetric } : null,
    [chartContext, displayMetric, isActiveMetricComputed],
  );
  const createAlertAction = useCreateAlertAction(createAlertSpec);
  const createAlertLabel = translate(
    translationKey('Action.CreateAlertFromChart', TranslationNamespace.Analytics),
  );
  const openCreateAlert = useCallback(() => {
    if (createAlertAction) {
      window.open(createAlertAction.href, '_blank', 'noopener,noreferrer');
    }
  }, [createAlertAction]);

  const addToDashboardMissingMetricLabel = tPendingTranslation(
    'Pick a metric first',
    'Tooltip explaining why Explore Mode cannot add the current chart to a custom dashboard yet.',
    translationKey('Description.AddToDashboardMissingMetric', TranslationNamespace.Analytics),
  );
  const addToDashboardInvalidFormulaLabel = tPendingTranslation(
    'Fix the formula before adding this chart.',
    'Tooltip explaining that a computed metric chart must be valid before it can be added to a dashboard.',
    translationKey('Description.AddToDashboardInvalidFormula', TranslationNamespace.Analytics),
  );
  const addToDashboardUnsupportedLabel = tPendingTranslation(
    "This chart can't be added to a dashboard yet.",
    'Tooltip explaining that the current Explore Mode chart configuration cannot be persisted to a custom dashboard.',
    translationKey('Description.AddToDashboardUnsupportedChart', TranslationNamespace.Analytics),
  );

  const capturedDashboardTile = useMemo<ChartTileConfig | null>(() => {
    if (!displayMetric || !resolvedMetricForQuery || isComputedMetricError) {
      return null;
    }
    return buildChartTileFromEditor({
      tileId: createTileId(),
      metric: displayMetric,
      metricVariant: customEventFiltersToMetricVariant(filters),
      computedMetric: isActiveMetricComputed ? effectiveComputedMetric : null,
      chartType: selectedChartType,
      breakdownDimensions: breakdownForPicker.length > 0 ? breakdownForPicker : undefined,
      granularity: chartContext.granularity,
      overlayOption,
      benchmarkType: benchmarkOverlayType,
      comparisonOffset,
      comparisonCustomStartDate,
      smoothingOption: isL7SmoothingEnabled ? smoothingOption : 'none',
      filters,
      tableColumns,
    });
  }, [
    benchmarkOverlayType,
    breakdownForPicker,
    chartContext.granularity,
    comparisonCustomStartDate,
    comparisonOffset,
    displayMetric,
    effectiveComputedMetric,
    filters,
    isActiveMetricComputed,
    isComputedMetricError,
    isL7SmoothingEnabled,
    overlayOption,
    resolvedMetricForQuery,
    selectedChartType,
    smoothingOption,
    tableColumns,
  ]);
  const addToDashboardDisabledReason = !displayMetric
    ? addToDashboardMissingMetricLabel
    : isComputedMetricError
      ? addToDashboardInvalidFormulaLabel
      : capturedDashboardTile
        ? undefined
        : addToDashboardUnsupportedLabel;

  // The action list is the single source of truth for the page header
  // CTAs. Order in this array matches left-to-right order in the rendered
  // header for inline buttons; menu items collect into the overflow popover
  // in declaration order. See ExploreModeCTAs for the action shape.
  //
  // Promotion rules encoded here:
  //   • View Events takes the primary slot whenever it's visible (custom
  //     events / economy / funnel metrics). The component itself returns
  //     null for other metrics, so listing it unconditionally is safe.
  //   • Share takes the primary slot in all other cases. When View Events
  //     is visible, Share collapses into the overflow menu.
  //   • Close is always Standard — it's a navigational escape hatch, not
  //     a primary action.
  const ctaActions = useMemo<readonly ExploreModeCtaAction[]>(() => {
    const items: ExploreModeCtaAction[] = [];

    items.push({
      kind: 'view-events',
      id: 'view-events',
      variant: 'Emphasis',
      metric: displayMetric,
    });

    if (showViewEvents) {
      items.push({
        kind: 'menu-item',
        id: 'share',
        label: shareLabel,
        onSelect: handleShare,
        // The menu closes on select, so CTAs flashes "Copied!" on the
        // overflow trigger instead of on the item itself.
        feedback: { selectedLabel: copiedLabel },
      });
    } else {
      items.push({
        kind: 'button',
        id: 'share',
        variant: 'Emphasis',
        label: shareLabel,
        onClick: handleShare,
        feedback: {
          hoverLabel: shareTooltipLabel,
          selectedLabel: copiedLabel,
        },
      });
    }

    items.push({
      kind: 'custom-button',
      id: 'add-to-dashboard',
      variant: 'Standard',
      render: () => (
        <AddToDashboardPickerCta
          universeId={resource.id}
          capturedTile={capturedDashboardTile}
          isDisabled={!capturedDashboardTile}
          disabledReason={addToDashboardDisabledReason}
        />
      ),
    });

    items.push({
      kind: 'link',
      id: 'close',
      variant: 'Standard',
      label: closeLabel,
      href: closeHref,
    });

    items.push({
      kind: 'menu-item',
      id: 'download-csv',
      label: downloadCsvLabel,
      disabled: !canExport,
      onSelect: handleExport,
    });

    if (createAlertAction) {
      items.push({
        kind: 'menu-item',
        id: 'create-alert',
        label: createAlertLabel,
        onSelect: openCreateAlert,
      });
    }

    items.push({
      kind: 'menu-item',
      id: 'view-source-query',
      label: viewSourceQueryLabel,
      disabled: !chartSpec,
      onSelect: handleOpenSourceDialog,
    });

    return items;
  }, [
    displayMetric,
    showViewEvents,
    shareLabel,
    shareTooltipLabel,
    copiedLabel,
    handleShare,
    closeLabel,
    closeHref,
    downloadCsvLabel,
    canExport,
    handleExport,
    createAlertAction,
    createAlertLabel,
    openCreateAlert,
    resource.id,
    capturedDashboardTile,
    addToDashboardDisabledReason,
    viewSourceQueryLabel,
    chartSpec,
    handleOpenSourceDialog,
  ]);

  const sidebarPropsForShell = isMobile
    ? { ...sharedSidebarProps, variant: 'sheet' as const }
    : sharedSidebarProps;

  const previewTitleOptions = useMemo(
    () => ({
      customEventName: selectedCustomEventNameForTitle,
      formatAsL7Smoothed: isL7SmoothingEnabled,
    }),
    [isL7SmoothingEnabled, selectedCustomEventNameForTitle],
  );
  const previewChartOptions = useMemo(() => {
    const presetConfig = preset ? getChartConfigFromPredefinedChart(preset) : null;
    const isL7Preset =
      presetConfig?.computedMetric && isPureL7SmoothingComputedMetric(presetConfig.computedMetric);
    const baseChartConfig = getL7BaseChartConfigForMetric(displayMetric);
    const baseMetadataConfig =
      baseChartConfig?.titleKeyByGranularity?.[chartContext.granularity] ||
      baseChartConfig?.definitionTooltipKeyByGranularity?.[chartContext.granularity]
        ? baseChartConfig
        : null;
    // Smoothing changes the title, not the underlying metric definition.
    const metadataConfig = isL7Preset ? baseChartConfig : (presetConfig ?? baseMetadataConfig);
    return {
      chartConfig: presetConfig,
      titleKey:
        metadataConfig?.titleKeyByGranularity?.[chartContext.granularity] ??
        (metadataConfig ? getTitleKeyFromPredefinedChart(metadataConfig) : undefined),
      definitionTooltipKey:
        metadataConfig?.definitionTooltipKeyByGranularity?.[chartContext.granularity] ??
        (metadataConfig ? getTooltipKeyFromPredefinedChart(metadataConfig) : undefined),
      quotaConfig: overlayOption === 'quota' ? quotaConfigForDisplayMetric : undefined,
      onSelectChartRegion,
      onChartDataUpdated,
      chartHeight: 450,
      chartLocation: 'explore-mode' as const,
    };
  }, [
    chartContext.granularity,
    displayMetric,
    onChartDataUpdated,
    onSelectChartRegion,
    overlayOption,
    preset,
    quotaConfigForDisplayMetric,
  ]);
  const previewEmptyState = useMemo(
    () => ({
      titleLabel: isOperationsToggleOn
        ? (builderFormulaLabel ?? untitledFormulaLabel)
        : emptyStateTitleLabel,
      subtitleLabel: emptyStateSubtitleLabel,
      isError: isComputedMetricError,
      errorDescription: isComputedMetricError ? computedMetricErrorDescription : undefined,
    }),
    [
      builderFormulaLabel,
      computedMetricErrorDescription,
      emptyStateSubtitleLabel,
      emptyStateTitleLabel,
      isComputedMetricError,
      isOperationsToggleOn,
      untitledFormulaLabel,
    ],
  );

  const topBarSlot = (
    <div className={`${topBar} gap-medium padding-y-large`}>
      <div className={`${topBarLeft} gap-medium`}>
        <ChartConfiguratorDateRangeControl
          dateRangeOptions={dateRangeOptions}
          onChangePreset={handleDateRangePresetChange}
          onChangeCustomRange={handleCustomDateRangeChange}
        />
        {filterDrawerDimensions.length > 0 && (
          <SourceMetricContextProvider metrics={chartContextApiMetrics}>
            <ExplorePageFilterButton
              resource={resource}
              dimensions={filterDrawerDimensions}
              filters={filters}
              onFiltersChange={onFiltersChange}
              onResetAllFilters={clearAllFilters}
            />
          </SourceMetricContextProvider>
        )}
        {!isMobile && isSidebarCollapsed && (
          <div className={configureIconWrapper}>
            <Tooltip
              title={showCollapseNux ? configureNuxTooltipLabel : configureIconAriaLabel}
              position='bottom-center'
              delayDurationMs={showCollapseNux ? 0 : undefined}
              open={showCollapseNux || undefined}>
              <TooltipTrigger asChild>
                <IconButton
                  variant='Standard'
                  size='Medium'
                  icon='icon-regular-three-sliders-horizontal'
                  ariaLabel={configureIconAriaLabel}
                  onClick={handleExpandSidebar}
                />
              </TooltipTrigger>
            </Tooltip>
          </div>
        )}
      </div>
      <div className={`${topBarRight} gap-medium`}>
        <ExploreModeAnnotationsControl
          resourceType={resource.type}
          className={`${topBarDropdownWrapper} gap-xsmall`}
          selectedAnnotationOptions={annotationOptions}
          onAnnotationOptionsChange={setAnnotationOptions}
        />
        {isMobile && (
          <div className={configureIconWrapper}>
            <Tooltip title={configureIconAriaLabel} position='bottom-center'>
              <TooltipTrigger asChild>
                <IconButton
                  variant='Standard'
                  size='Medium'
                  icon='icon-regular-three-sliders-horizontal'
                  ariaLabel={configureIconAriaLabel}
                  onClick={handleOpenConfigureSheet}
                />
              </TooltipTrigger>
            </Tooltip>
          </div>
        )}
      </div>
    </div>
  );

  const preview = (
    <>
      {filterDrawerDimensions.length > 0 && (
        <div className='padding-top-small'>
          <ExperienceAnalyticsFilterChips
            dimensions={filterDrawerDimensions}
            knownRAQIDimensionsShownElsewhere={sourceOwnedFilterDimensions}
          />
        </div>
      )}

      <div className={`${chartBody} padding-bottom-xxlarge`}>
        <ChartConfiguratorPreview
          chartSpec={chartSpec}
          displayMetric={displayMetric}
          selectedChartType={selectedChartType}
          computedMetricChartTitleLabel={computedMetricChartTitleLabel}
          titleOptions={previewTitleOptions}
          overlayOption={overlayOption}
          benchmarkType={benchmarkOverlayType}
          comparisonOffset={comparisonOffset}
          comparisonCustomStartDate={comparisonCustomStartDate}
          tableOptions={tableOptions}
          chartOptions={previewChartOptions}
          emptyState={previewEmptyState}
        />
      </div>
    </>
  );

  const pageContent = (
    <div className={root}>
      <div className='flex flex-col gap-medium margin-bottom-medium medium:flex-row medium:items-center medium:justify-between'>
        {/* The Hub page chrome already renders the "Explore" page title
            in the standard layout, so we only show the subtitle here. */}
        <p className={`${subtitle} min-width-0`}>{exploreSubtitleLabel}</p>
        <ExploreModeCTAs actions={ctaActions} moreOptionsLabel={moreOptionsLabel} />
      </div>
      <div className='width-full'>
        <StatusBanners bannerConfigs={activeBanners} universeId={resource.id} />
      </div>
      <ChartConfigurator
        className={configuratorShell}
        contentClassName={layout}
        sidebarProps={sidebarPropsForShell}
        topBarSlot={topBarSlot}
        preview={preview}
        previewClassName={isMobile ? mobileChartArea : chartArea}
        renderSidebar={({ sidebar, sidebarProps }) => {
          if (isMobile) {
            return (
              <ExploreModeMobileWrapper
                isOpen={isConfigureSheetOpen}
                onOpenChange={setIsConfigureSheetOpen}>
                {sidebar}
              </ExploreModeMobileWrapper>
            );
          }

          if (isSidebarCollapsed) {
            return null;
          }

          return <ChartConfiguratorSidebar onCollapse={handleCollapseSidebar} {...sidebarProps} />;
        }}
      />
    </div>
  );

  return (
    <>
      {pageContent}
      <ExploreModeSourceQueryDialog
        open={sourceDialogOpen}
        specJson={specJson}
        viewSourceQueryLabel={viewSourceQueryLabel}
        copyLabel={copyLabel}
        copiedLabel={copiedLabel}
        closeLabel={closeLabel}
        onClose={handleCloseSourceDialog}
      />
    </>
  );
};

type ExploreModeSidebarPageProps = {
  readonly allowedMetrics: readonly TChartConfiguratorMetrics[];
  readonly launchIntent: ExploreModeLaunchIntent;
};

const ExploreModeSidebarPage: FC<ExploreModeSidebarPageProps> = ({
  allowedMetrics,
  launchIntent,
}) => {
  'use memo';

  const { preset, priorUri, clearPreset } = launchIntent;
  const controlledConfigurator = useExploreControlledChartConfiguratorCoreUrlSync({
    allowedMetrics,
    availableChartTypes: ChartConfiguratorChartTypeOrder,
  });
  const {
    displayMetric,
    displaySourceMetrics,
    isTableModeFromUrl,
    dateRangeOptions,
    hasUnsupportedSourceMetrics,
    hasSharedDateRanges,
  } = controlledConfigurator;

  // Validate URL breakdowns against the URL's chart type until navigation completes.
  const dimensions = useMemo(
    () =>
      getSharedChartConfiguratorDimensions(
        displaySourceMetrics,
        isTableModeFromUrl ? exploreTableDimensionOptions : undefined,
      ),
    [displaySourceMetrics, isTableModeFromUrl],
  );

  const timeRangeOptions = useMemo(
    () =>
      buildConfiguratorPageTimeRangeOptions({
        dateRangeOptions,
        displaySourceMetrics,
      }),
    [dateRangeOptions, displaySourceMetrics],
  );
  // Per-source-card filter drawers are wrapped in SourceMetricContextProvider
  // (see ChartConfiguratorMetricSourceCard), so dynamic filter dimensions like
  // TransactionType, CustomField1-3, and ItemSku resolve their option queries
  // against the source's specific metric. Unlike the chart-level filter drawer
  // (filterDrawerDimensions above), we keep dynamic dimensions here so source
  // cards expose event-specific filters (e.g., Economy/transaction events).
  //
  // CustomEventName is excluded as a defensive measure (it is already marked
  // isExploreModeDisabled in the codegen config). AggregationType is only
  // suppressed for CustomEventsV2 because that source card has a dedicated
  // Aggregation control in ChartConfiguratorCustomEventControls; other metrics that
  // happen to support AggregationType still get it as a regular filter
  // dimension because they have no equivalent dedicated control.
  const sourceFilterDimensionsByMetric = useMemo<SourceFilterDimensionsByMetric>(
    () => getChartConfiguratorSourceFilterDimensionsByMetric(allowedMetrics),
    [allowedMetrics],
  );

  const resource = useUniverseResource();
  const surfaceAnnotationOptions = useMemo(() => getExploreSurfaceAnnotationOptions(), []);
  const pageConfig: CreatorAnalyticsPageSurfaceConfig = useMemo(
    () => ({
      resourceTypes: [resource.type],
      filterDimensions: dimensions,
      breakdownDimensions: toSelectableBreakdownDimensions(dimensions),
      timeRangeOptions,
      surfaceAnnotationOptions,
      body: [],
    }),
    [resource.type, dimensions, timeRangeOptions, surfaceAnnotationOptions],
  );

  const sidebarPageContent = (
    <SidebarPageContent
      controlledConfigurator={controlledConfigurator}
      displayMetric={displayMetric}
      displaySourceMetrics={displaySourceMetrics}
      hasUnsupportedSourceMetrics={hasUnsupportedSourceMetrics}
      hasSharedDateRanges={hasSharedDateRanges}
      preset={preset}
      dimensions={dimensions}
      resource={resource}
      dateRangeOptions={dateRangeOptions}
      availableMetrics={[...allowedMetrics]}
      sourceFilterDimensionsByMetric={sourceFilterDimensionsByMetric}
      priorUri={priorUri}
      clearPreset={clearPreset}
    />
  );

  return (
    <UniversePerformanceRaqiClientProvider>
      <AnalyticsContextLayerInnerProvider config={pageConfig}>
        <AnalyticsAlertClientProvider client={analyticsAlertControlPlaneClient}>
          <ExploreModeAlertSelectionProvider displayMetric={displayMetric}>
            {sidebarPageContent}
          </ExploreModeAlertSelectionProvider>
        </AnalyticsAlertClientProvider>
      </AnalyticsContextLayerInnerProvider>
    </UniversePerformanceRaqiClientProvider>
  );
};

export default withTranslation(ExploreModeSidebarPage, [
  ...wellKnownAnalyticsTranslationNamespaces,
]);
