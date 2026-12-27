import type { FC } from 'react';
import { Alert } from '@rbx/foundation-ui';
import { useTranslation, withTranslation } from '@rbx/intl';
import { TranslationNamespace } from '@modules/miscellaneous/localization';
import { idVerificationActionUrl } from '@modules/publishing-permissions/constants/tiers';

const handlePrimaryAction = () => {
  window.open(idVerificationActionUrl, '_blank', 'noopener,noreferrer');
};

const MomentsIdVerificationBanner: FC = () => {
  const { translate } = useTranslation();

  return (
    <Alert
      className='width-full'
      variant='Feedback'
      severity='Warning'
      hasCloseAffordance={false}
      primaryActionLabel={translate('Label.VerifyId' /* TranslationNamespace.Creations */)}
      onPrimaryAction={handlePrimaryAction}
      data-testid='moments-id-verification-banner'>
      <div className='flex flex-col gap-xsmall'>
        <span className='text-label-medium content-emphasis'>
          {translate('Heading.MomentsIdVerificationRequired' /* TranslationNamespace.Creations */)}
        </span>
        <span className='text-body-medium content-default'>
          {translate('Message.MomentsIdVerificationRequired' /* TranslationNamespace.Creations */)}
        </span>
      </div>
    </Alert>
  );
};

export default withTranslation(MomentsIdVerificationBanner, [TranslationNamespace.Creations]);
