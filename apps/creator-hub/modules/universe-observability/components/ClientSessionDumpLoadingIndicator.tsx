import type { FC } from 'react';
import { ProgressCircle } from '@rbx/foundation-ui';
import { useTranslation } from '@rbx/intl';
import useTranslationWrapper from '@modules/analytics-translations/useTranslationWrapper';
import withNamespaceSwitchedTranslation from '@modules/analytics-translations/withNamespaceSwitchedTranslation';
import { translationKey } from '@modules/analytics-translations/wrapperFunctions';
import { TranslationNamespace } from '@modules/miscellaneous/localization';

/**
 * Shown in a dump card's header while the dump for the second the timeline moved to loads. The
 * previous second's dump stays on screen meanwhile, so this is what tells a reader it is out of date.
 */
const ClientSessionDumpLoadingIndicator: FC = () => {
  const { tPendingTranslation } = useTranslationWrapper(useTranslation());
  const label = tPendingTranslation(
    'Loading the selected second',
    'Accessible label for the spinner on a client session dump card while the dump for the second the timeline moved to loads. The previous second stays on screen until it arrives.',
    translationKey('Label.ClientSessionDumpLoadingSecond', TranslationNamespace.ServerManagement),
  );

  return <ProgressCircle ariaLabel={label} size='Small' variant='Indeterminate' />;
};

export default withNamespaceSwitchedTranslation(ClientSessionDumpLoadingIndicator, [
  TranslationNamespace.ServerManagement,
]);
