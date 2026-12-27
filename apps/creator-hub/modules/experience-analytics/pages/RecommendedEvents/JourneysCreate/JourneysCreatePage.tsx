'use memo';

import type { FC } from 'react';
import JourneysFlagGate from '../Journeys/components/JourneysFlagGate';
import JourneyConfigWizard from './components/JourneyConfigWizard';
import { makeEmptyJourney } from './journeyFormValues';

const JourneysCreatePage: FC = () => {
  return (
    <JourneysFlagGate>
      {(resource) => (
        <JourneyConfigWizard universeId={resource.id} initialValues={makeEmptyJourney()} />
      )}
    </JourneysFlagGate>
  );
};

export default JourneysCreatePage;
