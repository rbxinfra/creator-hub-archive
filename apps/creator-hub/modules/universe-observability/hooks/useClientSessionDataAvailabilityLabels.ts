import { useMemo } from 'react';
import { useTranslation } from '@rbx/intl';
import useTranslationWrapper from '@modules/analytics-translations/useTranslationWrapper';
import { translationKey } from '@modules/analytics-translations/wrapperFunctions';
import { TranslationNamespace } from '@modules/miscellaneous/localization';

type ClientSessionDataAvailabilityLabels = {
  readonly browserColumn: string;
  readonly metadataField: string;
  readonly logs: string;
  readonly serverLogs: string;
  readonly microProfiler: string;
  readonly sceneAnalysisSnapshot: string;
};

// Consumers must register TranslationNamespace.ServerManagement.
const useClientSessionDataAvailabilityLabels = (): ClientSessionDataAvailabilityLabels => {
  const { tPendingTranslation } = useTranslationWrapper(useTranslation());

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
      microProfiler: tPendingTranslation(
        'MicroProfiler dump',
        'Data availability label indicating a session has a MicroProfiler dump.',
        translationKey(
          'Label.ClientSessionDataAvailability.MicroProfiler',
          TranslationNamespace.ServerManagement,
        ),
      ),
      sceneAnalysisSnapshot: tPendingTranslation(
        'Scene analysis snapshot',
        'Data availability label indicating a session has a scene analysis snapshot.',
        translationKey(
          'Label.ClientSessionDataAvailability.SceneAnalysisSnapshot',
          TranslationNamespace.ServerManagement,
        ),
      ),
    }),
    [tPendingTranslation],
  );
};

export default useClientSessionDataAvailabilityLabels;
