import type { FC } from 'react';
import { Alert, Toggle } from '@rbx/foundation-ui';
import { useTranslation } from '@rbx/intl';
import { TranslationNamespace } from '@modules/miscellaneous/localization';
import ExperienceAccessSection from './ExperienceAccessSection';

type Props = {
  isChecked: boolean;
  isDisabled: boolean;
  cooldownMessage?: string;
  saveErrorMessage?: string;
  onCheckedChange: (checked: boolean) => void;
};

const ForYouRecommendationsSection: FC<Props> = ({
  isChecked,
  isDisabled,
  cooldownMessage,
  saveErrorMessage,
  onCheckedChange,
}) => {
  const { translateWithNamespace } = useTranslation();
  const heading = translateWithNamespace(
    TranslationNamespace.Access,
    'Heading.ForYouRecommendations',
  );
  const label = translateWithNamespace(TranslationNamespace.ExperienceReleases, 'Label.OptOut');
  const description = translateWithNamespace(
    TranslationNamespace.ExperienceReleases,
    'Description.Unlisted',
  );

  return (
    <ExperienceAccessSection title={heading}>
      <div className='flex flex-col gap-xsmall'>
        {saveErrorMessage ? (
          <Alert variant='Feedback' severity='Error' hasCloseAffordance={false}>
            {saveErrorMessage}
          </Alert>
        ) : null}
        {cooldownMessage ? (
          <Alert variant='Feedback' severity='Info' hasCloseAffordance={false}>
            {cooldownMessage}
          </Alert>
        ) : null}
        <Toggle
          size='Large'
          placement='Start'
          label={label}
          hint={description}
          isChecked={isChecked}
          isDisabled={isDisabled}
          onCheckedChange={onCheckedChange}
        />
      </div>
    </ExperienceAccessSection>
  );
};

export default ForYouRecommendationsSection;
