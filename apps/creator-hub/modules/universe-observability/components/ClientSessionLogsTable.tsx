import type { FC } from 'react';
import { useCallback, useMemo, useState } from 'react';
import useClientSessionLogSeverities from '../hooks/useClientSessionLogSeverities';
import useClientSessionLogsTable from '../hooks/useClientSessionLogsTable';
import useClientSessionMetadata from '../hooks/useClientSessionMetadata';
import { LogSeverity } from '../types/LogSeverity';
import { getLogFilter } from '../utils/logFilters';
import ClientSessionLogsDataTable from './ClientSessionLogsDataTable';
import ClientSessionLogsDownloadButton from './ClientSessionLogsDownloadButton';
import LogSearchInput from './LogSearchInput';
import SeveritySelector from './SeveritySelector';

// Output and Info logs still appear in the table; creators just can't filter down to them.
const CLIENT_LOG_SEVERITIES = [LogSeverity.Warning, LogSeverity.Error] as const;

// The logs table is the last thing on the page, so it takes the viewport left over after the page
// chrome above it (app header, breadcrumbs, session title, section heading, and the filter row)
// and the footer below it. Viewport-relative so taller displays show more rows, with a floor that
// keeps short viewports at the table's own default height.
const PAGE_CHROME_HEIGHT = '370px';
const MIN_TABLE_HEIGHT = '480px';
const TABLE_HEIGHT = `max(${MIN_TABLE_HEIGHT}, calc(100vh - ${PAGE_CHROME_HEIGHT}))`;

type ClientSessionLogsTableProps = {
  readonly universeId: number | undefined;
  readonly sessionId: string | undefined;
};

const ClientSessionLogsTable: FC<ClientSessionLogsTableProps> = ({ universeId, sessionId }) => {
  // Carried from session to session, so triaging one session after another keeps the same
  // severity filter. An empty selection means every severity.
  const [severities, setSeverities] = useClientSessionLogSeverities(CLIENT_LOG_SEVERITIES);
  const [logSearchKey, setLogSearchKey] = useState('');
  const filter = useMemo(() => getLogFilter(severities, logSearchKey), [logSearchKey, severities]);
  const handleLogSearchChange = useCallback((nextLogSearchKey: string) => {
    setLogSearchKey(nextLogSearchKey);
  }, []);
  // The query lives alongside the filter controls so the download button can export the same rows
  // the table below it is showing.
  const { isError, isLoading, logs, navigation, resetKey } = useClientSessionLogsTable({
    universeId,
    sessionId,
    filter,
  });
  const sessionKey = `${String(universeId)}:${String(sessionId)}`;
  const [logObservation, setLogObservation] = useState({
    sessionKey,
    hasObservedLogs: logs.length > 0,
  });
  // Preserve proof that this session has returned logs across filter-query replacements. Adjusting
  // this state during render avoids an effect-only extra frame with the wrong empty-state label.
  if (logObservation.sessionKey !== sessionKey) {
    setLogObservation({ sessionKey, hasObservedLogs: logs.length > 0 });
  } else if (!logObservation.hasObservedLogs && logs.length > 0) {
    setLogObservation({ sessionKey, hasObservedLogs: true });
  }
  const hasObservedSessionLogs =
    logObservation.sessionKey === sessionKey && logObservation.hasObservedLogs;
  // Shares the cached query `useClientLogs` already depends on, so this adds no extra request.
  const { data: sessionMetadata } = useClientSessionMetadata({ universeId, sessionId });

  return (
    <div className='flex flex-col gap-medium'>
      <div className='flex flex-col gap-medium width-full large:flex-row'>
        <SeveritySelector
          allowedSeverities={CLIENT_LOG_SEVERITIES}
          value={severities}
          onChange={setSeverities}
        />
        <LogSearchInput value={logSearchKey} onDebouncedChange={handleLogSearchChange} />
        <ClientSessionLogsDownloadButton
          isDisabled={isError || isLoading}
          logs={logs}
          sessionId={sessionId}
        />
      </div>
      {/* A filter change replaces the whole result set, so `resetKey` remounts the table instead of
          leaving it scrolled into rows the current filter no longer has. */}
      <ClientSessionLogsDataTable
        key={resetKey}
        hasSessionLog={sessionMetadata?.hasSessionLog}
        height={TABLE_HEIGHT}
        isError={isError}
        isLoading={isLoading}
        logs={logs}
        navigation={navigation}
        showFilteredEmptyState={filter !== undefined && hasObservedSessionLogs}
      />
    </div>
  );
};

export default ClientSessionLogsTable;
