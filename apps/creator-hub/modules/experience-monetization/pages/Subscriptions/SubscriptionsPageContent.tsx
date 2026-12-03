import { useMemo } from 'react';
import { RAQIV2DateRangeType } from '@rbx/creator-hub-analytics-config';
import { withTranslation } from '@rbx/intl';
import { translationKey } from '@modules/analytics-translations/wrapperFunctions';
import { analyticsSubscriptionsNavigationItem } from '@modules/charts-generic/constants/analyticsNavigationItems';
import { AnnotationType, RAQIV2ChartResourceType } from '@modules/clients/analytics';
import { AnalyticsContextLayerInnerProvider } from '@modules/experience-analytics-shared/context/AnalyticsContextLayerProvider';
import { useAnalyticsExperiencePermissions } from '@modules/experience-analytics-shared/hooks/useAnalyticsPermissions';
import { useUniverseResource } from '@modules/experience-analytics-shared/hooks/useChartResourceProvider';
import useRAQIV2TranslationDependencies from '@modules/experience-analytics-shared/hooks/useRAQIV2TranslationDependencies';
import type {
  AnalyticsPageConfigAnnotationOptions,
  CreatorAnalyticsPageSurfaceConfig,
} from '@modules/experience-analytics-shared/types/RAQIV2PageConfig';
import SubscriptionsTableContainer from '@modules/experience-subscriptions/containers/SubscriptionsTableContainer';
import AnalyticsTabContent from '@modules/experience-subscriptions/pages/ExperienceSubscriptionsPage/AnalyticsTabContent';
import HistoryTabContent from '@modules/experience-subscriptions/pages/ExperienceSubscriptionsPage/HistoryTabContent';
import AccessDeniedPage from '@modules/miscellaneous/error/components/AccessDeniedPage';
import { TranslationNamespace } from '@modules/miscellaneous/localization';
import { ProgressCircleLoader } from '@modules/monetization-shared/loaders';
import GenericTabbedPageLayout, {
  type TabConfig,
} from '@modules/monetization-shared/tabs/GenericTabbedPageLayout';
import { useUniversePermissions } from '@modules/react-query/groups/resolvedPermissionsQueries';

enum SubscriptionsPageTabKey {
  Creations = 'Creations',
  Analytics = 'Analytics',
  History = 'History',
}

// TODO(gperkins@20260210): Remove empty configs per DSA-5306
const config: CreatorAnalyticsPageSurfaceConfig = {
  resourceTypes: [RAQIV2ChartResourceType.Universe],
  filterDimensions: [],
  breakdownDimensions: [],
  timeRangeOptions: {
    type: 'dateRange',
    supportedRanges: [
      RAQIV2DateRangeType.Last7Days,
      RAQIV2DateRangeType.Last28Days,
      RAQIV2DateRangeType.Last56Days,
      RAQIV2DateRangeType.Last90Days,
      RAQIV2DateRangeType.Custom,
    ],
    defaultRange: RAQIV2DateRangeType.Last28Days,
    excludeEndDateInRange: false,
    maxEndDateOffset: 0,
    maxStartDateOffsetDays: 365,
  },
  surfaceAnnotationOptions: {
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
  } as const satisfies AnalyticsPageConfigAnnotationOptions,
  body: [],
};

function SubscriptionsPageContent({ universeId }: { universeId: number }) {
  const { translate } = useRAQIV2TranslationDependencies();
  const { userCanViewAnalyticsForUniverse, isPending: isPendingAnalyticsExperiencePermissions } =
    useAnalyticsExperiencePermissions(universeId);
  const { data: permissions, isLoading: isLoadingPermissions } = useUniversePermissions(universeId);
  // The history table and charts still read the universe from `useUniverseResource`, which can
  // lag behind the route on first load or when switching experiences.
  const { id: universeResourceId } = useUniverseResource();

  const creationsTab = useMemo<TabConfig<SubscriptionsPageTabKey>>(
    () => ({
      key: SubscriptionsPageTabKey.Creations,
      label: translate(translationKey('Heading.Creations', TranslationNamespace.Navigation)),
      content: <SubscriptionsTableContainer universeId={universeId} />,
    }),
    [translate, universeId],
  );

  const analyticsTab = useMemo<TabConfig<SubscriptionsPageTabKey>>(
    () => ({
      key: SubscriptionsPageTabKey.Analytics,
      label: translate(translationKey('Heading.Analytics', TranslationNamespace.Analytics)),
      content: (
        <AnalyticsContextLayerInnerProvider config={config}>
          <AnalyticsTabContent showDataMayBeBehindLabel />
        </AnalyticsContextLayerInnerProvider>
      ),
    }),
    [translate],
  );

  const historyTab = useMemo<TabConfig<SubscriptionsPageTabKey>>(
    () => ({
      key: SubscriptionsPageTabKey.History,
      label: translate(translationKey('Tab.History', TranslationNamespace.ExperienceSubscriptions)),
      content: <HistoryTabContent />,
    }),
    [translate],
  );

  const orderedTabs = useMemo(() => {
    const tabs: TabConfig<SubscriptionsPageTabKey>[] = [];
    if (permissions?.canMonetize) {
      tabs.push(creationsTab);
    }
    if (userCanViewAnalyticsForUniverse) {
      tabs.push(analyticsTab);
      tabs.push(historyTab);
    }
    return tabs;
  }, [permissions, userCanViewAnalyticsForUniverse, creationsTab, analyticsTab, historyTab]);

  if (
    isPendingAnalyticsExperiencePermissions ||
    isLoadingPermissions ||
    universeResourceId !== universeId
  ) {
    return <ProgressCircleLoader />;
  }

  if (orderedTabs.length === 0) {
    return <AccessDeniedPage />;
  }

  return (
    <div className='flex flex-col gap-xxlarge margin-bottom-large'>
      <GenericTabbedPageLayout
        tabs={orderedTabs}
        defaultTab={orderedTabs[0].key}
        navigationItem={analyticsSubscriptionsNavigationItem}
      />
    </div>
  );
}

export default withTranslation(SubscriptionsPageContent, [
  TranslationNamespace.Navigation,
  TranslationNamespace.Analytics,
  TranslationNamespace.ExperienceSubscriptions,
  TranslationNamespace.Error,
]);
