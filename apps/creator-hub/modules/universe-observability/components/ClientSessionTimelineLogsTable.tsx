/* oxlint-disable typescript/no-deprecated -- Client Sessions explicitly opts into evaluating the experimental analytics-ui card container. */

import type { FC } from 'react';
import { useCallback } from 'react';
import type { SingleChartCardContainerProps } from '@rbx/analytics-ui';
import { SingleChartCardContainer, TableStyleMode } from '@rbx/analytics-ui';
import { useTranslation } from '@rbx/intl';
import useTranslationWrapper from '@modules/analytics-translations/useTranslationWrapper';
import withNamespaceSwitchedTranslation from '@modules/analytics-translations/withNamespaceSwitchedTranslation';
import { translationKey } from '@modules/analytics-translations/wrapperFunctions';
import { TranslationNamespace } from '@modules/miscellaneous/localization';
import {
  useClientSessionTimeline,
  useExternalClientSessionTimestamp,
} from '../context/ClientSessionTimelineContext';
import useClientSessionLogsTable from '../hooks/useClientSessionLogsTable';
import useClientSessionMetadata from '../hooks/useClientSessionMetadata';
import ClientSessionLogsDataTable from './ClientSessionLogsDataTable';

// The logs card closes out the page, so the table takes the viewport left over after the page
// chrome above it (app header, breadcrumbs, session title, timeline scrubber, and the card's own
// header) and the footer below it. Viewport-relative so taller displays show more rows, with a
// floor that keeps short viewports at the table's own default height.
const PAGE_CHROME_HEIGHT = '510px';
const MIN_TABLE_HEIGHT = '480px';
const TABLE_HEIGHT = `max(${MIN_TABLE_HEIGHT}, calc(100vh - ${PAGE_CHROME_HEIGHT}))`;

// The card renders a summary row only when specs are present, and the logs card has no summaries.
const NO_CHART_SUMMARIES: SingleChartCardContainerProps['chartSummarySpecs'] = [];

type ClientSessionTimelineLogsTableProps = {
  readonly universeId: number | undefined;
  readonly sessionId: string | undefined;
};

/**
 * Every log of a session, kept in step with the timeline above it in both directions. The session
 * already scopes the query, so this table carries no date, severity, or search controls of its own.
 */
const ClientSessionTimelineLogsTable: FC<ClientSessionTimelineLogsTableProps> = ({
  universeId,
  sessionId,
}) => {
  const { tPendingTranslation } = useTranslationWrapper(useTranslation());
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
  const cardTitle = tPendingTranslation(
    'Logs',
    'Section heading for logs from an individual client session.',
    translationKey('Heading.ClientSessionLogs', TranslationNamespace.ServerManagement),
  );

  return (
    <SingleChartCardContainer chartSummarySpecs={NO_CHART_SUMMARIES} titleLabel={cardTitle}>
      {/* The card insets its content for a chart's own internal spacing, which a table does not
          have, so the table is nudged in to line up with the card title. */}
      <div className='margin-x-[var(--size-200)] margin-bottom-[var(--size-200)]'>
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
