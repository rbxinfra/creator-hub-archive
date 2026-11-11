import { useRouter } from 'next/router';
import { useTranslation, withTranslation } from '@rbx/intl';
import EmptyState from '@modules/miscellaneous/components/EmptyState/EmptyState';
import FailureView from '@modules/miscellaneous/components/FailureView/FailureView';
import AccessDeniedPage from '@modules/miscellaneous/error/components/AccessDeniedPage';
import { TranslationNamespace } from '@modules/miscellaneous/localization';
import { dashboard } from '@modules/miscellaneous/urls/creatorHub';
import { ButtonLink } from '@modules/monetization-shared/button-link';
import { ProgressCircleLoader } from '@modules/monetization-shared/loaders';
import { useListAllPassesForUniverse } from '@modules/passes/queries/useListAllPassesForUniverse';
import { useUniversePermissions } from '@modules/react-query/groups/resolvedPermissionsQueries';
import FreeTrialsAnalyticsSummary from '../components/FreeTrialsAnalyticsSummary';
import FreeTrialsTable from '../components/FreeTrialsTable';
import FreeTrialTopBarChipToggle from '../components/FreeTrialTopBarChipToggle';

type Props = {
  universeId: number;
};

function FreeTrialsTabContainer({ universeId }: Props) {
  const { translate } = useTranslation();
  const router = useRouter();

  const { data: permissions, isLoading: isLoadingPermissions } = useUniversePermissions(universeId);

  // NOTE: only on-sale passes are included in this view.
  const {
    data: passes = [],
    isError: isGetAllPassesError,
    isLoading: isLoadingPasses,
  } = useListAllPassesForUniverse({ universeId, isForSale: true });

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

  if (isLoadingPermissions || isLoadingPasses) {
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
      <FreeTrialTopBarChipToggle universeId={universeId} />
      <FreeTrialsAnalyticsSummary universeId={universeId} />
      <FreeTrialsTable universeId={universeId} passes={passes} />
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
