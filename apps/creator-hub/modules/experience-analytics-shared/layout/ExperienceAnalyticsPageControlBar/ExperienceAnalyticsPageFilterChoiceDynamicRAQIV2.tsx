'use memo';

import { useMemo, useCallback, useEffect } from 'react';
import {
  areCoreFilterPrerequisitesSatisfied,
  computeCoreScopingFilters,
  getCoreDynamicFilterMultipleSelectConfig,
} from '@rbx/creator-analytics/core';
import { RAQIV2Dimension } from '@rbx/creator-hub-analytics-config';
import { translationKey } from '@modules/analytics-translations/wrapperFunctions';
import FilterDrawerEnumChoice from '@modules/charts-generic/components/FilterDrawer/FilterDrawerEnumChoice';
import FilterStringChoice, {
  BlankHandlingType,
} from '@modules/charts-generic/components/FilterStringChoice';
import MultiComboboxTypeahead from '@modules/charts-generic/components/MultiComboboxTypeahead';
import type { RAQIV2APIQueryFilter, RAQIV2QueryFilter } from '@modules/clients/analytics';
import { TranslationNamespace } from '@modules/miscellaneous/localization';
import { isValidEnumValue } from '@modules/miscellaneous/utils/enumUtils';
import legacyFiltersToRAQIV2 from '../../adapters/legacyFiltersToRAQIV2';
import getDimensionRenderer from '../../components/getDimensionRenderer';
import OnboardingTipsCarousel from '../../components/OnboardingTips/OnboardingTipsCarousel';
import type { DynamicEnumFilterDimensionConfigV2 } from '../../constants/FilterDimensionConfig';
import { OnboardingFeatureKey, OnboardingStepKey } from '../../constants/onboardingTipsConfigs';
import { useAnalyticsCurrentBreakdownBundleUnfiltered } from '../../context/AnalyticsCurrentBreakdownBundleProvider';
import useCurrentAnalyticsPageContextMetrics from '../../hooks/useCurrentAnalyticsPageContextMetrics';
import { isPlaceVersionBreakdownActive } from '../../hooks/useFilterBreakdownCorrelation';
import useRAQIV2DimensionChoiceRenderBundle from '../../hooks/useRAQIV2DimensionChoiceRenderBundle';
import useRAQIV2TranslationDependencies from '../../hooks/useRAQIV2TranslationDependencies';
import RAQIV2FilterRenderPosition from '../../types/RAQIV2FilterRenderPosition';
import filterPositionOnPageByDimension, {
  SearchableControlsFilterBarDimensions,
} from '../../utils/filterPositionOnPageByDimension';
import { coercePlaceFilterValues, getImpliedParentPlaceId } from '../../utils/placeFilterOptions';
import sortPlaceVersionFilterOptionsDescending from '../../utils/sortPlaceVersionFilterOptionsDescending';
import type ExperienceAnalyticsPageFilterChoiceProps from './ExperienceAnalyticsPageFilterChoiceProps';
import {
  FILTER_PREREQUISITES,
  type UIFilters,
  type UIFilterValueChangeOptions,
} from './filterUtils';

const NON_SCOPING_DIMENSIONS: ReadonlySet<string> = new Set([RAQIV2Dimension.Keyword]);

// UI pseudo-dimensions (e.g. percentile) are not valid gateway filters.
const isApiDimension = (dimension: string): dimension is RAQIV2Dimension =>
  isValidEnumValue(RAQIV2Dimension, dimension);

/**
 * The filters that narrow `dimension`'s option lookup: the user's other
 * selections, minus `dimension` itself, its dependent children, and
 * dimensions that never scope.
 */
const getScopingFilters = (
  filtersV2: readonly RAQIV2QueryFilter[],
  dimension: DynamicEnumFilterDimensionConfigV2['raqiDimension'],
): RAQIV2APIQueryFilter[] =>
  computeCoreScopingFilters(
    filtersV2,
    dimension,
    FILTER_PREREQUISITES,
    NON_SCOPING_DIMENSIONS,
    isApiDimension,
  );

const ErrorReportNewErrorsSinceOnboardingAnchor = () => (
  <OnboardingTipsCarousel
    featureKey={OnboardingFeatureKey.CreatorHubAnalyticsErrorReportRules}
    stepKey={OnboardingStepKey.ErrorReportNewErrorsSinceFilter}
  />
);

type ExperienceAnalyticsPageFilterChoiceDynamicRAQIV2Props =
  ExperienceAnalyticsPageFilterChoiceProps & {
    config: DynamicEnumFilterDimensionConfigV2;
  };

export const getDynamicFilterMultipleSelectConfig = (
  raqiDimension: DynamicEnumFilterDimensionConfigV2['raqiDimension'],
  effectiveSingular: boolean,
) =>
  getCoreDynamicFilterMultipleSelectConfig(
    raqiDimension,
    effectiveSingular,
    RAQIV2Dimension.PlaceVersion,
  );

const ExperienceAnalyticsPageFilterChoiceDynamicRAQIV2 = ({
  resource,
  uiFilters,
  onUIFilterValueChange,
  filterBarDimension,
  config: { raqiDimension, singular },
  className,
  filterPositionOverrides,
}: ExperienceAnalyticsPageFilterChoiceDynamicRAQIV2Props) => {
  const skipSingularAutoSelect =
    raqiDimension === RAQIV2Dimension.PlaceVersion ||
    raqiDimension === RAQIV2Dimension.FirstSeenPlaceVersion;
  const effectiveSingular = skipSingularAutoSelect ? false : Boolean(singular);
  const { controlBarMultipleSelect, filterDrawerMultipleSelect } =
    getDynamicFilterMultipleSelectConfig(raqiDimension, effectiveSingular);

  const filtersV2 = useMemo(() => legacyFiltersToRAQIV2(uiFilters), [uiFilters]);
  const filter = useMemo(
    () => filtersV2.find((f) => f.dimension === raqiDimension),
    [filtersV2, raqiDimension],
  );

  // The user's own selections that narrow this dimension's option lookup (e.g.
  // a selected Place scoping PlaceVersion options). `scopingFilters` below adds
  // the implied parent Place on top of these.
  const selectedScopingFilters = useMemo(
    () => getScopingFilters(filtersV2, raqiDimension),
    [filtersV2, raqiDimension],
  );
  const {
    name: dimensionNameKey,
    getBreakdownDescription,
    renderEmpty,
    getEmptyFilterValuesTooltip,
  } = getDimensionRenderer(raqiDimension);
  const translationDependencies = useRAQIV2TranslationDependencies();
  const { translate } = translationDependencies;
  const name = translate(dimensionNameKey);
  const searchPlaceholder = translate(
    translationKey('Placeholder.SearchByDimension', TranslationNamespace.Analytics),
    { dimensionName: name },
  );
  const description = getBreakdownDescription?.(translationDependencies);

  // `useCurrentAnalyticsPageContextMetrics` returns `null` until the page
  // surface context resolves (e.g. mid-mount on the explore page in computed
  // metric mode, or while the metric URL param is being parsed). Treat that
  // window as "still loading the metric context" rather than crashing — the
  // hook will re-run once metrics arrive, and the empty-metrics branch in
  // `useRAQIV2DimensionValuesRequest` short-circuits the network call so we
  // don't fire a request without a metric to scope option values to.
  const contextMetrics = useCurrentAnalyticsPageContextMetrics();
  const safeContextMetrics = useMemo(() => contextMetrics ?? [], [contextMetrics]);
  const isContextMetricsUnresolved = contextMetrics === null || contextMetrics.length === 0;

  // Place Version needs a parent Place. With no Place selected and exactly one
  // Place option, use that place as an implied parent: it scopes the version
  // lookup and is written only together with a version the user picks, never
  // on its own (see `getImpliedParentPlaceId`).
  const requiresParentPlace =
    FILTER_PREREQUISITES[raqiDimension]?.includes(RAQIV2Dimension.Place) ?? false;
  const needsImpliedParentPlace =
    requiresParentPlace &&
    !selectedScopingFilters.some((f) => f.dimension === RAQIV2Dimension.Place);
  // Same scoping as the Place control itself, so the two lookups share a request.
  const placeScopingFilters = useMemo(
    () => getScopingFilters(filtersV2, RAQIV2Dimension.Place),
    [filtersV2],
  );
  // No metrics skips the request when no implied parent is needed.
  const impliedParentPlaceLookupMetrics = useMemo(
    () => (needsImpliedParentPlace ? safeContextMetrics : []),
    [needsImpliedParentPlace, safeContextMetrics],
  );
  const { enumOptions: placeOptions, isDataLoading: isPlaceOptionsLoading } =
    useRAQIV2DimensionChoiceRenderBundle(
      resource,
      RAQIV2Dimension.Place,
      impliedParentPlaceLookupMetrics,
      undefined,
      // Report loading on every refetch (e.g. a new date range), so the previous
      // range's place is never used as the parent while the new one loads.
      {
        onlyFilterSupportedValues: true,
        filter: placeScopingFilters,
        refetchShouldSetLoading: true,
      },
    );
  const impliedParentPlaceId =
    needsImpliedParentPlace && !isPlaceOptionsLoading
      ? getImpliedParentPlaceId(placeOptions)
      : undefined;
  const isResolvingImpliedParentPlace =
    needsImpliedParentPlace && (isPlaceOptionsLoading || isContextMetricsUnresolved);

  const scopingFilters = useMemo<RAQIV2APIQueryFilter[]>(
    () =>
      impliedParentPlaceId === undefined
        ? selectedScopingFilters
        : [
            ...selectedScopingFilters,
            { dimension: RAQIV2Dimension.Place, values: [impliedParentPlaceId] },
          ],
    [impliedParentPlaceId, selectedScopingFilters],
  );

  const onChangeSubmit = useCallback(
    (value: Array<string>, options?: UIFilterValueChangeOptions) => {
      const parentFilters: UIFilters | undefined =
        impliedParentPlaceId !== undefined && value.length > 0
          ? [{ dimension: RAQIV2Dimension.Place, values: [impliedParentPlaceId] }]
          : undefined;
      const effectiveOptions =
        parentFilters === undefined ? options : { ...options, parentFilters };
      if (effectiveOptions === undefined) {
        onUIFilterValueChange(value, filterBarDimension);
        return;
      }
      onUIFilterValueChange(value, filterBarDimension, effectiveOptions);
    },
    [filterBarDimension, impliedParentPlaceId, onUIFilterValueChange],
  );

  const arePrerequisitesSatisfied = useMemo(
    () => areCoreFilterPrerequisitesSatisfied(raqiDimension, scopingFilters, FILTER_PREREQUISITES),
    [raqiDimension, scopingFilters],
  );
  const metricsForDimensionRequest = useMemo(
    () => (arePrerequisitesSatisfied ? safeContextMetrics : []),
    [arePrerequisitesSatisfied, safeContextMetrics],
  );

  const {
    enumOptions: rawEnumOptions,
    isDataLoading,
    formatOption,
  } = useRAQIV2DimensionChoiceRenderBundle(
    resource,
    raqiDimension,
    metricsForDimensionRequest,
    undefined,
    {
      onlyFilterSupportedValues: true,
      filter: scopingFilters,
      // Neither version choices nor Place hydration can use another range's options.
      refetchShouldSetLoading: requiresParentPlace || raqiDimension === RAQIV2Dimension.Place,
    },
  );

  const enumOptions = useMemo(() => {
    if (
      raqiDimension === RAQIV2Dimension.PlaceVersion ||
      raqiDimension === RAQIV2Dimension.FirstSeenPlaceVersion
    ) {
      return sortPlaceVersionFilterOptionsDescending(rawEnumOptions);
    }
    if (raqiDimension === RAQIV2Dimension.JourneyVersion) {
      return [...rawEnumOptions].sort((a, b) => Number(b) - Number(a));
    }
    return rawEnumOptions;
  }, [raqiDimension, rawEnumOptions]);

  const effectiveIsLoading =
    isResolvingImpliedParentPlace ||
    (arePrerequisitesSatisfied && (isDataLoading || isContextMetricsUnresolved));

  const values = useMemo(() => filter?.values ?? [], [filter?.values]);

  // A Place Version breakdown needs a Place. `useFilterBreakdownConstraint`
  // writes the root place when one turns on; if the root place has no data in
  // range but one other place does, use that place instead of clearing Place
  // (which would reset the breakdown).
  const { breakdown } = useAnalyticsCurrentBreakdownBundleUnfiltered();
  const isPlaceRequiredByBreakdown = isPlaceVersionBreakdownActive(breakdown);
  const blankValue = renderEmpty && renderEmpty(translationDependencies);
  const tooltipOnDisabled =
    !enumOptions.length && !effectiveIsLoading
      ? getEmptyFilterValuesTooltip?.(translationDependencies)
      : undefined;

  const blankHandling = blankValue
    ? { type: BlankHandlingType.Value as const, value: blankValue }
    : undefined;

  useEffect(() => {
    if (raqiDimension === RAQIV2Dimension.Place) {
      const result = coercePlaceFilterValues(values, enumOptions, {
        requiresPlace: isPlaceRequiredByBreakdown,
      });
      if (result.kind === 'unchanged') {
        return;
      }
      onChangeSubmit([...result.values], { hydrate: true });
      return;
    }
    if (effectiveSingular && values.length === 0 && enumOptions.length > 0) {
      onChangeSubmit([enumOptions[0]]);
    }
  }, [
    effectiveSingular,
    enumOptions,
    isPlaceRequiredByBreakdown,
    onChangeSubmit,
    raqiDimension,
    values,
  ]);

  const position = filterPositionOnPageByDimension(filterBarDimension, filterPositionOverrides);
  switch (position) {
    case RAQIV2FilterRenderPosition.FilterDrawer:
      return (
        <FilterDrawerEnumChoice
          key={filterBarDimension}
          name={name}
          description={description}
          enumOptions={enumOptions}
          initial={values}
          formatOption={formatOption}
          onChangeSubmit={onChangeSubmit}
          isLoading={effectiveIsLoading}
          overrideSignal={values}
          multiple={filterDrawerMultipleSelect}
        />
      );
    case RAQIV2FilterRenderPosition.PreControl:
    case RAQIV2FilterRenderPosition.Controls:
    case RAQIV2FilterRenderPosition.ControlsRight:
    case RAQIV2FilterRenderPosition.ControlsRow2:
      if (raqiDimension === RAQIV2Dimension.FirstSeenPlaceVersion) {
        return (
          <div className='flex items-center gap-xsmall'>
            <FilterStringChoice
              key={filterBarDimension}
              label={name}
              multiple={controlBarMultipleSelect}
              onChange={onChangeSubmit}
              selectedOptions={values}
              options={enumOptions}
              formatOption={formatOption}
              isLoading={effectiveIsLoading}
              blankHandling={blankHandling}
              className={className}
              tooltipOnDisabled={tooltipOnDisabled}
            />
            <ErrorReportNewErrorsSinceOnboardingAnchor />
          </div>
        );
      }
      if (SearchableControlsFilterBarDimensions.has(filterBarDimension)) {
        return (
          <MultiComboboxTypeahead
            key={filterBarDimension}
            options={enumOptions}
            value={values}
            setValue={onChangeSubmit}
            getOptionLabel={formatOption}
            label={name}
            placeholder={searchPlaceholder}
            isLoading={effectiveIsLoading}
            size='Medium'
            className={className}
          />
        );
      }
      /**
       * We never show checkboxes in the control bar,
       * so we shouldn't use EnumChoice which can become either a dropdown or checkboxes.
       */
      return (
        <FilterStringChoice
          key={filterBarDimension}
          label={name}
          multiple={controlBarMultipleSelect}
          onChange={onChangeSubmit}
          selectedOptions={values}
          options={enumOptions}
          formatOption={formatOption}
          isLoading={effectiveIsLoading}
          blankHandling={blankHandling}
          className={className}
          showOptionIdAsDescription={raqiDimension === RAQIV2Dimension.Place}
          tooltipOnDisabled={tooltipOnDisabled}
        />
      );
    default: {
      const exhaustiveCheck: never = position;
      throw new Error(`Unhandled filter position ${String(exhaustiveCheck)}`);
    }
  }
};

export default ExperienceAnalyticsPageFilterChoiceDynamicRAQIV2;
