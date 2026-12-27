import { useMemo } from 'react';
import { useTranslation } from '@rbx/intl';
import type { FormattedText } from '@modules/analytics-translations/types';
import useTranslationWrapper from '@modules/analytics-translations/useTranslationWrapper';
import { translationKey } from '@modules/analytics-translations/wrapperFunctions';
import { TranslationNamespace } from '@modules/miscellaneous/localization';

export type SessionBrowserFilterLabels = {
  readonly funnelEventsLabel: FormattedText;
  readonly largestFunnelStepLabel: FormattedText;
  readonly customEventsLabel: FormattedText;
  readonly hasPlayerSupportRequestLabel: FormattedText;
  readonly hasSessionLogLabel: FormattedText;
  readonly deviceRamLabel: FormattedText;
  readonly durationLabel: FormattedText;
  readonly minFpsLabel: FormattedText;
  readonly usedMemoryLabel: FormattedText;
  readonly exitReasonLabel: FormattedText;
  readonly sessionIdsLabel: FormattedText;
};

const useSessionBrowserFilterLabels = (): SessionBrowserFilterLabels => {
  const { translate, tPendingTranslation } = useTranslationWrapper(useTranslation());

  return useMemo(
    () => ({
      funnelEventsLabel: tPendingTranslation(
        'Contains funnel events',
        'Filter for client sessions that include selected funnel events.',
        translationKey('Label.ContainsFunnelEvents', TranslationNamespace.ServerManagement),
      ),
      largestFunnelStepLabel: tPendingTranslation(
        'Largest funnel step completed',
        'Filter for the furthest funnel step a client session completed.',
        translationKey('Label.LargestFunnelStepCompleted', TranslationNamespace.ServerManagement),
      ),
      customEventsLabel: tPendingTranslation(
        'Contains custom events',
        'Filter for client sessions that include selected custom events.',
        translationKey('Label.ContainsCustomEvents', TranslationNamespace.ServerManagement),
      ),
      hasPlayerSupportRequestLabel: tPendingTranslation(
        'Has player support request',
        'Filter for client sessions that include a player support request.',
        translationKey('Label.HasPlayerSupportRequest', TranslationNamespace.ServerManagement),
      ),
      hasSessionLogLabel: tPendingTranslation(
        'Has session logs',
        'Filter for client sessions that include a session log.',
        translationKey('Label.HasSessionLog', TranslationNamespace.ServerManagement),
      ),
      deviceRamLabel: tPendingTranslation(
        'Memory capacity',
        'Filter for device RAM in megabytes.',
        translationKey('Label.MemoryCapacity', TranslationNamespace.ServerManagement),
      ),
      durationLabel: translate(
        translationKey(
          'Label.ClientSessionBrowserSessionDuration',
          TranslationNamespace.ServerManagement,
        ),
      ),
      minFpsLabel: translate(
        translationKey('Label.ClientSessionMetadataMinFps', TranslationNamespace.ServerManagement),
      ),
      usedMemoryLabel: translate(
        translationKey(
          'Label.ClientSessionBrowserMaxMemoryUsage',
          TranslationNamespace.ServerManagement,
        ),
      ),
      exitReasonLabel: tPendingTranslation(
        'Exit reason',
        'Filter for how a client session ended.',
        translationKey('Label.ExitReason', TranslationNamespace.ServerManagement),
      ),
      sessionIdsLabel: tPendingTranslation(
        'Session IDs',
        'Filter chip listing the client session IDs the browser is limited to.',
        translationKey('Label.SessionIds', TranslationNamespace.ServerManagement),
      ),
    }),
    [tPendingTranslation, translate],
  );
};

export default useSessionBrowserFilterLabels;
