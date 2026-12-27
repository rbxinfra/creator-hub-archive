import type { FunctionComponent } from 'react';
import InfiniteScroll from 'react-infinite-scroll-component';
import { useFlag } from '@rbx/flags';
import { Dropdown, Menu, MenuItem, ProgressCircle, TextInput } from '@rbx/foundation-ui';
import { useTranslation } from '@rbx/intl';
import { Table, TableBody, TableCell, TableHead, TableRow, Typography } from '@rbx/ui';
import { isServerLogStructuredStackTracesEnabled } from '@generated/flags/creatorServicesInsights';
import useStudio from '@modules/miscellaneous/hooks/useStudio';
import type { ServerLogFiltersState } from '../../../hooks/useServerLogFilters';
import { LOG_SEVERITY_FILTER_OPTIONS } from '../../../hooks/useServerLogFilters';
import type { GameServerLog } from '../../../types/GameServerLog';
import type { LogSeverityFilterOption } from '../../../types/GameServerLogControls';
import ServerLogRow from './ServerLogRow';
import ServerLogsDateRangeControl from './ServerLogsDateRangeControl';
import type { ServerLogDateRangePreset } from './ServerLogsDateRangeControl';

// Translation keys for each option label (resolved against the ServerManagement namespace).
const LOG_SEVERITY_FILTER_LABEL_KEYS = {
  all: 'ServerDetailsPage.Logs.Severity.All',
  warning: 'ServerDetailsPage.Logs.Severity.Warning',
  error: 'ServerDetailsPage.Logs.Severity.Error',
} as const satisfies Record<LogSeverityFilterOption, string>;

// Ordered list of date range preset options shown in the logs date range control.
const DATE_RANGE_PRESET_OPTIONS: ServerLogDateRangePreset[] = [
  'all',
  'last1Hour',
  'last1Day',
  'last7Days',
  'custom',
];

/** A page of the logs query, independent of which logs API it came from. */
export type ServerLogsQueryResult = {
  logs: GameServerLog[];
  fetchNextPage: () => unknown;
  hasNextPage: boolean;
  isLoading: boolean;
  isError: boolean;
};

export interface ServerLogsListViewProps {
  filters: ServerLogFiltersState;
  query: ServerLogsQueryResult;
  /**
   * Links structured stack frames to the script in Studio. Requires real place and version ids
   * on the logs, so turn it off for logs that don't come from a place.
   */
  canOpenInStudio?: boolean;
}

/** Filter controls and an infinitely scrolling table of logs. */
const ServerLogsListView: FunctionComponent<ServerLogsListViewProps> = ({
  filters,
  query: { logs, fetchNextPage, hasNextPage, isLoading, isError },
  canOpenInStudio = true,
}) => {
  const { translateWithNamespace } = useTranslation();
  const { open: openStudio, dialog: studioDialog } = useStudio();
  const { ready: structuredStackTracesReady, value: structuredStackTracesEnabled } = useFlag(
    isServerLogStructuredStackTracesEnabled,
  );
  const showStructuredStackTraces = structuredStackTracesReady && structuredStackTracesEnabled;

  return (
    <div className='flex flex-col gap-xlarge'>
      {/* oxlint-disable-next-line rbx/no-unwrapped-react-text -- The Studio hook returns dialog elements, never bare text. */}
      {studioDialog}
      <div className='flex flex-row justify-between items-start'>
        <div className='flex flex-row gap-medium max-width-fit'>
          <ServerLogsDateRangeControl
            label={translateWithNamespace(
              'CreatorDashboard.ServerManagement',
              'ServerDetailsPage.Logs.DateRangeLabel',
            )}
            options={DATE_RANGE_PRESET_OPTIONS}
            value={filters.dateRangeSelection}
            onChange={filters.setDateRangeSelection}
          />
          <Dropdown
            label={translateWithNamespace(
              'CreatorDashboard.ServerManagement',
              'ServerDetailsPage.Logs.SeverityLabel',
            )}
            size='Medium'
            placeholder={translateWithNamespace(
              'CreatorDashboard.ServerManagement',
              LOG_SEVERITY_FILTER_LABEL_KEYS.all,
            )}
            className='min-width-[220px]'
            value={filters.severityOption}
            onValueChange={filters.handleSeverityChange}>
            <Menu>
              {LOG_SEVERITY_FILTER_OPTIONS.map((option) => (
                <MenuItem
                  key={option}
                  value={option}
                  title={translateWithNamespace(
                    'CreatorDashboard.ServerManagement',
                    LOG_SEVERITY_FILTER_LABEL_KEYS[option],
                  )}
                />
              ))}
            </Menu>
          </Dropdown>
        </div>
        <div className='self-end grow max-width-[30%]'>
          <TextInput
            placeholder={translateWithNamespace(
              'CreatorDashboard.ServerManagement',
              'ServerDetailsPage.Logs.SearchLabel',
            )}
            value={filters.rawSearch}
            className='width-full'
            id='search-logs'
            size='Medium'
            leadingIconName='icon-regular-magnifying-glass'
            onChange={(e) => filters.setRawSearch(e.target.value)}
          />
        </div>
      </div>
      {isLoading && (
        <Typography>
          {translateWithNamespace(
            'CreatorDashboard.ServerManagement',
            'ServerDetailsPage.Logs.Loading',
          )}
        </Typography>
      )}
      {isError && (
        <Typography>
          {translateWithNamespace(
            'CreatorDashboard.ServerManagement',
            'ServerDetailsPage.Logs.Error',
          )}
        </Typography>
      )}
      {!isLoading && !isError && (
        <InfiniteScroll
          dataLength={logs.length}
          next={fetchNextPage}
          hasMore={hasNextPage}
          loader={
            <div className='flex justify-center padding-large'>
              <ProgressCircle
                variant='Indeterminate'
                size='Medium'
                ariaLabel={translateWithNamespace(
                  'CreatorDashboard.ServerManagement',
                  'ServerDetailsPage.Logs.Loading',
                )}
              />
            </div>
          }
          endMessage={
            <div className='text-align-x-center padding-large'>
              <Typography variant='body2'>
                {translateWithNamespace(
                  'CreatorDashboard.ServerManagement',
                  'ServerDetailsPage.Logs.NoMoreLogs',
                )}
              </Typography>
            </div>
          }
          height='calc(100vh)'>
          <Table>
            <TableHead>
              <TableRow>
                <TableCell>
                  {translateWithNamespace(
                    'CreatorDashboard.ServerManagement',
                    'ServerDetailsPage.Logs.TimestampHeader',
                  )}
                </TableCell>
                <TableCell>
                  {translateWithNamespace(
                    'CreatorDashboard.ServerManagement',
                    'ServerDetailsPage.Logs.SeverityLabel',
                  )}
                </TableCell>
                <TableCell>
                  {translateWithNamespace(
                    'CreatorDashboard.ServerManagement',
                    'ServerDetailsPage.Logs.MessageHeader',
                  )}
                </TableCell>
                <TableCell />
              </TableRow>
            </TableHead>
            <TableBody>
              {logs.map((log) => (
                <ServerLogRow
                  log={log}
                  key={log.id}
                  showStructuredStackTraces={showStructuredStackTraces}
                  openStudio={canOpenInStudio ? openStudio : undefined}
                />
              ))}
            </TableBody>
          </Table>
        </InfiniteScroll>
      )}
    </div>
  );
};

export default ServerLogsListView;
