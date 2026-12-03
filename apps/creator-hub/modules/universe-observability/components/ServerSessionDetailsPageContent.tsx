import type { FC } from 'react';
import { useCallback, useMemo, useState } from 'react';
import { useRouter } from 'next/router';
import { useTranslation } from '@rbx/intl';
import useTranslationWrapper from '@modules/analytics-translations/useTranslationWrapper';
import withNamespaceSwitchedTranslation from '@modules/analytics-translations/withNamespaceSwitchedTranslation';
import { translationKey } from '@modules/analytics-translations/wrapperFunctions';
import { TranslationNamespace } from '@modules/miscellaneous/localization';
import CardGrid from '../card-grid/components/CardGrid';
import {
  getDefaultCardGridLayout,
  normalizeCardGridLayout,
  type CardGridCatalogEntry,
  type CardGridLayoutInput,
} from '../card-grid/utils/cardGridLayout';
import { ClientSessionTimelineProvider } from '../context/ClientSessionTimelineContext';
import useServerJobDetails from '../hooks/useServerJobDetails';
import useUniverseRelatedServerJob from '../hooks/useUniverseRelatedServerJob';
import {
  CLIENT_SESSION_TIMESTAMP_QUERY_PARAM,
  parseClientSessionTimestampParam,
} from './ClientSessionDetailsPageContentV2';
import ClientSessionMemoryDumpChart from './ClientSessionMemoryDumpChart';
import ClientSessionMicroprofilerDumpChart from './ClientSessionMicroprofilerDumpChart';
import ClientSessionServerPlayersTable from './ClientSessionServerPlayersTable';
import ClientSessionTimeline from './ClientSessionTimeline';
import ClientSessionTimelineControls from './ClientSessionTimelineControls';
import ClientSessionTimelineServerLogsTable from './ClientSessionTimelineServerLogsTable';

const ServerSessionCardId = {
  Microprofiler: 'microprofiler',
  Memory: 'memory',
  ServerLogs: 'serverLogs',
  ServerPlayers: 'serverPlayers',
} as const;

type ServerSessionCardId = (typeof ServerSessionCardId)[keyof typeof ServerSessionCardId];

const SERVER_SESSION_CARD_CATALOG: readonly CardGridCatalogEntry<ServerSessionCardId>[] = [
  { id: ServerSessionCardId.Microprofiler, defaultEnabled: true },
  { id: ServerSessionCardId.Memory, defaultEnabled: true },
  { id: ServerSessionCardId.ServerLogs, defaultEnabled: true },
  { id: ServerSessionCardId.ServerPlayers, defaultEnabled: true },
];

/**
 * Dedicated server session observability page, addressed by server `jobId` (with optional
 * `?timestamp=<utc-epoch-ms>` deep-linking). Mirrors Client Session Details V2 without the
 * Client/Server switcher or Edit Sources drawer, showing Server MicroProfiler, Scene analysis,
 * Server logs, and Players.
 */
const ServerSessionDetailsPageContent: FC = () => {
  const router = useRouter();
  const { jobId, universeId } = useUniverseRelatedServerJob();
  const initialTimestampMs = router.isReady
    ? parseClientSessionTimestampParam(router.query?.[CLIENT_SESSION_TIMESTAMP_QUERY_PARAM])
    : undefined;
  const {
    data: server,
    placeId,
    isError: isServerError,
    isPending: isServerPending,
  } = useServerJobDetails({ universeId, jobId });

  const { translate } = useTranslationWrapper(useTranslation());
  const controlsHeading = translate(
    translationKey('Heading.ClientSessionTimelineControls', TranslationNamespace.ServerManagement),
  );
  const gridLabel = translate(
    translationKey(
      'Label.ClientSessionServerDraggableDetails',
      TranslationNamespace.ServerManagement,
    ),
  );
  const microprofilerTitle = translate(
    translationKey('Heading.ClientSessionMicroprofilerDump', TranslationNamespace.ServerManagement),
  );
  const sceneAnalysisTitle = translate(
    translationKey('Heading.ClientSessionSceneAnalysis', TranslationNamespace.ServerManagement),
  );
  const serverLogsTitle = translate(
    translationKey('Heading.ClientSessionServerLogs', TranslationNamespace.ServerManagement),
  );
  const playersTitle = translate(
    translationKey('Heading.ClientSessionServerPlayers', TranslationNamespace.ServerManagement),
  );

  const [rawLayout, setRawLayout] = useState<CardGridLayoutInput>(() =>
    getDefaultCardGridLayout(SERVER_SESSION_CARD_CATALOG),
  );
  const layout = useMemo(
    () => normalizeCardGridLayout(rawLayout, SERVER_SESSION_CARD_CATALOG),
    [rawLayout],
  );
  const handleLayoutChange = useCallback((nextLayout: CardGridLayoutInput) => {
    setRawLayout(normalizeCardGridLayout(nextLayout, SERVER_SESSION_CARD_CATALOG));
  }, []);

  const serverStartMs = server?.createTime.getTime();
  const renderCard = useCallback(
    (cardId: string) => {
      switch (cardId) {
        case ServerSessionCardId.Microprofiler:
          return (
            <ClientSessionMicroprofilerDumpChart
              universeId={universeId}
              jobId={jobId}
              titleLabel={microprofilerTitle}
            />
          );
        case ServerSessionCardId.Memory:
          return (
            <ClientSessionMemoryDumpChart
              universeId={universeId}
              jobId={jobId}
              titleLabel={sceneAnalysisTitle}
            />
          );
        case ServerSessionCardId.ServerLogs:
          return (
            <ClientSessionTimelineServerLogsTable
              universeId={universeId}
              jobId={jobId}
              placeId={placeId}
              isServerError={isServerError}
              isServerPending={isServerPending}
              serverStartTimestampMs={serverStartMs}
              titleLabel={serverLogsTitle}
            />
          );
        case ServerSessionCardId.ServerPlayers:
          return (
            <ClientSessionServerPlayersTable
              universeId={universeId}
              jobId={jobId}
              titleLabel={playersTitle}
            />
          );
        default:
          return null;
      }
    },
    [
      isServerError,
      isServerPending,
      jobId,
      microprofilerTitle,
      placeId,
      playersTitle,
      sceneAnalysisTitle,
      serverLogsTitle,
      serverStartMs,
      universeId,
    ],
  );

  return (
    <ClientSessionTimelineProvider key={jobId}>
      <div className='flex flex-col gap-xxlarge padding-top-small'>
        <section className='flex flex-col gap-xlarge'>
          <h2 className='text-heading-small margin-none'>{controlsHeading}</h2>
          {/* No gap: the timeline chart keeps its own spacing above the axis labels. */}
          <div className='flex flex-col'>
            <ClientSessionTimelineControls universeId={universeId} jobId={jobId} />
            <ClientSessionTimeline
              universeId={universeId}
              jobId={jobId}
              initialTimestampMs={initialTimestampMs}
            />
          </div>
        </section>
        <CardGrid
          layout={layout}
          onLayoutChange={handleLayoutChange}
          renderCard={renderCard}
          label={gridLabel}
        />
      </div>
    </ClientSessionTimelineProvider>
  );
};

export default withNamespaceSwitchedTranslation(ServerSessionDetailsPageContent, [
  TranslationNamespace.ServerManagement,
]);
