/* oxlint-disable typescript/no-deprecated -- Client Sessions explicitly opts into evaluating the experimental analytics-ui card container. */

import type { FC } from 'react';
import { useCallback } from 'react';
import type { SingleChartCardContainerProps } from '@rbx/analytics-ui';
import { SingleChartCardContainer, TableStyleMode } from '@rbx/analytics-ui';
import withNamespaceSwitchedTranslation from '@modules/analytics-translations/withNamespaceSwitchedTranslation';
import { TranslationNamespace } from '@modules/miscellaneous/localization';
import { CARD_GRID_CARD_CONTENT_HEIGHT_PX } from '../card-grid/utils/cardGridLayout';
import {
  useClientSessionTimeline,
  useExternalClientSessionTimestamp,
} from '../context/ClientSessionTimelineContext';
import useClientSessionLogsTable from '../hooks/useClientSessionLogsTable';
import useClientSessionMetadata from '../hooks/useClientSessionMetadata';
import ClientSessionLogsDataTable from './ClientSessionLogsDataTable';

// The logs card is one card among several now, so it takes the same height as the charts it shares
// rows with and scrolls its rows inside that, rather than growing to the viewport. The card insets
// the table by its own bottom margin, which comes out of the height so every card ends level.
const TABLE_HEIGHT = `calc(${CARD_GRID_CARD_CONTENT_HEIGHT_PX}px - var(--size-200))`;
// A table sizes itself from its rows and from what it assumes its own header costs, and its body is
// capped rather than stretched, so it settles a little under the height it was handed. Holding that
// height here rather than leaving it to the table keeps a logs card level with the chart beside it.
const TABLE_AREA_STYLE = { height: TABLE_HEIGHT };

// The card renders a summary row only when specs are present, and the logs card has no summaries.
const NO_CHART_SUMMARIES: SingleChartCardContainerProps['chartSummarySpecs'] = [];

type ClientSessionTimelineLogsTableProps = {
  readonly universeId: number | undefined;
  readonly sessionId: string | undefined;
  readonly titleLabel: string;
};

/**
 * Every log of a session, kept in step with the timeline above it in both directions. The session
 * already scopes the query, so this table carries no date, severity, or search controls of its own.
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
  // Read oldest first, so the rows run the same direction as the timeline above them. Paging
  // through a session is far too expensive to run for every value a scrubber drag passes
  // through, so the table follows where the drag came to rest.
  const { isError, isLoading, logs, navigation, resetKey } = useClientSessionLogsTable({
    universeId,
    sessionId,
    selectedTimestampMs: committedTimestampMs,
    sortOrder: 'ascending',
  });
  const { data: sessionMetadata } = useClientSessionMetadata({ universeId, sessionId });

  return (
    <SingleChartCardContainer chartSummarySpecs={NO_CHART_SUMMARIES} titleLabel={titleLabel}>
      {/* The card insets its content for a chart's own internal spacing, which a table does not
          have, so the table is nudged in to line up with the card title. */}
      <div
        className='margin-x-[var(--size-200)] margin-bottom-[var(--size-200)]'
        style={TABLE_AREA_STYLE}>
        <ClientSessionLogsDataTable
          key={resetKey}
          hasSessionLog={sessionMetadata?.hasSessionLog}
          height={TABLE_HEIGHT}
          isError={isError}
          isLoading={isLoading}
          logs={logs}
          navigation={navigation}
          onVisibleTimestampChange={handleVisibleTimestampChange}
          selectedTimestampMs={selectedTimestampMs}
          tableStyleMode={TableStyleMode.Minimal}
        />
      </div>
    </SingleChartCardContainer>
  );
};

export default withNamespaceSwitchedTranslation(ClientSessionTimelineLogsTable, [
  TranslationNamespace.ServerManagement,
]);
