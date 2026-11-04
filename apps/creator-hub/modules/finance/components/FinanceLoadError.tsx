import type { FunctionComponent } from 'react';
import { Button } from '@rbx/foundation-ui';
import { useTranslation } from '@rbx/intl';
import useTranslationWrapper from '@modules/analytics-translations/useTranslationWrapper';
import { translationKey } from '@modules/analytics-translations/wrapperFunctions';
import TranslationNamespace from '@modules/miscellaneous/localization/enums/TranslationNamespace';

type FinanceLoadErrorProps = {
  onRetry: () => void;
};

const FinanceLoadError: FunctionComponent<FinanceLoadErrorProps> = ({ onRetry }) => {
  const { tPendingTranslation } = useTranslationWrapper(useTranslation());

  return (
    <div role='alert' className='flex items-center justify-between gap-small'>
      <span className='text-label-small content-system-alert'>
        {tPendingTranslation(
          'Balance unavailable.',
          'Message shown when a creator balance could not be loaded.',
          translationKey('Description.FinanceBalanceUnavailable', TranslationNamespace.Wallet),
        )}
      </span>
      <Button variant='Standard' size='Small' onClick={onRetry}>
        {tPendingTranslation(
          'Retry',
          'Button that retries loading finance overview data.',
          translationKey('Action.RetryFinanceOverview', TranslationNamespace.Wallet),
        )}
      </Button>
    </div>
  );
};

export default FinanceLoadError;
