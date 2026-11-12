import { useMemo } from 'react';
import { RAQIV2DateRangeType, RAQIV2Dimension } from '@rbx/creator-hub-analytics-config';
import { useFlag } from '@rbx/flags';
import { clsx } from '@rbx/foundation-ui';
import { useTranslation } from '@rbx/intl';
import { Chip, Typography } from '@rbx/ui';
import {
  isAdsPageRedesignEnabled,
  isInGameTemplatePlacementEnabled,
  isManagedRewardedTabEnabled,
  isRewardItemAnalyticsEnabled,
  managedRewardedCtrBenchmarkHigh,
  managedRewardedCtrBenchmarkLow,
} from '@generated/flags/immersiveAds';
import useTranslationWrapper from '@modules/analytics-translations/useTranslationWrapper';
import { translationKey } from '@modules/analytics-translations/wrapperFunctions';
import ChartResourceType from '@modules/charts-generic/enums/ChartResourceType';
import { AnnotationType } from '@modules/clients/analytics';
import CreatorAnalyticsLayout from '@modules/experience-analytics-shared/components/RAQIV2/layout/CreatorAnalyticsLayout';
import { useUniverseResource } from '@modules/experience-analytics-shared/hooks/useChartResourceProvider';
import type {
  AnalyticsPageConfigAnnotationOptions,
  AnalyticsPageConfigDateOptions,
  CreatorAnalyticsEmbeddedSurfaceConfig,
} from '@modules/experience-analytics-shared/types/RAQIV2PageConfig';
import { CreatorAnalyticsPageMode } from '@modules/experience-analytics-shared/types/RAQIV2PageConfig';
import { useItemMonetizationClient } from '@modules/experience-monetization/context/ItemMonetizationClientProvider';
import { TranslationNamespace } from '@modules/miscellaneous/localization';
import usePlayWithRewardPlacementIds from '../../hooks/usePlayWithRewardPlacementIds';
import useAdsAnalyticsStyles from '../AdsAnalytics.styles';
import configConstants from '../configs/configConstants';
import { defaultCtrBenchmarkBounds } from '../configs/managedRewardedChartConfigs';
import { makeRewardItemTableConfig } from '../configs/tableConfigs';
import {
  analyticsViewTypeToPageLayoutMap,
  makeManagedRewardedPageLayout,
  makeRewardItemPerformanceSection,
  makeTemplateRewardedPageLayout,
  overviewPageLayoutRedesign,
  rewardedVideoPageLayout,
  viewTypeDefaultBreakdownDimension,
  viewTypeSpecificBreakdownDimensions,
  viewTypeSpecificFilters,
} from '../pageLayouts';
import {
  AnalyticsViewType,
  RewardedProductType,
  analyticsViewItems,
  rewardedProductTypeToViewType,
} from '../utils';
import RewardedVideoProductTypeChip from './RewardedVideoProductTypeChip';
import { makeRewardItemCtrChartComponentConfig } from './RewardItemCtrChart';

// Placement ids are positive, so filtering on this matches no rows. It stands in
// for "include nothing" on a filter that only supports IN.
const NO_PLACEMENT_ID = '0';

const filterDimensions = [
  RAQIV2Dimension.Gender,
  RAQIV2Dimension.OperatingSystem,
  RAQIV2Dimension.Platform,
];

const breakdownDimensions = [
  RAQIV2Dimension.Gender,
  RAQIV2Dimension.OperatingSystem,
  RAQIV2Dimension.Platform,
];

const immersiveAdsTimeRangeOptions = {
  type: 'dateRange',
  supportedRanges: [
    RAQIV2DateRangeType.Last7Days,
    RAQIV2DateRangeType.Last28Days,
    RAQIV2DateRangeType.Last90Days,
    RAQIV2DateRangeType.Custom,
  ],
  defaultRange: RAQIV2DateRangeType.Last28Days,
  excludeEndDateInRange: false,
  maxEndDateOffset: 0,
  maxStartDateOffsetDays: 365,
} as const satisfies AnalyticsPageConfigDateOptions;

const immersiveAdsSurfaceAnnotationOptions = {
  supportedAnnotationTypes: [
    AnnotationType.PlaceIcon,
    AnnotationType.PlaceThumbnail,
    AnnotationType.PlaceVideo,
    AnnotationType.PlaceVersion,
    AnnotationType.LiveEvent,
    AnnotationType.ConfigVersion,
    AnnotationType.Announcement,
  ],
  defaultAnnotationTypes: [],
  showAnnotationsControl: true,
} as const satisfies AnalyticsPageConfigAnnotationOptions;

interface AnalyticsPageContentV2Props {
  analyticsViewType: AnalyticsViewType;
  setAnalyticsViewType: (analyticsViewType: AnalyticsViewType) => void;
}

const AnalyticsPageContentV2 = ({
  analyticsViewType,
  setAnalyticsViewType,
}: AnalyticsPageContentV2Props) => {
  const { classes } = useAdsAnalyticsStyles();
  const { translate, tPendingTranslation } = useTranslationWrapper(useTranslation());

  const { value: adsPageRedesignFlagValue } = useFlag(isAdsPageRedesignEnabled);
  const isAdsPageRedesignOn = adsPageRedesignFlagValue ?? false;

  const { ready: isManagedRewardedTabFlagReady, value: managedRewardedTabFlagValue } = useFlag(
    isManagedRewardedTabEnabled,
  );
  const isManagedRewardedTabOn = managedRewardedTabFlagValue ?? false;

  // The CTR benchmark band is a product judgement rather than a measured
  // statistic, so its bounds are flag-driven and can be retuned without a
  // deploy. They fall back to the flags' own defaults until they resolve, which
  // just means the band renders at 1%-5% for the first frame.
  const { value: ctrBenchmarkLow } = useFlag(managedRewardedCtrBenchmarkLow);
  const { value: ctrBenchmarkHigh } = useFlag(managedRewardedCtrBenchmarkHigh);

  const { ready: isTemplateFlagReady, value: inGameTemplateFlagValue } = useFlag(
    isInGameTemplatePlacementEnabled,
  );
  const isInGameTemplateOn = inGameTemplateFlagValue ?? false;

  const { value: rewardItemAnalyticsFlagValue } = useFlag(isRewardItemAnalyticsEnabled);
  const isRewardItemAnalyticsOn = rewardItemAnalyticsFlagValue ?? false;

  const { id: universeId } = useUniverseResource();
  const itemMonetizationClient = useItemMonetizationClient();

  const {
    placementIds: playWithRewardPlacementIds,
    otherPlacementIds: nonPlayWithRewardPlacementIds,
    templatePlacementIds,
    customPlacementIds,
    playWithRewardPlacements,
    templatePlacements,
    isLoading: arePlacementIdsLoading,
  } = usePlayWithRewardPlacementIds(isManagedRewardedTabOn || isInGameTemplateOn);

  // The Roblox-owned product type has nothing to say about a universe with no
  // Play with Reward placements, and cannot even be scoped for one: the ids are
  // what scopes it, and `sanitizeFilterValuesForBackend` drops a filter with no
  // values, so an empty set would report all rewarded video as Play with Reward.
  const isManagedRewardedTabAvailable =
    isManagedRewardedTabOn && playWithRewardPlacementIds.length > 0;

  // Same reasoning for In-game template: it is only offered once the universe
  // has a template placement to scope it to.
  const isTemplateRewardedTabAvailable = isInGameTemplateOn && templatePlacementIds.length > 0;

  // Splitting rewarded video into product types is one change, so the custom
  // side only narrows once another product type is actually available for this
  // universe. Until then the tab chip has no product type menu and covers every
  // placement, which is also the safe outcome when the placement lookup fails or
  // the flags are off: both leave the id lists empty, so this is false and the
  // data stays visible here rather than nowhere at all.
  const isRewardedVideoSplitActive =
    isManagedRewardedTabAvailable || isTemplateRewardedTabAvailable;

  // Deep links carry the view type in a query param, so a stale or hand-edited
  // `adType` can select a product type where it is unavailable. Fall back to
  // the unsplit rewarded video view, which is where it would otherwise live.
  const activeAnalyticsViewType =
    (analyticsViewType === AnalyticsViewType.ManagedRewarded && !isManagedRewardedTabAvailable) ||
    (analyticsViewType === AnalyticsViewType.TemplateRewarded && !isTemplateRewardedTabAvailable)
      ? AnalyticsViewType.RewardedAds
      : analyticsViewType;

  // Managed and Template Rewarded are product types of the rewarded video tab
  // rather than tabs of their own, so they light up the rewarded video chip.
  const selectedChipViewType =
    activeAnalyticsViewType === AnalyticsViewType.ManagedRewarded ||
    activeAnalyticsViewType === AnalyticsViewType.TemplateRewarded
      ? AnalyticsViewType.RewardedAds
      : activeAnalyticsViewType;

  // Both the flag and the placement ids resolve asynchronously, and neither
  // rewarded product type can be mounted correctly until they have. A Managed
  // Rewarded deep link would otherwise mount the unsplit rewarded video layout
  // and fire its queries on the first render, then swap once the answers arrive.
  // In-game custom has the mirror problem: its filter is the complement of the
  // Play with Reward ids, so rendering early queries every placement, managed
  // ones included, and then refetches. Hold both views back until the answers
  // are in.
  //
  // Safe when the flag is off: the placement query is disabled, and a disabled
  // query is pending but not fetching, so `isLoading` is false and this never
  // holds back the rewarded video tab for creators who have no product types.
  const isPlacementScopingPending =
    (analyticsViewType === AnalyticsViewType.ManagedRewarded ||
      analyticsViewType === AnalyticsViewType.TemplateRewarded ||
      analyticsViewType === AnalyticsViewType.RewardedAds) &&
    (!isManagedRewardedTabFlagReady || !isTemplateFlagReady || arePlacementIdsLoading);

  // Implied non-empty: `activeAnalyticsViewType` only stays on these tabs when
  // they are available, which requires at least one placement id.
  const isManagedRewardedTabActive = activeAnalyticsViewType === AnalyticsViewType.ManagedRewarded;
  const isTemplateRewardedTabActive =
    activeAnalyticsViewType === AnalyticsViewType.TemplateRewarded;

  const isCustomRewardedScoped =
    activeAnalyticsViewType === AnalyticsViewType.RewardedAds && isRewardedVideoSplitActive;

  // In-game custom is whatever the offered product types do not claim, so a
  // product type that is not offered leaves its placements here.
  const customRewardedPlacementIds = useMemo(() => {
    if (!isTemplateRewardedTabAvailable) {
      return nonPlayWithRewardPlacementIds;
    }
    return isManagedRewardedTabAvailable
      ? customPlacementIds
      : [...playWithRewardPlacementIds, ...customPlacementIds];
  }, [
    customPlacementIds,
    isManagedRewardedTabAvailable,
    isTemplateRewardedTabAvailable,
    nonPlayWithRewardPlacementIds,
    playWithRewardPlacementIds,
  ]);

  // A universe can have Play with Reward placements and no custom ones, which
  // leaves nothing to include here. The filter cannot just be dropped in that
  // case: `sanitizeFilterValuesForBackend` removes a filter with no values, so
  // the tab would widen back to every placement and report the Managed Rewarded
  // earnings a second time. Filtering on an id no placement can have reports
  // nothing instead, which is the honest answer for a universe with no custom
  // rewarded placements.
  const customRewardedFilterValues = useMemo(
    () => (customRewardedPlacementIds.length > 0 ? customRewardedPlacementIds : [NO_PLACEMENT_ID]),
    [customRewardedPlacementIds],
  );

  const availableRewardedProductTypes = useMemo(
    () => [
      ...(isManagedRewardedTabAvailable ? [RewardedProductType.RobloxOwned] : []),
      ...(isTemplateRewardedTabAvailable ? [RewardedProductType.InGameTemplate] : []),
      RewardedProductType.InGameCustom,
    ],
    [isManagedRewardedTabAvailable, isTemplateRewardedTabAvailable],
  );

  const rewardItemCtrChartTitle = translate(
    translationKey('Title.CtrByRewardItem', TranslationNamespace.ImmersiveAdsAnalytics),
  );

  const rewardItemPlacementLabel = tPendingTranslation(
    'Ad placement',
    'Label of the dropdown that picks which ad placement the click-through rate by reward chart shows',
    translationKey('Label.RewardItemAdPlacement', TranslationNamespace.ImmersiveAdsAnalytics),
  );

  const rewardItemPlacementCoachmark = useMemo(
    () => ({
      title: tPendingTranslation(
        'Select placement',
        'Title of a one-time tip pointing at the ad placement dropdown of the click-through rate by reward item chart on the ads analytics page',
        translationKey(
          'Title.SelectPlacementCoachmark',
          TranslationNamespace.ImmersiveAdsAnalytics,
        ),
      ),
      description: tPendingTranslation(
        "Select an individual placement to view the reward item's CTR.",
        'Body of a one-time tip pointing at the ad placement dropdown of the click-through rate by reward item chart on the ads analytics page. CTR is click-through rate',
        translationKey(
          'Description.SelectPlacementCoachmark',
          TranslationNamespace.ImmersiveAdsAnalytics,
        ),
      ),
      okLabel: translate(translationKey('Action.OK', TranslationNamespace.Controls)),
      closeLabel: translate(translationKey('Action.Close', TranslationNamespace.Controls)),
    }),
    [tPendingTranslation, translate],
  );

  const rewardItemTableTitle = tPendingTranslation(
    'Reward item funnel',
    'Title of the table on the ads analytics page listing each reward item with its opportunities, clicks, click-through rate and rewards',
    translationKey('Title.Table.RewardItemFunnel', TranslationNamespace.ImmersiveAdsAnalytics),
  );

  const playWithRewardRewardIds = useMemo(
    () => [
      ...new Set(
        playWithRewardPlacements.flatMap((placement) =>
          placement.rewards.map((reward) => String(reward.productId)),
        ),
      ),
    ],
    [playWithRewardPlacements],
  );

  const rewardItemTableColumnTitles = useMemo(
    () => ({
      opportunity: tPendingTranslation(
        'Opportunity',
        'Column header in the reward items table for how many times the reward item was offered to players',
        translationKey('Label.RewardItemOpportunity', TranslationNamespace.ImmersiveAdsAnalytics),
      ),
      clicks: tPendingTranslation(
        'Clicks',
        'Column header in the reward items table for how many times players chose the reward item',
        translationKey('Label.RewardItemClicks', TranslationNamespace.ImmersiveAdsAnalytics),
      ),
      ctr: translate(configConstants.ClickThroughRateTitleKey),
      rewards: tPendingTranslation(
        'Rewards',
        'Column header in the reward items table for how many times the reward item was granted to players',
        translationKey('Label.RewardItemRewards', TranslationNamespace.ImmersiveAdsAnalytics),
      ),
    }),
    [tPendingTranslation, translate],
  );

  const getPageLayout = useMemo(() => {
    if (activeAnalyticsViewType === AnalyticsViewType.Overview && isAdsPageRedesignOn) {
      return overviewPageLayoutRedesign;
    }
    if (activeAnalyticsViewType === AnalyticsViewType.RewardedAds) {
      return rewardedVideoPageLayout;
    }
    if (activeAnalyticsViewType === AnalyticsViewType.TemplateRewarded) {
      // The CTR benchmark band is tuned for Play with Reward, so the template
      // chart carries none. Its reward items table waits on the template funnel
      // design, which has columns the Video2D metrics cannot split by reward.
      return makeTemplateRewardedPageLayout(
        isRewardItemAnalyticsOn
          ? makeRewardItemPerformanceSection([
              makeRewardItemCtrChartComponentConfig({
                placements: templatePlacements,
                title: rewardItemCtrChartTitle,
                placementLabel: rewardItemPlacementLabel,
                placementCoachmark: rewardItemPlacementCoachmark,
              }),
            ])
          : [],
      );
    }
    if (activeAnalyticsViewType === AnalyticsViewType.ManagedRewarded) {
      const ctrBenchmark = {
        low: ctrBenchmarkLow ?? defaultCtrBenchmarkBounds.low,
        high: ctrBenchmarkHigh ?? defaultCtrBenchmarkBounds.high,
      };
      return makeManagedRewardedPageLayout(
        ctrBenchmark,
        isRewardItemAnalyticsOn
          ? makeRewardItemPerformanceSection([
              makeRewardItemCtrChartComponentConfig({
                placements: playWithRewardPlacements,
                title: rewardItemCtrChartTitle,
                placementLabel: rewardItemPlacementLabel,
                placementCoachmark: rewardItemPlacementCoachmark,
                benchmark: ctrBenchmark,
              }),
              makeRewardItemTableConfig({
                universeId,
                client: itemMonetizationClient,
                title: rewardItemTableTitle,
                columnTitles: rewardItemTableColumnTitles,
                rewardIds: playWithRewardRewardIds,
              }),
            ])
          : [],
      );
    }
    return analyticsViewTypeToPageLayoutMap[activeAnalyticsViewType] || [];
  }, [
    activeAnalyticsViewType,
    isAdsPageRedesignOn,
    ctrBenchmarkLow,
    ctrBenchmarkHigh,
    isRewardItemAnalyticsOn,
    rewardItemCtrChartTitle,
    rewardItemPlacementLabel,
    rewardItemPlacementCoachmark,
    rewardItemTableTitle,
    rewardItemTableColumnTitles,
    playWithRewardPlacements,
    playWithRewardRewardIds,
    templatePlacements,
    universeId,
    itemMonetizationClient,
  ]);

  const selectedRewardedProductType = (() => {
    if (isManagedRewardedTabActive) {
      return RewardedProductType.RobloxOwned;
    }
    if (isTemplateRewardedTabActive) {
      return RewardedProductType.InGameTemplate;
    }
    return isCustomRewardedScoped ? RewardedProductType.InGameCustom : null;
  })();

  const productTypeDefaultFilters = useMemo(() => {
    if (isManagedRewardedTabActive) {
      return [{ dimension: RAQIV2Dimension.AdPlacementId, values: playWithRewardPlacementIds }];
    }
    if (isTemplateRewardedTabActive) {
      return [{ dimension: RAQIV2Dimension.AdPlacementId, values: templatePlacementIds }];
    }
    if (isCustomRewardedScoped) {
      return [{ dimension: RAQIV2Dimension.AdPlacementId, values: customRewardedFilterValues }];
    }
    return [];
  }, [
    customRewardedFilterValues,
    isCustomRewardedScoped,
    isManagedRewardedTabActive,
    isTemplateRewardedTabActive,
    playWithRewardPlacementIds,
    templatePlacementIds,
  ]);

  const analyticsPageConfig: CreatorAnalyticsEmbeddedSurfaceConfig = useMemo(
    () => ({
      mode: CreatorAnalyticsPageMode.Embedded,
      resourceTypes: [ChartResourceType.Universe],
      timeRangeOptions: immersiveAdsTimeRangeOptions,
      surfaceAnnotationOptions: immersiveAdsSurfaceAnnotationOptions,
      filterDimensions: [...filterDimensions, ...viewTypeSpecificFilters[activeAnalyticsViewType]],
      // Not listed in `filterDimensions`, so no filter chip appears for it — the
      // scoping is a property of the product type, not something a creator picks
      // from the filters. The product types partition the placements:
      // Roblox-owned includes the Play with Reward placements, In-game template
      // the AdPlacement ones, and In-game custom every other placement.
      defaultFilters: productTypeDefaultFilters,
      breakdownDimensions: [
        ...breakdownDimensions,
        ...viewTypeSpecificBreakdownDimensions[activeAnalyticsViewType],
      ],
      defaultBreakdown: viewTypeDefaultBreakdownDimension[activeAnalyticsViewType],
      body: getPageLayout,
    }),
    [activeAnalyticsViewType, getPageLayout, productTypeDefaultFilters],
  );

  return (
    <div>
      <div className={clsx('flex', classes.subMenu)}>
        <div className={clsx('flex', classes.subMenuChips)}>
          {analyticsViewItems.map((analyticsViewItem) =>
            analyticsViewItem.type === AnalyticsViewType.RewardedAds &&
            isRewardedVideoSplitActive ? (
              <RewardedVideoProductTypeChip
                key={analyticsViewItem.type}
                selectedProductType={selectedRewardedProductType}
                productTypes={availableRewardedProductTypes}
                onSelect={(productType) =>
                  setAnalyticsViewType(rewardedProductTypeToViewType[productType])
                }
              />
            ) : (
              <Chip
                key={analyticsViewItem.type}
                label={translate(analyticsViewItem.nameKey)}
                clickable
                color={selectedChipViewType === analyticsViewItem.type ? 'primary' : 'secondary'}
                onClick={() => setAnalyticsViewType(analyticsViewItem.type)}
                role='tab'
                aria-selected={selectedChipViewType === analyticsViewItem.type}
                tabIndex={0}
              />
            ),
          )}
        </div>
        <Typography variant='h6' color='primary'>
          {translate(
            translationKey('Description.DataDelay', TranslationNamespace.ImmersiveAdsAnalytics),
          )}
        </Typography>
      </div>

      {!isPlacementScopingPending && <CreatorAnalyticsLayout config={analyticsPageConfig} />}
    </div>
  );
};

export default AnalyticsPageContentV2;
