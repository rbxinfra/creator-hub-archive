import type { FunctionComponent } from 'react';
import React from 'react';
import { useAuthentication } from '@modules/authentication/providers';
import { useCurrentGroup } from '@modules/providers/groups/GroupsProvider';
import FiltersProvider from '../../common/components/CreationsFiltersProvider';
import CreationsContainer from './CreationsContainer';

const CreationsMetadataContainer: FunctionComponent<React.PropsWithChildren> = () => {
  const currentGroup = useCurrentGroup();
  const { user } = useAuthentication();

  return (
    <FiltersProvider>
      <CreationsContainer currentGroup={currentGroup} currentUser={user} />
    </FiltersProvider>
  );
};

export default CreationsMetadataContainer;
