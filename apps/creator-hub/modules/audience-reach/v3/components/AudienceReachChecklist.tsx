import type { FC } from 'react';
import { useTranslation } from '@rbx/intl';
import { TranslationNamespace } from '@modules/miscellaneous/localization';
import type { TAudienceReachRequirementCopy } from '../hooks/useAudienceReachV3Copy';
import AudienceReachRequirementList from './AudienceReachRequirementList';

export type TAudienceReachChecklistProps = {
  heading: string;
  description: string;
  requirements: TAudienceReachRequirementCopy[];
  unavailableNote?: string;
};

const AudienceReachChecklist: FC<TAudienceReachChecklistProps> = ({
  heading,
  description,
  requirements,
  unavailableNote,
}) => {
  const { translate, translateWithNamespace } = useTranslation();

  const statusLabels = {
    Incomplete: translateWithNamespace(
      TranslationNamespace.AudienceReach,
      'Label.V3.StatusIncomplete',
    ),
    Complete: translateWithNamespace(TranslationNamespace.AudienceReach, 'Label.V3.StatusComplete'),
    Warning: translate('Badge.AtRisk'),
  };

  return (
    <section className='flex flex-col gap-large'>
      <div className='flex flex-col gap-xsmall'>
        <h2 className='text-heading-small margin-none'>{heading}</h2>
        <p className='text-body-medium content-default margin-none'>{description}</p>
      </div>
      <AudienceReachRequirementList
        requirements={requirements}
        statusLabels={statusLabels}
        unavailableNote={unavailableNote}
      />
    </section>
  );
};

export { AudienceReachChecklist };
