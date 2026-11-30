import { useRouter } from 'next/router';
import { useTranslation, withTranslation } from '@rbx/intl';
import ChartConfiguratorDateRangeControl from '@modules/experience-analytics-shared/components/chartConfigurator/components/ChartConfiguratorDateRangeControl';
import EmptyState from '@modules/miscellaneous/components/EmptyState/EmptyState';
import FailureView from '@modules/miscellaneous/components/FailureView/FailureView';
import AccessDeniedPage from '@modules/miscellaneous/error/components/AccessDeniedPage';
import { TranslationNamespace } from '@modules/miscellaneous/localization';
import { dashboard } from '@modules/miscellaneous/urls/creatorHub';
import { ButtonLink } from '@modules/monetization-shared/button-link';
import FeedbackAlertGroup from '@modules/monetization-shared/feedback-alert-group/FeedbackAlertGroup';
import { ProgressCircleLoader } from '@modules/monetization-shared/loaders';
import { useListAllPassesForUniverse } from '@modules/passes/queries/useListAllPassesForUniverse';
import { useUniversePermissions } from '@modules/react-query/groups/resolvedPermissionsQueries';
import { useGetShopFeatureEligibility } from '../../queries/useGetShopFeatureEligibility';
import { useGetShopFeaturesByUniverse } from '../../queries/useGetShopFeaturesByUniverse';
import { createSummaryCardRowStyle } from '../../utils/summaryMetrics';
import FreeTrialsAnalyticsProviders, {
  FREE_TRIALS_TIME_RANGE_OPTIONS,
} from '../components/FreeTrialsAnalyticsProviders';
import {
  FreeTrialsMetricSummaryCard,
  PercentPassesEnabledSummaryCard,
  TrialsStartedSummaryCard,
} from '../components/FreeTrialsAnalyticsSummaryCards';
import FreeTrialsTable from '../components/FreeTrialsTable';
import FreeTrialTopBarChipToggle from '../components/FreeTrialTopBarChipToggle';
import RecommendedFreeTrialsTable from '../components/RecommendedFreeTrialsTable';
import { useFreeTrialAlerts } from '../hooks/useFreeTrialAlerts';
import { useRecommendedGamePasses } from '../hooks/useRecommendedGamePasses';

// Capped at five, as before, so these cards keep a full-row width.
const SUMMARY_CARDS_PER_ROW = 5;
const summaryCardRowStyle = createSummaryCardRowStyle(SUMMARY_CARDS_PER_ROW);

type Props = {
  universeId: number;
};

function FreeTrialsTabContainer({ universeId }: Props) {
  const { translate, translateWithNamespace } = useTranslation();
  const router = useRouter();

  const { data: permissions, isLoading: isLoadingPermissions } = useUniversePermissions(universeId);
  const { data: isGamePassSessionUnchecked = false } = useGetShopFeaturesByUniverse(universeId, {
    select: (data) => data.isGamePassSessionUnchecked ?? false,
  });
  const { warnings } = useFreeTrialAlerts({
    universeId,
    location: 'freeTrialsTab',
    isGamePassSessionUnchecked,
  });

  // NOTE: only on-sale passes are included in this view.
  const {
    data: passes = [],
    isError: isGetAllPassesError,
    isLoading: isLoadingPasses,
  } = useListAllPassesForUniverse({ universeId, isForSale: true });

  const { data: recommendedPasses, isLoading: isLoadingRecommendedPasses } =
    useRecommendedGamePasses({ universeId, passes });

  const { data: showFreeTrialsAnalytics = false, isLoading: isLoadingEligibility } =
    useGetShopFeatureEligibility({
      select: (data) => data.isUserFreeTrialsEnabled ?? false,
    });

  const hasRecommendedPasses = recommendedPasses.length > 0;

  // Both are withheld until permissions resolve: the list query can fail fast for a universe
  // the creator cannot monetize, and the access-denied message is the more useful of the two.
  if (!isLoadingPermissions) {
    if (permissions?.canMonetize === false) {
      return <AccessDeniedPage />;
    }

    if (isGetAllPassesError) {
      return (
        <FailureView
          message={translate('Message.LoadItemsError', {
            itemType: translate('Label.GamePasses'),
          })}
          onReload={router.reload}
        />
      );
    }
  }

  // Wait on recommendations so the recommended table doesn't push the passes table down,
  // and on eligibility so a true response doesn't replace the dummy cards after paint.
  if (
    isLoadingPermissions ||
    isLoadingPasses ||
    isLoadingRecommendedPasses ||
    isLoadingEligibility
  ) {
    return <ProgressCircleLoader />;
  }

  if (passes.length === 0) {
    return (
      <EmptyState
        title={translate('Heading.FreeTrialsTabEmptyState')}
        description={translate('Description.FreeTrialsTabEmptyState')}
        size='small'
        illustration='trialGamepass'>
        <ButtonLink
          variant='Standard'
          size='Medium'
          href={dashboard.getMonetizationPassesUrl(universeId)}>
          {translate('Action.ManagePasses')}
        </ButtonLink>
      </EmptyState>
    );
  }

  return (
    <FreeTrialsAnalyticsProviders>
      <div className='flex flex-col gap-xlarge'>
        <FeedbackAlertGroup severity='Warning' items={warnings} />

        <FreeTrialTopBarChipToggle universeId={universeId} />

        <div className='flex flex-row'>
          <ChartConfiguratorDateRangeControl
            dateRangeOptions={FREE_TRIALS_TIME_RANGE_OPTIONS.supportedRanges}
          />
        </div>

        <div style={summaryCardRowStyle}>
          <PercentPassesEnabledSummaryCard universeId={universeId} />
          {showFreeTrialsAnalytics ? (
            <>
              <FreeTrialsMetricSummaryCard universeId={universeId} metric='revenue' />
              <FreeTrialsMetricSummaryCard universeId={universeId} metric='trialsStarted' />
              <FreeTrialsMetricSummaryCard universeId={universeId} metric='conversionRate' />
              <FreeTrialsMetricSummaryCard universeId={universeId} metric='purchaseRate' />
            </>
          ) : (
            <TrialsStartedSummaryCard />
          )}
        </div>

        {hasRecommendedPasses && (
          <RecommendedFreeTrialsTable universeId={universeId} passes={recommendedPasses} />
        )}

        <FreeTrialsTable
          universeId={universeId}
          passes={passes}
          showMetrics={showFreeTrialsAnalytics}
          title={
            hasRecommendedPasses
              ? translateWithNamespace(TranslationNamespace.ProductTrials, 'Heading.Passes')
              : undefined
          }
        />
      </div>
    </FreeTrialsAnalyticsProviders>
  );
}

export default withTranslation(FreeTrialsTabContainer, [
  TranslationNamespace.Analytics,
  TranslationNamespace.Controls,
  TranslationNamespace.Error,
  TranslationNamespace.Creations,
  TranslationNamespace.AssetTypes,
  TranslationNamespace.Table,
  TranslationNamespace.Passes,
  TranslationNamespace.PersonalizedShop,
  TranslationNamespace.ProductTrials,
]);
