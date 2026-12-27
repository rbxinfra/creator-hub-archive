import type { FC } from 'react';
import { useCallback, useMemo, useRef } from 'react';
import type { SingleChartCardContainerProps } from '@rbx/analytics-ui';
import { SingleChartCardContainer, TableStyleMode } from '@rbx/analytics-ui';
import { useFlag } from '@rbx/flags';
import type { StudioDialogParams } from '@rbx/studio';
import { isServerLogStructuredStackTracesEnabled } from '@generated/flags/creatorServicesInsights';
import withNamespaceSwitchedTranslation from '@modules/analytics-translations/withNamespaceSwitchedTranslation';
import useComponentSize from '@modules/charts-generic/components/useComponentSize';
import { useUnifiedLoggerProvider } from '@modules/miscellaneous/hooks/UnifiedLoggerProvider';
import useStudio from '@modules/miscellaneous/hooks/useStudio';
import { TranslationNamespace } from '@modules/miscellaneous/localization';
import { CARD_GRID_CARD_CONTENT_HEIGHT_PX } from '../card-grid/utils/cardGridLayout';
import {
  useClientSessionTimeline,
  useExternalClientSessionTimestamp,
} from '../context/ClientSessionTimelineContext';
import useClientSessionLogSeverities from '../hooks/useClientSessionLogSeverities';
import useClientSessionMetadata from '../hooks/useClientSessionMetadata';
import useClientSessionServerLogsTable from '../hooks/useClientSessionServerLogsTable';
import useHasObservedClientSessionLogs from '../hooks/useHasObservedClientSessionLogs';
import { CLIENT_LOG_SEVERITIES } from '../types/LogSeverity';
import { getLogFilter } from '../utils/logFilters';
import ServerLogsDataTable from './ServerLogsDataTable';
import SessionLogsDownloadButton from './SessionLogsDownloadButton';
import SeveritySelector from './SeveritySelector';

// The server logs card is one card in a grid, so it takes the grid's card height and scrolls its
// rows inside that. The card insets the table by its own bottom margin, which comes out of the
// height so every card ends level.
const CONTENT_HEIGHT = `calc(${CARD_GRID_CARD_CONTENT_HEIGHT_PX}px - var(--size-200))`;
// A table settles a little under the height it was handed, so the content area holds the height
// rather than leaving it to the table, keeping the card level with its neighbour.
const CONTENT_AREA_STYLE = { height: CONTENT_HEIGHT };

// The card renders a summary row only when specs are present, and the logs card has no summaries.
const NO_CHART_SUMMARIES: SingleChartCardContainerProps['chartSummarySpecs'] = [];

// Shared with the server logs page, so opening a frame in Studio counts the same from either.
const OPEN_IN_STUDIO_EVENT = 'clickServerLogStackFrame.openInStudio';

type ClientSessionTimelineServerLogsTableProps = {
  readonly universeId: number | undefined;
  readonly sessionId?: string | undefined;
  readonly jobId?: string;
  readonly placeId?: number;
  readonly isServerError?: boolean;
  readonly isServerPending?: boolean;
  readonly serverStartTimestampMs?: number;
  readonly titleLabel: string;
};

/**
 * Every log of the game server a session ran on (or a dedicated server job), kept in step with the
 * timeline above it in both directions.
 */
const ClientSessionTimelineServerLogsTable: FC<ClientSessionTimelineServerLogsTableProps> = ({
  universeId,
  sessionId,
  jobId,
  placeId,
  isServerError = false,
  isServerPending = false,
  serverStartTimestampMs,
  titleLabel,
}) => {
  const { committedTimestampMs, selectTimestamp } = useClientSessionTimeline();
  const selectedTimestampMs = useExternalClientSessionTimestamp('serverLogs');
  const handleVisibleTimestampChange = useCallback(
    (timestampMs: number) => {
      selectTimestamp({ phase: 'commit', source: 'serverLogs', timestampMs });
    },
    [selectTimestamp],
  );
  // Shared with the client logs cards, so the severities a creator triages by carry across sides.
  const [severities, setSeverities] = useClientSessionLogSeverities(CLIENT_LOG_SEVERITIES);
  const filter = useMemo(() => getLogFilter(severities, ''), [severities]);
  // The Server side of a client session opens on the session's start; a dedicated server session
  // leaves the opening timestamp undefined so it reads from the server's own start without issuing
  // an unnecessary read-back query before `createTime`.
  const { data: sessionMetadata } = useClientSessionMetadata({ universeId, sessionId });
  const openingTimestampMs = sessionMetadata?.startedTime.getTime();
  // Reading the logs again for every value a scrubber drag passes through would be far too
  // expensive, so the table follows where the drag came to rest.
  const { isError, isLoading, logs, navigation, resetKey } = useClientSessionServerLogsTable({
    universeId,
    sessionId,
    jobId,
    placeId,
    filter,
    selectedTimestampMs: committedTimestampMs ?? openingTimestampMs,
    serverStartTimestampMs,
  });
  const hasObservedServerLogs = useHasObservedClientSessionLogs({
    universeId,
    sessionId: sessionId ? `session:${sessionId}` : jobId ? `job:${jobId}` : undefined,
    logs,
  });
  const { ready: isStructuredStackTracesFlagReady, value: isStructuredStackTracesEnabled } =
    useFlag(isServerLogStructuredStackTracesEnabled);
  const showStructuredStackTraces =
    isStructuredStackTracesFlagReady && isStructuredStackTracesEnabled;
  const { open: openStudio, dialog: studioDialog } = useStudio();
  const { unifiedLogger } = useUnifiedLoggerProvider();
  const handleOpenInStudio = useCallback(
    (params: StudioDialogParams) => {
      unifiedLogger.logClickEvent({ eventName: OPEN_IN_STUDIO_EVENT });
      openStudio(params);
    },
    [openStudio, unifiedLogger],
  );

  // The table takes whatever height the severity filter leaves, so the card stays level with its
  // neighbours however tall the filter renders.
  const filterRowRef = useRef<HTMLDivElement>(null);
  const { height: filterRowHeight } = useComponentSize(filterRowRef);
  const tableHeight = `calc(${CONTENT_HEIGHT} - ${filterRowHeight}px - var(--gap-medium))`;

  return (
    <SingleChartCardContainer
      chartSummarySpecs={NO_CHART_SUMMARIES}
      titleLabel={titleLabel}
      headerActions={
        <SessionLogsDownloadButton
          jobId={jobId ?? sessionMetadata?.jobId}
          logs={logs}
          isDisabled={isLoading}
          showStructuredStackTraces={showStructuredStackTraces}
        />
      }>
      {/* The card insets its content for a chart's own internal spacing, which a table does not
          have, so the table is nudged in to line up with the card title. */}
      <div
        className='flex flex-col gap-medium margin-x-[var(--size-200)] margin-bottom-[var(--size-200)]'
        style={CONTENT_AREA_STYLE}>
        <div ref={filterRowRef} className='flex'>
          <SeveritySelector
            allowedSeverities={CLIENT_LOG_SEVERITIES}
            value={severities}
            onChange={setSeverities}
          />
        </div>
        {/* A filter change replaces the whole result set, so `resetKey` remounts the table instead
            of leaving it scrolled into rows the current filter no longer has. */}
        <ServerLogsDataTable
          key={resetKey}
          height={tableHeight}
          isError={isError || (placeId === undefined && isServerError)}
          isLoading={
            placeId === undefined ? !isServerError && (isServerPending || isLoading) : isLoading
          }
          logs={logs}
          navigation={navigation}
          onOpenInStudio={handleOpenInStudio}
          onVisibleTimestampChange={handleVisibleTimestampChange}
          selectedTimestampMs={selectedTimestampMs}
          showFilteredEmptyState={filter !== undefined && hasObservedServerLogs}
          showStructuredStackTraces={showStructuredStackTraces}
          tableStyleMode={TableStyleMode.Minimal}
        />
      </div>
      {studioDialog}
    </SingleChartCardContainer>
  );
};

export default withNamespaceSwitchedTranslation(ClientSessionTimelineServerLogsTable, [
  TranslationNamespace.Creations, // For stack traces open in studio button
  TranslationNamespace.ServerManagement,
]);
