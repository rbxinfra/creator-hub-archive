import type { FC } from 'react';
import { Alert } from '@rbx/foundation-ui';
import { useTranslation, withTranslation } from '@rbx/intl';
import { TranslationNamespace } from '@modules/miscellaneous/localization';

type MomentsCreatorEligibilityErrorBannerProps = {
  onRetry: () => void;
};

const MomentsCreatorEligibilityErrorBanner: FC<MomentsCreatorEligibilityErrorBannerProps> = ({
  onRetry,
}) => {
  const { translate } = useTranslation();

  return (
    <Alert
      className='width-full'
      variant='Feedback'
      severity='Error'
      hasCloseAffordance={false}
      primaryActionLabel={translate('Action.FailedToLoadPage' /* TranslationNamespace.Error */)}
      onPrimaryAction={onRetry}
      data-testid='moments-creator-eligibility-error-banner'>
      <div className='flex flex-col gap-xsmall'>
        <span className='text-label-medium content-emphasis'>
          {translate('Heading.GenericError' /* TranslationNamespace.Error */)}
        </span>
        <span className='text-body-medium content-default'>
          {translate('Message.FailedToLoadPage' /* TranslationNamespace.Error */)}
        </span>
      </div>
    </Alert>
  );
};

export default withTranslation(MomentsCreatorEligibilityErrorBanner, [TranslationNamespace.Error]);
