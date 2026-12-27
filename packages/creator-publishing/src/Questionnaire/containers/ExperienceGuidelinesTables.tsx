import type { FunctionComponent } from 'react';
import React from 'react';
import type {
  V1Beta1ExperienceDescriptor as ExperienceDescriptor,
  V1Beta1CreatorOverrides as CreatorOverrides,
} from '@rbx/client-experience-guidelines-service/v1';
import type { RestrictedCountry } from '@rbx/client-experience-questionnaire/v1';
import AgeRecommendationTable from './AgeRecommendationTable';
import RestrictionsTable from './RestrictionsTable';

interface ExperienceGuidelinesTablesProps {
  universeId: number;
  restrictedCountries: Array<RestrictedCountry>;
  ageDisplay: string | null;
  ageContentDescriptors: Array<ExperienceDescriptor>;
  creatorOverrides: CreatorOverrides | null;
  isContentMaturityEnabled: boolean;
  isIncreaseMaturityEnabled: boolean;
  onIncreaseMaturity?: VoidFunction;
}

const ExperienceGuidelinesTables: FunctionComponent<
  React.PropsWithChildren<ExperienceGuidelinesTablesProps>
> = ({
  universeId,
  restrictedCountries,
  ageDisplay,
  ageContentDescriptors,
  creatorOverrides,
  isContentMaturityEnabled,
  isIncreaseMaturityEnabled,
  onIncreaseMaturity,
}) => {
  return (
    <div className='width-full margin-bottom-medium stroke-muted [border-top-style:solid] [border-top-width:var(--stroke-thin)] [border-bottom-style:solid] [border-bottom-width:var(--stroke-thin)]'>
      <AgeRecommendationTable
        universeId={universeId}
        contentDescriptors={ageContentDescriptors}
        displayName={ageDisplay}
        creatorOverrides={creatorOverrides}
        isContentMaturityEnabled={isContentMaturityEnabled}
        isIncreaseMaturityEnabled={isIncreaseMaturityEnabled}
        onIncreaseMaturity={onIncreaseMaturity}
      />
      <RestrictionsTable
        restrictedCountries={restrictedCountries}
        isContentMaturityEnabled={isContentMaturityEnabled}
      />
    </div>
  );
};
export default ExperienceGuidelinesTables;
