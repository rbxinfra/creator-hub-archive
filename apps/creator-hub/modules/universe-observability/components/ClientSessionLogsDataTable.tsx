/* oxlint-disable typescript/no-deprecated -- Client Sessions explicitly opts into evaluating the experimental AdaptiveDataTable. */

import type { FC } from 'react';
import { useCallback, useMemo, useRef } from 'react';
import type {
  AdaptiveDataTableExpandableRow,
  AdaptiveDataTableExpansionCell,
  AdaptiveDataTableNavigation,
  AdaptiveDataTableValueCell,
  AdaptiveDataTableVisibleRowRange,
  TableStyleMode,
} from '@rbx/analytics-ui';
import { AdaptiveDataTable, AdaptiveDataTableExpandedRows } from '@rbx/analytics-ui';
import { Badge, IconButton, Tooltip, TooltipTrigger } from '@rbx/foundation-ui';
import { Locale, useLocalization, useTranslation } from '@rbx/intl';
import useTranslationWrapper from '@modules/analytics-translations/useTranslationWrapper';
import withNamespaceSwitchedTranslation from '@modules/analytics-translations/withNamespaceSwitchedTranslation';
import { translationKey } from '@modules/analytics-translations/wrapperFunctions';
import useCommonAdaptiveDataTableLabels from '@modules/charts-generic/constants/useCommonAdaptiveDataTableLabels';
import { TranslationNamespace } from '@modules/miscellaneous/localization';
import useClientSessionLogLabels from '../hooks/useClientSessionLogLabels';
import type { ClientSessionLog } from '../types/ClientSession';
import { LogSeverity } from '../types/LogSeverity';

const DATE_TIME_FORMAT_OPTIONS: Intl.DateTimeFormatOptions = {
  day: 'numeric',
  fractionalSecondDigits: 3,
  hour: 'numeric',
  minute: '2-digit',
  month: 'short',
  second: '2-digit',
  year: 'numeric',
};

const UTC_DATE_TIME_FORMAT_OPTIONS: Intl.DateTimeFormatOptions = {
  ...DATE_TIME_FORMAT_OPTIONS,
  timeZone: 'UTC',
  timeZoneName: 'short',
};

const SEVERITY_BADGE_VARIANTS = {
  [LogSeverity.Output]: 'Neutral',
  [LogSeverity.Info]: 'Standard',
  [LogSeverity.Warning]: 'Warning',
  [LogSeverity.Error]: 'Alert',
} as const;

type ClientLogRow = {
  readonly time: AdaptiveDataTableValueCell<string>;
  readonly severity: AdaptiveDataTableValueCell<string>;
  readonly message: AdaptiveDataTableValueCell<string>;
  readonly expansion: AdaptiveDataTableExpansionCell;
};

type StackTraceRow = {
  readonly stackTrace: AdaptiveDataTableValueCell<string>;
};

export type ClientSessionLogsDataTableProps = {
  readonly hasSessionLog?: boolean;
  readonly height?: number | string;
  readonly isError: boolean;
  readonly isLoading: boolean;
  readonly logs: readonly ClientSessionLog[];
  readonly navigation: AdaptiveDataTableNavigation;
  /** Show the filtered-result empty state instead of the session-level empty state. */
  readonly showFilteredEmptyState?: boolean;
  /** Reports the time of the topmost visible log as the reader scrolls. */
  readonly onVisibleTimestampChange?: (timestampMs: number) => void;
  readonly selectedTimestampMs?: number;
  readonly tableStyleMode?: TableStyleMode;
};

const getRowId = (row: ClientLogRow): string => row.time.value;

export const findClosestLogIndexAtOrAfter = (
  logs: readonly Pick<ClientSessionLog, 'messageTimestampMs'>[],
  selectedTimestampMs: number,
): number | undefined => {
  let closestIndex: number | undefined;
  let closestTimestamp = Number.POSITIVE_INFINITY;
  logs.forEach((log, index) => {
    const timestamp = log.messageTimestampMs.getTime();
    if (timestamp >= selectedTimestampMs && timestamp < closestTimestamp) {
      closestIndex = index;
      closestTimestamp = timestamp;
    }
  });
  return closestIndex;
};

const ClientSessionLogsDataTable: FC<ClientSessionLogsDataTableProps> = ({
  hasSessionLog,
  height,
  isError,
  isLoading,
  logs,
  navigation,
  showFilteredEmptyState,
  onVisibleTimestampChange,
  selectedTimestampMs,
  tableStyleMode,
}) => {
  const { locale } = useLocalization();
  const { tPendingTranslation } = useTranslationWrapper(useTranslation());
  const timeFormatter = useMemo(
    () => new Intl.DateTimeFormat(locale ?? Locale.English, DATE_TIME_FORMAT_OPTIONS),
    [locale],
  );
  const utcTimeFormatter = useMemo(
    () => new Intl.DateTimeFormat(locale ?? Locale.English, UTC_DATE_TIME_FORMAT_OPTIONS),
    [locale],
  );
  const { columnLabels, severityLabels } = useClientSessionLogLabels();
  const expansionLabels = useMemo(
    () => ({
      expand: (time: string) =>
        tPendingTranslation(
          'Expand stack trace for log at {time}',
          'Accessible label for expanding a client session log stack trace; {time} is the log time.',
          translationKey(
            'Action.ExpandClientSessionLogStackTrace',
            TranslationNamespace.ServerManagement,
          ),
          { time },
        ),
      collapse: (time: string) =>
        tPendingTranslation(
          'Collapse stack trace for log at {time}',
          'Accessible label for collapsing a client session log stack trace; {time} is the log time.',
          translationKey(
            'Action.CollapseClientSessionLogStackTrace',
            TranslationNamespace.ServerManagement,
          ),
          { time },
        ),
    }),
    [tPendingTranslation],
  );
  const rows = useMemo<AdaptiveDataTableExpandableRow<ClientLogRow, StackTraceRow>[]>(() => {
    const rowIdOccurrences = new Map<string, number>();
    return logs.map((log) => {
      const severityLabel = severityLabels[log.severity];
      const formattedTime = timeFormatter.format(log.messageTimestampMs);
      const formattedTimeUtc = utcTimeFormatter.format(log.messageTimestampMs);
      const rowIdOccurrence = rowIdOccurrences.get(log.id) ?? 0;
      rowIdOccurrences.set(log.id, rowIdOccurrence + 1);
      return {
        time: {
          type: 'value',
          header: columnLabels.time,
          value: `${log.id}#${rowIdOccurrence}`,
          displayString: () => formattedTime,
          renderContainer: ({ children }) => (
            <Tooltip position='top-center' title={formattedTimeUtc}>
              <TooltipTrigger className='bg-none stroke-none padding-none cursor-help [font:inherit] [color:inherit]'>
                <time dateTime={log.messageTimestampMs.toISOString()}>{children}</time>
              </TooltipTrigger>
            </Tooltip>
          ),
          sortable: false,
        },
        severity: {
          type: 'value',
          header: columnLabels.severity,
          value: severityLabel,
          renderContainer: () => (
            <Badge
              label={severityLabel}
              size='Small'
              variant={SEVERITY_BADGE_VARIANTS[log.severity]}
            />
          ),
          sortable: false,
        },
        message: {
          type: 'value',
          header: columnLabels.message,
          value: log.message,
          sortable: false,
        },
        expansion: {
          type: 'display',
          display: 'expansion',
          align: 'center',
          render: ({ canExpand, isExpanded, onToggleExpanded }) =>
            canExpand ? (
              <IconButton
                aria-expanded={isExpanded}
                ariaLabel={
                  isExpanded
                    ? expansionLabels.collapse(formattedTime)
                    : expansionLabels.expand(formattedTime)
                }
                icon={
                  isExpanded ? 'icon-regular-chevron-small-up' : 'icon-regular-chevron-small-down'
                }
                onClick={onToggleExpanded}
                size='Small'
                variant='Utility'
              />
            ) : null,
        },
        [AdaptiveDataTableExpandedRows]: log.stackTrace
          ? [
              {
                stackTrace: {
                  type: 'value',
                  header: columnLabels.stackTrace,
                  headerDivider: false,
                  sortable: false,
                  value: log.stackTrace,
                  renderContainer: ({ children }) => (
                    <div className='margin-bottom-[var(--size-400)] width-full radius-medium stroke-standard stroke-default padding-large'>
                      <pre className='margin-none [white-space:pre-wrap] [overflow-wrap:anywhere] [font-family:monospace]'>
                        {children}
                      </pre>
                    </div>
                  ),
                },
              },
            ]
          : [],
      };
    });
  }, [columnLabels, expansionLabels, logs, severityLabels, timeFormatter, utcTimeFormatter]);
  const errorLabel = tPendingTranslation(
    'Client logs could not be loaded.',
    'Error shown when client session logs fail to load.',
    translationKey('Message.ClientSessionLogsLoadError', TranslationNamespace.ServerManagement),
  );
  const noLogsLabel = tPendingTranslation(
    'No client logs found.',
    'Empty state shown when a client session has no logs.',
    translationKey('Message.NoClientSessionLogs', TranslationNamespace.ServerManagement),
  );
  // Log delivery lags the session metadata, so a session the service says has logs can still come
  // back empty. Tell the creator the logs are on their way instead of claiming the session produced none.
  const logsNotReadyLabel = tPendingTranslation(
    "This session's logs aren't available yet. Logs can take a while to show up, so check back later.",
    'Empty state shown when a client session has logs recorded but they are still being processed.',
    translationKey('Message.ClientSessionLogsNotReady', TranslationNamespace.ServerManagement),
  );
  const noMatchingLogsLabel = tPendingTranslation(
    'No logs match your filters.',
    'Empty state shown when a client session has logs but none match the filters in use.',
    translationKey('Message.NoMatchingClientSessionLogs', TranslationNamespace.ServerManagement),
  );
  // Once a caller has observed logs for this session, an empty filtered query means the filters
  // matched none of them. Until then, preserve the session-level delivery/no-logs explanation.
  const emptyStateLabel =
    showFilteredEmptyState === true
      ? noMatchingLogsLabel
      : hasSessionLog === true
        ? logsNotReadyLabel
        : noLogsLabel;
  const tableLabels = useCommonAdaptiveDataTableLabels({
    error: errorLabel,
    emptyState: emptyStateLabel,
  });
  const scrollToRowIndex = useMemo(
    () =>
      selectedTimestampMs === undefined
        ? undefined
        : findClosestLogIndexAtOrAfter(logs, selectedTimestampMs),
    [logs, selectedTimestampMs],
  );
  const publishedTimestampMsRef = useRef<number>(undefined);
  const handleVisibleRowRangeChange = useCallback(
    ({ startIndex }: AdaptiveDataTableVisibleRowRange) => {
      const topmostVisibleLog = logs[startIndex];
      if (!topmostVisibleLog) {
        return;
      }
      const timestampMs = topmostVisibleLog.messageTimestampMs.getTime();
      // An unscrolled table rests on its first row, which is where it opened rather than
      // anywhere a reader moved to. Appended pages and expanding a row also re-report the row
      // already on top, and neither is a move worth publishing.
      const lastPublishedTimestampMs =
        publishedTimestampMsRef.current ?? logs[0]?.messageTimestampMs.getTime();
      if (lastPublishedTimestampMs === timestampMs) {
        return;
      }
      publishedTimestampMsRef.current = timestampMs;
      onVisibleTimestampChange?.(timestampMs);
    },
    [logs, onVisibleTimestampChange],
  );

  return (
    <AdaptiveDataTable
      getRowId={getRowId}
      height={height}
      isError={isError}
      isLoading={isLoading}
      labels={tableLabels}
      navigation={navigation}
      onVisibleRowRangeChange={onVisibleTimestampChange ? handleVisibleRowRangeChange : undefined}
      rows={rows}
      scrollToRowIndex={scrollToRowIndex}
      tableStyleMode={tableStyleMode}
    />
  );
};

export default withNamespaceSwitchedTranslation(ClientSessionLogsDataTable, [
  TranslationNamespace.ServerManagement,
  TranslationNamespace.Table,
]);
