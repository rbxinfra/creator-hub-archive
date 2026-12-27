import {
  DimensionToMetricToNamespaceMap,
  RAQIV2Dimension,
  RAQIV2DimensionDisplayConfig,
  RAQIV2DimensionValueType,
  RAQIV2SpecialDimensionRenderer,
  RAQIV2UIPseudoDimensionType,
  type TDimensionDisplayConfig,
  type TPseudoDimensionDisplayConfig,
  type TRAQIV2Dimension,
} from '@rbx/creator-hub-analytics-config';
import {
  ANALYTICS_TRANSLATION_NAMESPACE,
  CustomDimensionRendererKind,
  type DimensionMetadata,
  type DimensionValueMetadata,
  type PseudoDimensionMetadata,
  type TranslationDescriptor,
} from '../../core/types/metadata';
import { getSelectableDimensionPresetValues } from '../../core/utils/dimensionValues';

const DURATION_BUCKET_DIMENSIONS = [
  RAQIV2Dimension.SessionTimeBucket,
  RAQIV2Dimension.ServerAgeBucket,
  RAQIV2Dimension.CohortDay,
] as const;
export type ConfiguredDurationBucketDimension = (typeof DURATION_BUCKET_DIMENSIONS)[number];
const DURATION_BUCKET_DIMENSION_SET: ReadonlySet<string> = new Set(DURATION_BUCKET_DIMENSIONS);

export const isConfiguredDurationBucketDimension = (
  dimension: string,
): dimension is ConfiguredDurationBucketDimension => DURATION_BUCKET_DIMENSION_SET.has(dimension);

const COMPARISON_COMPATIBLE_DURATION_BUCKET_DIMENSIONS = [
  RAQIV2Dimension.SessionTimeBucket,
  RAQIV2Dimension.CohortDay,
] as const;
export type ConfiguredComparisonCompatibleDurationBucketDimension =
  (typeof COMPARISON_COMPATIBLE_DURATION_BUCKET_DIMENSIONS)[number];
const COMPARISON_COMPATIBLE_DURATION_BUCKET_SET: ReadonlySet<string> = new Set(
  COMPARISON_COMPATIBLE_DURATION_BUCKET_DIMENSIONS,
);

export const isConfiguredComparisonCompatibleDurationBucketDimension = (
  dimension: string,
): dimension is ConfiguredComparisonCompatibleDurationBucketDimension =>
  COMPARISON_COMPATIBLE_DURATION_BUCKET_SET.has(dimension);

export const ConfiguredAlertAnnotationSeverityDimensions = [
  RAQIV2Dimension.MemoryStoreErrorRateAlertSeverity,
  RAQIV2Dimension.MemoryStoreMemoryUsageAlertSeverity,
  RAQIV2Dimension.MemoryStoreThrottlingAlertSeverity,
] as const;
export type ConfiguredAlertAnnotationSeverityDimension =
  (typeof ConfiguredAlertAnnotationSeverityDimensions)[number];
const ALERT_ANNOTATION_SEVERITY_SET: ReadonlySet<string> = new Set(
  ConfiguredAlertAnnotationSeverityDimensions,
);

export const isConfiguredAlertAnnotationSeverityDimension = (
  dimension: string,
): dimension is ConfiguredAlertAnnotationSeverityDimension =>
  ALERT_ANNOTATION_SEVERITY_SET.has(dimension);

const EXPERIMENT_DIMENSIONS = [
  RAQIV2Dimension.Experiment,
  RAQIV2Dimension.ExperimentVariant,
  RAQIV2Dimension.ExperimentMetric,
] as const;
export type ConfiguredExperimentDimension = (typeof EXPERIMENT_DIMENSIONS)[number];
const EXPERIMENT_DIMENSION_SET: ReadonlySet<string> = new Set(EXPERIMENT_DIMENSIONS);

export const isConfiguredExperimentDimension = (
  dimension: string,
): dimension is ConfiguredExperimentDimension => EXPERIMENT_DIMENSION_SET.has(dimension);

export const isConfiguredFilterableDimension = (dimension: TRAQIV2Dimension): boolean =>
  !isConfiguredDurationBucketDimension(dimension) &&
  !isConfiguredAlertAnnotationSeverityDimension(dimension) &&
  !isConfiguredExperimentDimension(dimension);

const ALL_BASE_DIMENSIONS: ReadonlySet<string> = new Set(Object.values(RAQIV2Dimension));
const ALL_SPECIAL_RENDERERS: ReadonlySet<string> = new Set(
  Object.values(RAQIV2SpecialDimensionRenderer),
);

const isBaseDimension = (dimension: TRAQIV2Dimension): dimension is RAQIV2Dimension =>
  ALL_BASE_DIMENSIONS.has(dimension);

const isSpecialRenderer = (value: unknown): value is RAQIV2SpecialDimensionRenderer =>
  typeof value === 'string' && ALL_SPECIAL_RENDERERS.has(value);

const CUSTOM_RENDERER_BY_DIMENSION: Readonly<
  Partial<Record<TRAQIV2Dimension, CustomDimensionRendererKind>>
> = {
  [RAQIV2Dimension.JourneyVersion]: CustomDimensionRendererKind.JourneyVersion,
  [RAQIV2Dimension.AnnouncementId]: CustomDimensionRendererKind.AnnouncementId,
  [RAQIV2Dimension.AnnouncementPublishDate]: CustomDimensionRendererKind.AnnouncementPublishDate,
  [RAQIV2Dimension.AdRewardId]: CustomDimensionRendererKind.AdRewardId,
  [RAQIV2Dimension.WorkflowType]: CustomDimensionRendererKind.WorkflowType,
  [RAQIV2Dimension.FirstSeenPlaceVersion]: CustomDimensionRendererKind.FirstSeenPlaceVersion,
};

const CUSTOM_RENDERER_NAME_OVERRIDES: Readonly<
  Partial<Record<TRAQIV2Dimension, TranslationDescriptor>>
> = {
  [RAQIV2Dimension.JourneyVersion]: {
    key: 'Label.Dimension.JourneyVersion',
    namespace: ANALYTICS_TRANSLATION_NAMESPACE,
  },
  [RAQIV2Dimension.AnnouncementId]: {
    key: 'Label.Dimension.AnnouncementId',
    namespace: ANALYTICS_TRANSLATION_NAMESPACE,
  },
  [RAQIV2Dimension.AnnouncementPublishDate]: {
    key: 'Label.Dimension.AnnouncementPublishDate',
    namespace: ANALYTICS_TRANSLATION_NAMESPACE,
  },
  [RAQIV2Dimension.WorkflowType]: {
    key: 'Label.Dimension.WorkflowType',
    namespace: ANALYTICS_TRANSLATION_NAMESPACE,
  },
  [RAQIV2Dimension.FirstSeenPlaceVersion]: {
    key: 'Label.Dimension.FirstSeenPlaceVersion',
    namespace: ANALYTICS_TRANSLATION_NAMESPACE,
  },
};

const hasPseudoDimensionConfig = (
  config: TDimensionDisplayConfig<string> | TPseudoDimensionDisplayConfig,
): config is TPseudoDimensionDisplayConfig => 'pseudoDimensionConfig' in config;

const resolvePseudoDimensionMetadata = (
  config: TDimensionDisplayConfig<string> | TPseudoDimensionDisplayConfig,
): PseudoDimensionMetadata | undefined => {
  if (!hasPseudoDimensionConfig(config)) {
    return undefined;
  }
  const { pseudoDimensionConfig } = config;
  if (pseudoDimensionConfig.type === RAQIV2UIPseudoDimensionType.MetricFanout) {
    return {
      type: 'MetricFanout',
      supportedDimensionValues: pseudoDimensionConfig.supportedDimensionValues,
      totalSeries: pseudoDimensionConfig.totalSeries,
    };
  }
  return {
    type: 'TopNBreakdown',
    n: pseudoDimensionConfig.n,
    filterAndBreakdownDimension: pseudoDimensionConfig.filterAndBreakdownDimension,
    orderConfig: pseudoDimensionConfig.orderConfig,
    limitTimeRange: pseudoDimensionConfig.limitTimeRange,
    showOther: pseudoDimensionConfig.showOther,
  };
};

const dimensionMetadataCache = new Map<TRAQIV2Dimension, DimensionMetadata>();

export const resolveConfiguredDimensionValues = (
  config: TDimensionDisplayConfig<string>,
): DimensionValueMetadata[] | undefined => {
  const presets = new Set(
    config.valueType === RAQIV2DimensionValueType.Dynamic
      ? []
      : Object.values(config.dimensionValues),
  );
  const keysByValue =
    typeof config.renderer === 'object' ? config.renderer.breakdownValueKeys : undefined;
  const knownValues = new Set([
    ...presets,
    ...Object.keys(keysByValue ?? {}),
    ...Object.keys(config.filterSupported ?? {}),
  ]);
  if (config.valueType === RAQIV2DimensionValueType.Dynamic && knownValues.size === 0) {
    return undefined;
  }
  return Array.from(knownValues, (value): DimensionValueMetadata => {
    const keys = keysByValue?.[value];
    return {
      value,
      filterSupported: config.filterSupported?.[value] ?? true,
      ...(keys?.name ? { label: keys.name } : {}),
      ...(keys?.tooltip ? { tooltip: keys.tooltip } : {}),
      ...(!presets.has(value) ? { dataOnly: true } : {}),
    };
  });
};

export const resolveDimensionMetadata = (dimension: TRAQIV2Dimension): DimensionMetadata => {
  const cached = dimensionMetadataCache.get(dimension);
  if (cached) {
    return cached;
  }

  const displayConfig: TDimensionDisplayConfig<string> | TPseudoDimensionDisplayConfig =
    RAQIV2DimensionDisplayConfig[dimension];
  const customRendererKind = CUSTOM_RENDERER_BY_DIMENSION[dimension];
  const name = CUSTOM_RENDERER_NAME_OVERRIDES[dimension] ?? displayConfig.name;
  const namespacesByMetric = isBaseDimension(dimension)
    ? DimensionToMetricToNamespaceMap[dimension]
    : undefined;
  const pseudoDimensionConfig = resolvePseudoDimensionMetadata(displayConfig);

  const values = resolveConfiguredDimensionValues(displayConfig);
  let optionOrder: string[] | undefined;
  let specialRenderer: RAQIV2SpecialDimensionRenderer | undefined;
  let descriptionKey = undefined;
  let emptyFilterKey = undefined;

  if (
    displayConfig.valueType === RAQIV2DimensionValueType.Enum ||
    displayConfig.valueType === RAQIV2DimensionValueType.DynamicWithPreset
  ) {
    const { renderer } = displayConfig;
    const hasSpecialRenderer = isSpecialRenderer(renderer);
    const staticRenderer = hasSpecialRenderer ? undefined : renderer;
    specialRenderer = hasSpecialRenderer ? renderer : undefined;
    descriptionKey = staticRenderer?.dimensionDescriptionKey;
    emptyFilterKey = staticRenderer?.emptyFilterKey;
    if (typeof displayConfig.breakdownOrdering === 'object') {
      const rawOrder =
        displayConfig.breakdownOrdering.completeOrder ??
        displayConfig.breakdownOrdering.partialOrder;
      const supportedSet = new Set(
        getSelectableDimensionPresetValues({ values }).map((entry) => entry.value),
      );
      optionOrder = rawOrder ? rawOrder.filter((opt) => supportedSet.has(opt)) : undefined;
    }
  } else if (isSpecialRenderer(displayConfig.renderer)) {
    specialRenderer = displayConfig.renderer;
  }

  const descriptionDocLinkKey =
    dimension === RAQIV2Dimension.UserSegmentationPayerStatus ? 'filterByMetricsGuide' : undefined;

  const resolved: DimensionMetadata = {
    id: dimension,
    name,
    singular: displayConfig.singular,
    isUiFilterOnly: displayConfig.isUiFilterOnly,
    isFilterable: isConfiguredFilterableDimension(dimension),
    isDurationBucket: isConfiguredDurationBucketDimension(dimension),
    ...(isConfiguredDurationBucketDimension(dimension)
      ? {
          durationBucketKind: (
            {
              [RAQIV2Dimension.SessionTimeBucket]: 'seconds',
              [RAQIV2Dimension.ServerAgeBucket]: 'minuteRange',
              [RAQIV2Dimension.CohortDay]: 'days',
            } as const
          )[dimension],
        }
      : {}),
    filterGroup: displayConfig.filterGroup,
    supportedFilterOperations: displayConfig.supportedFilterOperations,
    valueType: displayConfig.valueType,
    ...(values ? { values } : {}),
    ...(optionOrder ? { optionOrder } : {}),
    breakdownOrdering: displayConfig.breakdownOrdering,
    ...(specialRenderer ? { specialRenderer } : {}),
    ...(customRendererKind ? { customRendererKind } : {}),
    ...(descriptionKey ? { descriptionKey } : {}),
    ...(descriptionDocLinkKey ? { descriptionDocLinkKey } : {}),
    ...(emptyFilterKey ? { emptyFilterKey } : {}),
    ...(namespacesByMetric ? { namespacesByMetric } : {}),
    ...(pseudoDimensionConfig ? { pseudoDimensionConfig } : {}),
  };

  dimensionMetadataCache.set(dimension, resolved);
  return resolved;
};
