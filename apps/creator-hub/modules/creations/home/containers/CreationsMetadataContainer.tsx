import type { FunctionComponent } from 'react';
import React from 'react';
import { useAuthentication } from '@modules/authentication/providers';
import { useCurrentGroup } from '@modules/providers/groups/GroupsProvider';
import FiltersProvider from '../../common/components/CreationsFiltersProvider';
import useVerificationMetadata from '../../verification/hooks/useVerificationMetadata';
import CreationsContainer from './CreationsContainer';

const CreationsMetadataContainer: FunctionComponent<React.PropsWithChildren> = () => {
  const currentGroup = useCurrentGroup();
  const { user } = useAuthentication();

  const verificationMetadata = useVerificationMetadata();

  return (
    <FiltersProvider>
      <CreationsContainer
        verificationMetadata={verificationMetadata}
        currentGroup={currentGroup}
        currentUser={user}
      />
    </FiltersProvider>
  );
};

export default CreationsMetadataContainer;
