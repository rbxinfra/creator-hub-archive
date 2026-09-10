import { useMemo } from 'react';
import { RAQIV2DateRangeType, RAQIV2Dimension } from '@rbx/creator-hub-analytics-config';
import { useFlag } from '@rbx/flags';
import { clsx } from '@rbx/foundation-ui';
import { useTranslation } from '@rbx/intl';
import { Chip, Typography } from '@rbx/ui';
import {
  isAdsPageRedesignEnabled,
  isManagedRewardedTabEnabled,
  managedRewardedCtrBenchmarkHigh,
  managedRewardedCtrBenchmarkLow,
} from '@generated/flags/immersiveAds';
import useTranslationWrapper from '@modules/analytics-translations/useTranslationWrapper';
import { translationKey } from '@modules/analytics-translations/wrapperFunctions';
import ChartResourceType from '@modules/charts-generic/enums/ChartResourceType';
import { AnnotationType } from '@modules/clients/analytics';
import CreatorAnalyticsLayout from '@modules/experience-analytics-shared/components/RAQIV2/layout/CreatorAnalyticsLayout';
import type {
  AnalyticsPageConfigAnnotationOptions,
  AnalyticsPageConfigDateOptions,
  CreatorAnalyticsEmbeddedSurfaceConfig,
} from '@modules/experience-analytics-shared/types/RAQIV2PageConfig';
import { CreatorAnalyticsPageMode } from '@modules/experience-analytics-shared/types/RAQIV2PageConfig';
import { TranslationNamespace } from '@modules/miscellaneous/localization';
import usePlayWithRewardPlacementIds from '../../hooks/usePlayWithRewardPlacementIds';
import useAdsAnalyticsStyles from '../AdsAnalytics.styles';
import { defaultCtrBenchmarkBounds } from '../configs/managedRewardedChartConfigs';
import {
  analyticsViewTypeToPageLayoutMap,
  makeManagedRewardedPageLayout,
  overviewPageLayoutRedesign,
  rewardedVideoPageLayout,
  viewTypeDefaultBreakdownDimension,
  viewTypeSpecificBreakdownDimensions,
  viewTypeSpecificFilters,
} from '../pageLayouts';
import { AnalyticsViewType, analyticsViewItems } from '../utils';
import type { AnalyticsView } from '../utils';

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

  const {
    placementIds: playWithRewardPlacementIds,
    otherPlacementIds: customRewardedPlacementIds,
    isLoading: arePlacementIdsLoading,
  } = usePlayWithRewardPlacementIds(isManagedRewardedTabOn);

  // The tab has nothing to say about a universe with no Play with Reward
  // placements, and cannot even be scoped for one: the ids are what scopes it,
  // and `sanitizeFilterValuesForBackend` drops a filter with no values, so an
  // empty set would report all rewarded video as Play with Reward.
  const isManagedRewardedTabAvailable =
    isManagedRewardedTabOn && playWithRewardPlacementIds.length > 0;

  // Splitting rewarded video into Managed and Custom is one change, so the
  // Custom side only takes effect once the Managed tab is actually live for this
  // universe. Until then the tab keeps its old name and every placement, which
  // is also the safe outcome when the placement lookup fails or the flag is off:
  // both leave `playWithRewardPlacementIds` empty, so this is false and the
  // Play with Reward data stays visible here rather than nowhere at all.
  const isRewardedVideoSplitActive = isManagedRewardedTabAvailable;

  const visibleAnalyticsViewItems = useMemo(
    () =>
      analyticsViewItems.filter(
        (item) => item.type !== AnalyticsViewType.ManagedRewarded || isManagedRewardedTabAvailable,
      ),
    [isManagedRewardedTabAvailable],
  );

  // Deep links carry the view type in a query param, so a stale or hand-edited
  // `adType` can select a gated tab. Fall back to Overview rather than render a
  // tab with no chip to navigate away from.
  const activeAnalyticsViewType =
    analyticsViewType === AnalyticsViewType.ManagedRewarded && !isManagedRewardedTabAvailable
      ? AnalyticsViewType.Overview
      : analyticsViewType;

  // Both the flag and the placement ids resolve asynchronously, and neither
  // rewarded view can be mounted correctly until they have. A Managed Rewarded
  // deep link would otherwise mount the Overview layout and fire its queries on
  // the first render, then swap once the answers arrive. Custom Rewarded has the
  // mirror problem: its filter is the complement of the Play with Reward ids, so
  // rendering early queries every placement, managed ones included, and then
  // refetches. Hold both views back until the answers are in.
  //
  // Safe when the flag is off: the placement query is disabled, and a disabled
  // query is pending but not fetching, so `isLoading` is false and this never
  // holds back the Custom Rewarded view for creators who have no Managed tab.
  const isPlacementScopingPending =
    (analyticsViewType === AnalyticsViewType.ManagedRewarded ||
      analyticsViewType === AnalyticsViewType.RewardedAds) &&
    (!isManagedRewardedTabFlagReady || arePlacementIdsLoading);

  // Implied non-empty: `activeAnalyticsViewType` only stays on this tab when
  // `isManagedRewardedTabAvailable`, which requires at least one placement id.
  const isManagedRewardedTabActive = activeAnalyticsViewType === AnalyticsViewType.ManagedRewarded;

  const isCustomRewardedScoped =
    activeAnalyticsViewType === AnalyticsViewType.RewardedAds && isRewardedVideoSplitActive;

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

  const getPageLayout = useMemo(() => {
    if (activeAnalyticsViewType === AnalyticsViewType.Overview && isAdsPageRedesignOn) {
      return overviewPageLayoutRedesign;
    }
    if (activeAnalyticsViewType === AnalyticsViewType.RewardedAds) {
      return rewardedVideoPageLayout;
    }
    if (activeAnalyticsViewType === AnalyticsViewType.ManagedRewarded) {
      return makeManagedRewardedPageLayout({
        low: ctrBenchmarkLow ?? defaultCtrBenchmarkBounds.low,
        high: ctrBenchmarkHigh ?? defaultCtrBenchmarkBounds.high,
      });
    }
    return analyticsViewTypeToPageLayoutMap[activeAnalyticsViewType] || [];
  }, [activeAnalyticsViewType, isAdsPageRedesignOn, ctrBenchmarkLow, ctrBenchmarkHigh]);

  const analyticsPageConfig: CreatorAnalyticsEmbeddedSurfaceConfig = useMemo(
    () => ({
      mode: CreatorAnalyticsPageMode.Embedded,
      resourceTypes: [ChartResourceType.Universe],
      timeRangeOptions: immersiveAdsTimeRangeOptions,
      surfaceAnnotationOptions: immersiveAdsSurfaceAnnotationOptions,
      filterDimensions: [...filterDimensions, ...viewTypeSpecificFilters[activeAnalyticsViewType]],
      // Not listed in `filterDimensions`, so no filter chip appears for it — the
      // scoping is a property of the tab, not something a creator picks. The two
      // rewarded tabs are complements of one another: Managed includes the Play
      // with Reward placements, Custom includes every other placement.
      defaultFilters: isManagedRewardedTabActive
        ? [
            {
              dimension: RAQIV2Dimension.AdPlacementId,
              values: playWithRewardPlacementIds,
            },
          ]
        : isCustomRewardedScoped
          ? [
              {
                dimension: RAQIV2Dimension.AdPlacementId,
                values: customRewardedFilterValues,
              },
            ]
          : [],
      breakdownDimensions: [
        ...breakdownDimensions,
        ...viewTypeSpecificBreakdownDimensions[activeAnalyticsViewType],
      ],
      defaultBreakdown: viewTypeDefaultBreakdownDimension[activeAnalyticsViewType],
      body: getPageLayout,
    }),
    [
      activeAnalyticsViewType,
      getPageLayout,
      isManagedRewardedTabActive,
      playWithRewardPlacementIds,
      isCustomRewardedScoped,
      customRewardedFilterValues,
    ],
  );

  // "Rewarded Video" only needs the "Custom" qualifier once Managed Rewarded is
  // there to be distinguished from; on its own it would be qualifying against
  // nothing. The key is new, so it goes through `tPendingTranslation` to render
  // the English string until the Translations Hub picks it up.
  const getAnalyticsViewLabel = ({ type, nameKey }: AnalyticsView) =>
    type === AnalyticsViewType.RewardedAds && isRewardedVideoSplitActive
      ? tPendingTranslation(
          'Custom Rewarded',
          'Tab label. Rewarded ad placements the creator implements and controls inside their own experience.',
          translationKey('Heading.CustomRewarded', TranslationNamespace.ImmersiveAdsAnalytics),
        )
      : translate(nameKey);

  return (
    <div>
      <div className={clsx('flex', classes.subMenu)}>
        <div className={clsx('flex', classes.subMenuChips)}>
          {visibleAnalyticsViewItems.map((analyticsViewItem) => (
            <Chip
              key={analyticsViewItem.type}
              label={getAnalyticsViewLabel(analyticsViewItem)}
              clickable
              color={activeAnalyticsViewType === analyticsViewItem.type ? 'primary' : 'secondary'}
              onClick={() => setAnalyticsViewType(analyticsViewItem.type)}
              role='tab'
              aria-selected={activeAnalyticsViewType === analyticsViewItem.type}
              tabIndex={0}
            />
          ))}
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
