import { useMemo } from 'react';
import { useTranslation } from '@rbx/intl';
import type { FormattedText } from '@modules/analytics-translations/types';
import useTranslationWrapper from '@modules/analytics-translations/useTranslationWrapper';
import { translationKey } from '@modules/analytics-translations/wrapperFunctions';
import { TranslationNamespace } from '@modules/miscellaneous/localization';
import { ClientSessionExitReason } from '../types/ClientSessionExitReason';

export type ClientSessionStatusLabels = {
  readonly [ClientSessionExitReason.Active]: FormattedText;
  readonly [ClientSessionExitReason.Ended]: FormattedText;
  readonly [ClientSessionExitReason.Crashed]: FormattedText;
};

// Consumers must register TranslationNamespace.ServerManagement.
const useClientSessionStatusLabels = (): ClientSessionStatusLabels => {
  const { tPendingTranslation } = useTranslationWrapper(useTranslation());

  return useMemo(
    () => ({
      [ClientSessionExitReason.Active]: tPendingTranslation(
        'Active',
        'Client session status when the session is ongoing.',
        translationKey('Label.ClientSessionStatus.Active', TranslationNamespace.ServerManagement),
      ),
      [ClientSessionExitReason.Ended]: tPendingTranslation(
        'Ended',
        'Client session status when the session has finished.',
        translationKey('Label.ClientSessionStatus.Ended', TranslationNamespace.ServerManagement),
      ),
      [ClientSessionExitReason.Crashed]: tPendingTranslation(
        'Crashed',
        'Client session status when the session crashed.',
        translationKey('Label.ClientSessionStatus.Crashed', TranslationNamespace.ServerManagement),
      ),
    }),
    [tPendingTranslation],
  );
};

export default useClientSessionStatusLabels;
