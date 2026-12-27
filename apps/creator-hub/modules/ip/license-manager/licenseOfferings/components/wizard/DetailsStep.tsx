import type { ChangeEvent, FunctionComponent } from 'react';
import { useCallback } from 'react';
import { useTranslationWithNamespace } from '@rbx/intl';
import { TranslationNamespace } from '@modules/miscellaneous/localization';
import { TextFieldWithEnhancedHelperTextV2 } from '../../../../components/TextFieldWithEnhancedHelperTextV2';
import { MAX_LICENSE_DESCRIPTION_LENGTH, MAX_LICENSE_NAME_LENGTH } from '../../../constants';
import type { WizardStepProps } from '../../licenseOfferingsTypes';

const DESCRIPTION_ROWS = 3;

const DetailsStep: FunctionComponent<WizardStepProps> = ({ draft, onChange }) => {
  const { translate } = useTranslationWithNamespace(TranslationNamespace.AgreementsManager);

  const handleNameChange = useCallback(
    (event: ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => {
      onChange({ name: event.target.value });
    },
    [onChange],
  );
  const handleDescriptionChange = useCallback(
    (event: ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => {
      onChange({ description: event.target.value });
    },
    [onChange],
  );

  const nameLabel = translate('Label.Name');
  const descriptionLabel = translate('Label.Description');

  return (
    <div className='flex flex-col gap-xlarge'>
      <div className='flex flex-col gap-medium'>
        <h3 className='text-title-medium content-emphasis margin-none'>
          {translate('Heading.LicenseDetails')}
        </h3>
        <p className='text-body-medium content-default margin-none'>
          {translate('Description.LicenseDetails')}
        </p>
      </div>
      <TextFieldWithEnhancedHelperTextV2
        aria-label={nameLabel}
        placeholder={nameLabel}
        value={draft.name}
        maxLength={MAX_LICENSE_NAME_LENGTH}
        showCharacterCount
        onChange={handleNameChange}
        fullWidth
      />
      <TextFieldWithEnhancedHelperTextV2
        aria-label={descriptionLabel}
        placeholder={descriptionLabel}
        value={draft.description}
        maxLength={MAX_LICENSE_DESCRIPTION_LENGTH}
        showCharacterCount
        multiline
        rows={DESCRIPTION_ROWS}
        onChange={handleDescriptionChange}
        fullWidth
      />
    </div>
  );
};

export default DetailsStep;
