import type { FunctionComponent } from 'react';
import { Alert } from '@rbx/foundation-ui';
import { useTranslation } from '@rbx/intl';
import useTranslationWrapper from '@modules/analytics-translations/useTranslationWrapper';
import { translationKey } from '@modules/analytics-translations/wrapperFunctions';
import TranslationNamespace from '@modules/miscellaneous/localization/enums/TranslationNamespace';

type FinanceActionsPermissionAlertProps = {
  onRetry: () => void;
};

const FinanceActionsPermissionAlert: FunctionComponent<FinanceActionsPermissionAlertProps> = ({
  onRetry,
}) => {
  const { tPendingTranslation } = useTranslationWrapper(useTranslation());

  return (
    <Alert
      variant='Feedback'
      severity='Error'
      hasCloseAffordance={false}
      primaryActionLabel={tPendingTranslation(
        'Retry',
        'Button that retries loading finance overview data.',
        translationKey('Action.RetryFinanceOverview', TranslationNamespace.Wallet),
      )}
      onPrimaryAction={onRetry}>
      {tPendingTranslation(
        'Actions unavailable.',
        'Message shown when finance action permissions could not be loaded.',
        translationKey('Description.FinanceActionsUnavailable', TranslationNamespace.Wallet),
      )}
    </Alert>
  );
};

export default FinanceActionsPermissionAlert;
