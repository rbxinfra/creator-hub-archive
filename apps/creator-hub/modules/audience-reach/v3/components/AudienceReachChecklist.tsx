import type { FC } from 'react';
import { useTranslation, withTranslation } from '@rbx/intl';
import useTranslationWrapper from '@modules/analytics-translations/useTranslationWrapper';
import { translationKey } from '@modules/analytics-translations/wrapperFunctions';
import { TranslationNamespace } from '@modules/miscellaneous/localization';
import type { TAudienceReachRequirementCopy } from '../hooks/useAudienceReachV3Copy';
import AudienceReachRequirementList from './AudienceReachRequirementList';

export type TAudienceReachChecklistProps = {
  heading: string;
  requirements: TAudienceReachRequirementCopy[];
};

const AudienceReachChecklist: FC<TAudienceReachChecklistProps> = ({ heading, requirements }) => {
  const intl = useTranslation();
  const { translate } = intl;
  const { tPendingTranslation } = useTranslationWrapper(intl);

  const description = tPendingTranslation(
    'Complete requirements to unlock access for players under 16 and in additional regions.',
    'Description below the Audience Reach requirements checklist heading.',
    translationKey('Description.V3.Checklist', TranslationNamespace.AudienceReach),
  );
  const statusLabels = {
    Incomplete: tPendingTranslation(
      'Incomplete',
      'Accessible status label for an incomplete audience reach requirement.',
      translationKey('Label.V3.StatusIncomplete', TranslationNamespace.AudienceReach),
    ),
    Complete: tPendingTranslation(
      'Complete',
      'Accessible status label for a completed audience reach requirement.',
      translationKey('Label.V3.StatusComplete', TranslationNamespace.AudienceReach),
    ),
    Warning: translate('Badge.AtRisk'),
  };

  return (
    <section className='flex flex-col gap-large'>
      <div className='flex flex-col gap-xsmall'>
        <h2 className='text-heading-small margin-none'>{heading}</h2>
        <p className='text-body-medium content-default margin-none'>{description}</p>
      </div>
      <AudienceReachRequirementList requirements={requirements} statusLabels={statusLabels} />
    </section>
  );
};

export { AudienceReachChecklist };
export default withTranslation(AudienceReachChecklist, [TranslationNamespace.AudienceReach]);
