import type { FC } from 'react';
import { useTranslation, withTranslation } from '@rbx/intl';
import FailureView from '@modules/miscellaneous/components/FailureView/FailureView';
import { TranslationNamespace } from '@modules/miscellaneous/localization';

type TAudienceReachV3LoadErrorProps = {
  onRetry: VoidFunction;
};

const AudienceReachV3LoadError: FC<TAudienceReachV3LoadErrorProps> = ({ onRetry }) => {
  const { translateWithNamespace } = useTranslation();

  return (
    <FailureView
      className='padding-y-xxlarge'
      message={translateWithNamespace(
        TranslationNamespace.AudienceReach,
        'Message.FailedToLoadPage',
      )}
      buttonText={translateWithNamespace(
        TranslationNamespace.AudienceReach,
        'Action.FailedToLoadPage',
      )}
      onReload={onRetry}
    />
  );
};

export default withTranslation(AudienceReachV3LoadError, [TranslationNamespace.AudienceReach]);
