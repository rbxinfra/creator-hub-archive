import { useMemo } from 'react';
import { useTranslation } from '@rbx/intl';
import type { FormattedText } from '@modules/analytics-translations/types';
import useTranslationWrapper from '@modules/analytics-translations/useTranslationWrapper';
import { translationKey } from '@modules/analytics-translations/wrapperFunctions';
import { TranslationNamespace } from '@modules/miscellaneous/localization';

type ClientSessionDataAvailabilityLabels = {
  readonly browserColumn: FormattedText;
  readonly metadataField: FormattedText;
  readonly logs: FormattedText;
  readonly serverLogs: FormattedText;
  readonly playerSupportRequests: FormattedText;
  readonly microProfiler: FormattedText;
  readonly sceneAnalysisSnapshot: FormattedText;
};

// Consumers must register Analytics and ServerManagement. MicroProfiler and scene analysis reuse
// the data capture form's strings.
const useClientSessionDataAvailabilityLabels = (): ClientSessionDataAvailabilityLabels => {
  const { translate, tPendingTranslation } = useTranslationWrapper(useTranslation());

  return useMemo(
    () => ({
      browserColumn: tPendingTranslation(
        'Data availability',
        'Column heading for the data captured during a client session.',
        translationKey(
          'Label.ClientSessionBrowserDataAvailability',
          TranslationNamespace.ServerManagement,
        ),
      ),
      metadataField: tPendingTranslation(
        'Data Availability',
        'Label for the kinds of debug data captured for a client session.',
        translationKey(
          'Label.ClientSessionMetadataDataAvailability',
          TranslationNamespace.ServerManagement,
        ),
      ),
      logs: tPendingTranslation(
        'Client logs',
        'Data availability label indicating a session has client logs.',
        translationKey(
          'Label.ClientSessionDataAvailability.Logs',
          TranslationNamespace.ServerManagement,
        ),
      ),
      serverLogs: tPendingTranslation(
        'Server logs',
        'Data availability link to the game server logs for a client session.',
        translationKey(
          'Label.ClientSessionDataAvailability.ServerLogs',
          TranslationNamespace.ServerManagement,
        ),
      ),
      playerSupportRequests: tPendingTranslation(
        'Player support requests',
        'Label for player support requests filed during a client session.',
        translationKey(
          'Label.ClientSessionMetadataPlayerSupportRequests',
          TranslationNamespace.ServerManagement,
        ),
      ),
      microProfiler: translate(
        translationKey(
          'Heading.ClientSessionMicroprofilerDump',
          TranslationNamespace.ServerManagement,
        ),
      ),
      sceneAnalysisSnapshot: tPendingTranslation(
        'Scene analysis',
        'Option for a scene analysis data capture.',
        translationKey('Label.DataCapture.DataType.SceneAnalysis', TranslationNamespace.Analytics),
      ),
    }),
    [tPendingTranslation, translate],
  );
};

export default useClientSessionDataAvailabilityLabels;
