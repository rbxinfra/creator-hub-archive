import type { FC } from 'react';
import { useCallback } from 'react';
import { useRouter } from 'next/router';
import { Chip } from '@rbx/foundation-ui';
import { useTranslationWithNamespace } from '@rbx/intl';
import { PageLoading } from '@modules/miscellaneous/components';
import LoadError from '@modules/miscellaneous/error/LoadError';
import { useQueryParams } from '@modules/miscellaneous/hooks';
import { useUniverseId } from '@modules/monetization-shared/route/useUniverseId';
import CollaboratorPermissionsAccessContainer from './CollaboratorPermissionsAccessContainer';
import CollaboratorPermissionsEarlyTestersContainer from './CollaboratorPermissionsEarlyTestersContainer';

type PermissionsTab = 'access' | 'earlyTesters';

const CollaboratorPermissionsTabContainer: FC = () => {
  const router = useRouter();
  const route = useUniverseId();
  const { translate } = useTranslationWithNamespace('CreatorDashboard.Creations');
  const reload = useCallback(() => {
    router.reload();
  }, [router]);
  const [query, setQueryParams] = useQueryParams(['tab']);
  const tabParam = Array.isArray(query.tab) ? query.tab[0] : query.tab;
  const selectedTab: PermissionsTab = tabParam === 'earlyTesters' ? 'earlyTesters' : 'access';
  const selectAccessTab = useCallback(() => setQueryParams({ tab: 'access' }), [setQueryParams]);
  const selectEarlyTestersTab = useCallback(
    () => setQueryParams({ tab: 'earlyTesters' }),
    [setQueryParams],
  );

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
      {selectedTab === 'earlyTesters' && (
        <>
          {route.isLoading && <PageLoading />}
          {route.isError && <LoadError onReload={reload} />}
          {!route.isLoading && !route.isError && (
            <CollaboratorPermissionsEarlyTestersContainer universeId={route.universeId} />
          )}
        </>
      )}
    </div>
  );
};

export default CollaboratorPermissionsTabContainer;
