import React, { type FunctionComponent } from 'react';
import { Translate } from '@rbx/intl';

const Questionnaire: FunctionComponent = () => {
  return (
    <div>
      <Translate
        namespace='CreatorDashboard.DeveloperQuestionnaire'
        translationKey='Questionnaire.Title'
      />
    </div>
  );
};

export default Questionnaire;
