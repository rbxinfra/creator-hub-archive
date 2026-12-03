import type { FunctionComponent } from 'react';
import React from 'react';
import { useAuthentication } from '@modules/authentication/providers';
import { useCurrentGroup } from '@modules/providers/groups/GroupsProvider';
import FiltersProvider from '../../common/components/CreationsFiltersProvider';
import type { CreationsSection } from '../../common/utils/creationsSectionRoutes';
import CreationsContainer from './CreationsContainer';

export interface CreationsMetadataContainerProps {
  creationsSection?: CreationsSection;
}

const CreationsMetadataContainer: FunctionComponent<CreationsMetadataContainerProps> = ({
  creationsSection,
}) => {
  const currentGroup = useCurrentGroup();
  const { user } = useAuthentication();

  return (
    <FiltersProvider>
      <CreationsContainer
        creationsSection={creationsSection}
        currentGroup={currentGroup}
        currentUser={user}
      />
    </FiltersProvider>
  );
};

export default CreationsMetadataContainer;
