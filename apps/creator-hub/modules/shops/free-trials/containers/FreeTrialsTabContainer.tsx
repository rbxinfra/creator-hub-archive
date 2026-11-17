import { useMemo } from 'react';
import { useRouter } from 'next/router';
import { useTranslation, withTranslation } from '@rbx/intl';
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
import FreeTrialsAnalyticsSummary from '../components/FreeTrialsAnalyticsSummary';
import FreeTrialsTable from '../components/FreeTrialsTable';
import FreeTrialTopBarChipToggle from '../components/FreeTrialTopBarChipToggle';
import { useFreeTrialAlerts } from '../hooks/useFreeTrialAlerts';
import { useGamePassRevenue } from '../hooks/useGamePassRevenue';
import { useRecommendedGamePasses } from '../hooks/useRecommendedGamePasses';
import type { FreeTrialPass } from '../types';

const RECOMMENDED_ROWS_PER_PAGE = 5;
// No options hides the rows per page selector
const RECOMMENDED_ROWS_PER_PAGE_OPTIONS: number[] = [];

type Props = {
  universeId: number;
};
function FreeTrialsTabContainer({ universeId }: Props) {
  const { translate, translateWithNamespace } = useTranslation();
  const router = useRouter();

  const { data: permissions, isLoading: isLoadingPermissions } = useUniversePermissions(universeId);
  const { warnings } = useFreeTrialAlerts({ universeId });

  // NOTE: only on-sale passes are included in this view.
  const {
    data: passes = [],
    isError: isGetAllPassesError,
    isLoading: isLoadingPasses,
  } = useListAllPassesForUniverse({ universeId, isForSale: true });

  const { data: recommendedPasses, isLoading: isLoadingRecommendedPasses } =
    useRecommendedGamePasses({ universeId, passes });

  const hasRecommendedPasses = recommendedPasses.length > 0;

  const {
    data: revenueByGamePassId,
    isLoading: isRevenueLoading,
    isError: isRevenueError,
  } = useGamePassRevenue({ universeId, enabled: hasRecommendedPasses });

  const hasRevenue = !isRevenueLoading && !isRevenueError;

  const recommendedPassesWithRevenue: FreeTrialPass[] = useMemo(() => {
    if (!hasRevenue) {
      return recommendedPasses;
    }

    return recommendedPasses
      .map((pass) => ({
        ...pass,
        // Passes missing from the response had no revenue in the window
        revenueLast30Days: revenueByGamePassId.get(pass.gamePassId) ?? 0,
      }))
      .sort((a, b) => b.revenueLast30Days - a.revenueLast30Days);
  }, [recommendedPasses, revenueByGamePassId, hasRevenue]);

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

  // Wait on recommendations so the recommended table doesn't push the passes table down
  if (isLoadingPermissions || isLoadingPasses || isLoadingRecommendedPasses) {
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
    <div className='flex flex-col gap-xlarge'>
      <FeedbackAlertGroup severity='Warning' items={warnings} />

      <FreeTrialTopBarChipToggle universeId={universeId} />
      <FreeTrialsAnalyticsSummary universeId={universeId} />

      {hasRecommendedPasses && (
        <FreeTrialsTable
          universeId={universeId}
          passes={recommendedPassesWithRevenue}
          title={translateWithNamespace(
            TranslationNamespace.ProductTrials,
            'Heading.RecommendedFreeTrials',
          )}
          description={translateWithNamespace(
            TranslationNamespace.ProductTrials,
            'Description.RecommendedFreeTrialsEarlyTestResults',
          )}
          showRevenue
          isRevenueLoading={isRevenueLoading}
          initialRowsPerPage={RECOMMENDED_ROWS_PER_PAGE}
          rowsPerPageOptions={RECOMMENDED_ROWS_PER_PAGE_OPTIONS}
          showTableControls={recommendedPasses.length > RECOMMENDED_ROWS_PER_PAGE}
          className='margin-top-small'
        />
      )}

      <FreeTrialsTable
        universeId={universeId}
        passes={passes}
        title={
          hasRecommendedPasses
            ? translateWithNamespace(TranslationNamespace.ProductTrials, 'Heading.Passes')
            : undefined
        }
        showTrialsStarted
        showTableControls
        className={hasRecommendedPasses ? 'margin-top-small' : undefined}
      />
    </div>
  );
}

export default withTranslation(FreeTrialsTabContainer, [
  TranslationNamespace.Creations,
  TranslationNamespace.AssetTypes,
  TranslationNamespace.Table,
  TranslationNamespace.Passes,
  TranslationNamespace.PersonalizedShop,
  TranslationNamespace.ProductTrials,
]);
