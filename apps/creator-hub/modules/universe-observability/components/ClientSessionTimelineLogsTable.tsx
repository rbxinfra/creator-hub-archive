import type { FC } from 'react';
import { useCallback, useMemo, useRef } from 'react';
import type { SingleChartCardContainerProps } from '@rbx/analytics-ui';
import { SingleChartCardContainer, TableStyleMode } from '@rbx/analytics-ui';
import withNamespaceSwitchedTranslation from '@modules/analytics-translations/withNamespaceSwitchedTranslation';
import useComponentSize from '@modules/charts-generic/components/useComponentSize';
import { TranslationNamespace } from '@modules/miscellaneous/localization';
import { CARD_GRID_CARD_CONTENT_HEIGHT_PX } from '../card-grid/utils/cardGridLayout';
import {
  useClientSessionTimeline,
  useExternalClientSessionTimestamp,
} from '../context/ClientSessionTimelineContext';
import useClientSessionLogSeverities from '../hooks/useClientSessionLogSeverities';
import useClientSessionLogsTable from '../hooks/useClientSessionLogsTable';
import useClientSessionMetadata from '../hooks/useClientSessionMetadata';
import useHasObservedClientSessionLogs from '../hooks/useHasObservedClientSessionLogs';
import { CLIENT_LOG_SEVERITIES } from '../types/LogSeverity';
import { getLogFilter } from '../utils/logFilters';
import ClientSessionLogsDataTable from './ClientSessionLogsDataTable';
import SessionLogsDownloadButton from './SessionLogsDownloadButton';
import SeveritySelector from './SeveritySelector';

// The logs card is one card among several now, so it takes the same height as the charts it shares
// rows with and scrolls its rows inside that, rather than growing to the viewport. The card insets
// the table by its own bottom margin, which comes out of the height so every card ends level.
const CONTENT_HEIGHT = `calc(${CARD_GRID_CARD_CONTENT_HEIGHT_PX}px - var(--size-200))`;
// A table sizes itself from its rows and from what it assumes its own header costs, and its body is
// capped rather than stretched, so it settles a little under the height it was handed. Holding that
// height here rather than leaving it to the table keeps a logs card level with the chart beside it.
const CONTENT_AREA_STYLE = { height: CONTENT_HEIGHT };

// The card renders a summary row only when specs are present, and the logs card has no summaries.
const NO_CHART_SUMMARIES: SingleChartCardContainerProps['chartSummarySpecs'] = [];

type ClientSessionTimelineLogsTableProps = {
  readonly universeId: number | undefined;
  readonly sessionId: string | undefined;
  readonly titleLabel: string;
};

/**
 * Every log of a session, kept in step with the timeline above it in both directions. The session
 * already scopes the query; the CSV export uses the rows loaded under the current severity filter.
 */
const ClientSessionTimelineLogsTable: FC<ClientSessionTimelineLogsTableProps> = ({
  universeId,
  sessionId,
  titleLabel,
}) => {
  const { committedTimestampMs, selectTimestamp } = useClientSessionTimeline();
  const selectedTimestampMs = useExternalClientSessionTimestamp('logs');
  const handleVisibleTimestampChange = useCallback(
    (timestampMs: number) => {
      selectTimestamp({ phase: 'commit', source: 'logs', timestampMs });
    },
    [selectTimestamp],
  );
  // Shared with the V1 logs table, so the severities a creator triages by carry between the two.
  const [severities, setSeverities] = useClientSessionLogSeverities(CLIENT_LOG_SEVERITIES);
  const filter = useMemo(() => getLogFilter(severities, ''), [severities]);
  // Read oldest first, so the rows run the same direction as the timeline above them. Paging
  // through a session is far too expensive to run for every value a scrubber drag passes
  // through, so the table follows where the drag came to rest.
  const { isError, isLoading, logs, navigation, resetKey } = useClientSessionLogsTable({
    universeId,
    sessionId,
    filter,
    selectedTimestampMs: committedTimestampMs,
    sortOrder: 'ascending',
  });
  const hasObservedSessionLogs = useHasObservedClientSessionLogs({ universeId, sessionId, logs });
  const { data: sessionMetadata } = useClientSessionMetadata({ universeId, sessionId });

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
        <SessionLogsDownloadButton sessionId={sessionId} logs={logs} isDisabled={isLoading} />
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
        <ClientSessionLogsDataTable
          key={resetKey}
          hasSessionLog={sessionMetadata?.hasSessionLog}
          height={tableHeight}
          isError={isError}
          isLoading={isLoading}
          logs={logs}
          navigation={navigation}
          onVisibleTimestampChange={handleVisibleTimestampChange}
          selectedTimestampMs={selectedTimestampMs}
          showFilteredEmptyState={filter !== undefined && hasObservedSessionLogs}
          tableStyleMode={TableStyleMode.Minimal}
        />
      </div>
    </SingleChartCardContainer>
  );
};

export default withNamespaceSwitchedTranslation(ClientSessionTimelineLogsTable, [
  TranslationNamespace.ServerManagement,
]);
