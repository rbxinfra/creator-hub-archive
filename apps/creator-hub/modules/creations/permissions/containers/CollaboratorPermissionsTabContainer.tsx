import type { FC } from 'react';
import { useCallback } from 'react';
import { useRouter } from 'next/router';
import { Chip } from '@rbx/foundation-ui';
import { useTranslationWithNamespace } from '@rbx/intl';
import { useAuthentication } from '@modules/authentication/providers';
import { PageLoading } from '@modules/miscellaneous/components';
import LoadError from '@modules/miscellaneous/error/LoadError';
import { useQueryParams } from '@modules/miscellaneous/hooks';
import { useUniverseId } from '@modules/monetization-shared/route/useUniverseId';
import { useCurrentGame } from '@modules/providers/game/GameProvider';
import AgeCheckRequiredScreen from '../components/AgeCheckRequiredScreen';
import { useIsCreatorAgeEligible } from '../hooks/useIsCreatorAgeEligible';
import CollaboratorPermissionsAccessContainer from './CollaboratorPermissionsAccessContainer';
import CollaboratorPermissionsEarlyTestersContainer from './CollaboratorPermissionsEarlyTestersContainer';

type PermissionsTab = 'access' | 'earlyTesters';

const CollaboratorPermissionsTabContainer: FC = () => {
  const router = useRouter();
  const route = useUniverseId();
  const { translate } = useTranslationWithNamespace('CreatorDashboard.Creations');
  const { user } = useAuthentication();
  const { gameDetails } = useCurrentGame();
  // this only works for user owned games, but group owned games have a different empty state than this component
  const isOwner = user?.id != null && gameDetails?.creator?.id === user.id;
  const reload = useCallback(() => {
    router.reload();
  }, [router]);
  const [query, setQueryParams] = useQueryParams(['tab']);
  const tabParam = Array.isArray(query.tab) ? query.tab[0] : query.tab;
  const universeId = route.isLoading || route.isError ? undefined : route.universeId;
  const {
    eligibilityResponse,
    isLoading: isAgeEligibilityLoading,
    isError: isAgeEligibilityError,
  } = useIsCreatorAgeEligible(universeId);
  const selectedTab: PermissionsTab = tabParam === 'earlyTesters' ? 'earlyTesters' : 'access';
  const selectAccessTab = useCallback(() => setQueryParams({ tab: 'access' }), [setQueryParams]);
  const selectEarlyTestersTab = useCallback(
    () => setQueryParams({ tab: 'earlyTesters' }),
    [setQueryParams],
  );

  if (route.isLoading || isAgeEligibilityLoading) {
    return <PageLoading />;
  }

  if (route.isError) {
    return <LoadError onReload={reload} />;
  }

  // The user is age verified, but too young to use Early Testers, so we hide the early testers tab.  Also acts as the fallback
  // if the age check fails.
  if (
    isAgeEligibilityError ||
    eligibilityResponse === null ||
    (eligibilityResponse.isAgeEstimationVerified && !eligibilityResponse.canInvitePlaytesters)
  ) {
    return (
      <div className='padding-top-large'>
        <CollaboratorPermissionsAccessContainer />
      </div>
    );
  }

  return (
    <div className='padding-top-large flex flex-col gap-xlarge'>
      <div className='flex gap-small'>
        <Chip
          text={translate('Label.AccessTab')}
          as='button'
          isChecked={selectedTab === 'access'}
          onCheckedChange={selectAccessTab}
        />
        <Chip
          text={translate('Tab.EarlyTesters')}
          as='button'
          isChecked={selectedTab === 'earlyTesters'}
          onCheckedChange={selectEarlyTestersTab}
        />
      </div>
      {selectedTab === 'access' && <CollaboratorPermissionsAccessContainer />}
      {selectedTab === 'earlyTesters' &&
        (eligibilityResponse.isAgeEstimationVerified ? (
          <CollaboratorPermissionsEarlyTestersContainer universeId={route.universeId} />
        ) : (
          <AgeCheckRequiredScreen isOwner={isOwner} />
        ))}
    </div>
  );
};

export default CollaboratorPermissionsTabContainer;
