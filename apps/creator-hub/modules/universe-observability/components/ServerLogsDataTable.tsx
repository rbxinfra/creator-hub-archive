/* oxlint-disable typescript/no-deprecated -- Client Sessions explicitly opts into evaluating the experimental AdaptiveDataTable. */

import type { FC, ReactNode } from 'react';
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
import { Badge, IconButton, Link, Tooltip, TooltipTrigger } from '@rbx/foundation-ui';
import { Locale, useLocalization, useTranslation } from '@rbx/intl';
import { EStudioTaskType, type StudioDialogParams } from '@rbx/studio';
import useTranslationWrapper from '@modules/analytics-translations/useTranslationWrapper';
import withNamespaceSwitchedTranslation from '@modules/analytics-translations/withNamespaceSwitchedTranslation';
import { translationKey } from '@modules/analytics-translations/wrapperFunctions';
import useCommonAdaptiveDataTableLabels from '@modules/charts-generic/constants/useCommonAdaptiveDataTableLabels';
import { TranslationNamespace } from '@modules/miscellaneous/localization';
import useClientSessionLogLabels from '../hooks/useClientSessionLogLabels';
import { LogSeverity } from '../types/LogSeverity';
import type { ServerLog, ServerLogStackFrame } from '../types/ServerSession';
import { findClosestLogIndexAtOrAfter } from './ClientSessionLogsDataTable';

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

// A script that attached nothing to its log still sends an empty object.
const EMPTY_CONTEXT = '{}';

type ServerLogRow = {
  readonly time: AdaptiveDataTableValueCell<string>;
  readonly severity: AdaptiveDataTableValueCell<string>;
  readonly message: AdaptiveDataTableValueCell<string>;
  readonly expansion: AdaptiveDataTableExpansionCell;
};

type ServerLogDetailRow = {
  readonly detail: AdaptiveDataTableValueCell<string>;
};

export type ServerLogsDataTableProps = {
  readonly height?: number | string;
  readonly isError: boolean;
  readonly isLoading: boolean;
  readonly logs: readonly ServerLog[];
  readonly navigation: AdaptiveDataTableNavigation;
  /** Show the filtered-result empty state instead of the server-level empty state. */
  readonly showFilteredEmptyState?: boolean;
  /** Lists stack traces frame by frame, so frames saved to the place can open in Studio. */
  readonly showStructuredStackTraces?: boolean;
  /** Opens a stack frame's script in Studio. Frames are plain text without it. */
  readonly onOpenInStudio?: (params: StudioDialogParams) => void;
  /** Reports the time of the topmost visible log as the reader scrolls. */
  readonly onVisibleTimestampChange?: (timestampMs: number) => void;
  readonly selectedTimestampMs?: number;
  readonly tableStyleMode?: TableStyleMode;
};

const getRowId = (row: ServerLogRow): string => row.time.value;

/** The Studio task that opens a frame's script at its line, for a frame saved to the place. */
const getStackFrameStudioParams = (
  log: ServerLog,
  frame: ServerLogStackFrame,
): StudioDialogParams | null => {
  if (
    log.universeId === undefined ||
    !log.placeId ||
    !log.placeVersion ||
    !frame.scriptUniqueId ||
    frame.isDynamic !== false
  ) {
    return null;
  }
  const params: StudioDialogParams = {
    task: EStudioTaskType.EditPlaceRevision,
    universeId: String(log.universeId),
    placeId: log.placeId,
    placeVersion: log.placeVersion,
    scriptUniqueId: frame.scriptUniqueId,
  };
  if (frame.line != null && frame.line > 0) {
    params.startLine = frame.line;
    params.endLine = frame.line;
  }
  return params;
};

const ServerLogDetail: FC<{ readonly label: string; readonly children: ReactNode }> = ({
  label,
  children,
}) => (
  <div className='flex flex-col gap-xsmall margin-bottom-[var(--size-400)] width-full'>
    <span className='text-label-medium content-default'>{label}</span>
    <div className='width-full radius-medium stroke-standard stroke-default padding-large'>
      {children}
    </div>
  </div>
);

const ServerLogDetailText: FC<{ readonly children: ReactNode }> = ({ children }) => (
  <pre className='margin-none [white-space:pre-wrap] [overflow-wrap:anywhere] [font-family:monospace]'>
    {children}
  </pre>
);

/**
 * Logs from the game server a client session ran on, laid out like the session's client logs so the
 * two read the same way side by side, with the detail the server logs page gives each log.
 */
const ServerLogsDataTable: FC<ServerLogsDataTableProps> = ({
  height,
  isError,
  isLoading,
  logs,
  navigation,
  showFilteredEmptyState,
  showStructuredStackTraces,
  onOpenInStudio,
  onVisibleTimestampChange,
  selectedTimestampMs,
  tableStyleMode,
}) => {
  const { locale } = useLocalization();
  const { tPendingTranslation, translate } = useTranslationWrapper(useTranslation());
  const timeFormatter = useMemo(
    () => new Intl.DateTimeFormat(locale ?? Locale.English, DATE_TIME_FORMAT_OPTIONS),
    [locale],
  );
  const utcTimeFormatter = useMemo(
    () => new Intl.DateTimeFormat(locale ?? Locale.English, UTC_DATE_TIME_FORMAT_OPTIONS),
    [locale],
  );
  const { columnLabels, severityLabels } = useClientSessionLogLabels();
  const labels = useMemo(
    () => ({
      expand: (time: string) =>
        tPendingTranslation(
          'Expand details for log at {time}',
          'Accessible label for expanding the details of a server log; {time} is the log time.',
          translationKey('Action.ExpandServerLogDetails', TranslationNamespace.ServerManagement),
          { time },
        ),
      collapse: (time: string) =>
        tPendingTranslation(
          'Collapse details for log at {time}',
          'Accessible label for collapsing the details of a server log; {time} is the log time.',
          translationKey('Action.CollapseServerLogDetails', TranslationNamespace.ServerManagement),
          { time },
        ),
      details: tPendingTranslation(
        'Details',
        'Heading above the message template, context, and stack trace of an expanded server log.',
        translationKey('Label.ServerLogDetails', TranslationNamespace.ServerManagement),
      ),
      messageTemplate: translate(
        translationKey(
          'ServerDetailsPage.Logs.Header.MessageTemplate',
          TranslationNamespace.ServerManagement,
        ),
      ),
      context: translate(
        translationKey(
          'ServerDetailsPage.Logs.Header.MessageContext',
          TranslationNamespace.ServerManagement,
        ),
      ),
      stackTrace: translate(
        translationKey(
          'ServerDetailsPage.Logs.Header.StackTrace',
          TranslationNamespace.ServerManagement,
        ),
      ),
      openInStudio: translate(
        translationKey(
          'ServerDetailsPage.Logs.OpenInStudio',
          TranslationNamespace.ServerManagement,
        ),
      ),
      skippedBadge: (count: number) =>
        translate(
          translationKey(
            'ServerDetailsPage.Logs.SkippedCountBadge',
            TranslationNamespace.ServerManagement,
          ),
          { count: String(count) },
        ),
      skippedTooltip: (count: number) =>
        count === 1
          ? translate(
              translationKey(
                'ServerDetailsPage.Logs.SkippedCountTooltipSingular',
                TranslationNamespace.ServerManagement,
              ),
              { count: String(count) },
            )
          : translate(
              translationKey(
                'ServerDetailsPage.Logs.SkippedCountTooltipPlural',
                TranslationNamespace.ServerManagement,
              ),
              { count: String(count) },
            ),
      rateLimited: (count: number) =>
        count === 1
          ? translate(
              translationKey(
                'ServerDetailsPage.Logs.RateLimitReachedSingular',
                TranslationNamespace.ServerManagement,
              ),
              { count: String(count) },
            )
          : translate(
              translationKey(
                'ServerDetailsPage.Logs.RateLimitReachedPlural',
                TranslationNamespace.ServerManagement,
              ),
              { count: String(count) },
            ),
    }),
    [tPendingTranslation, translate],
  );
  const formatStackFrameLabel = useCallback(
    (frame: ServerLogStackFrame): string => {
      const functionName = frame.functionName ?? '';
      const unknownLabel = translate(
        translationKey('ServerDetailsPage.Logs.Unknown', TranslationNamespace.ServerManagement),
      );
      const filePath =
        frame.scriptPath && frame.scriptPath.length > 0 ? frame.scriptPath : unknownLabel;
      const lineNumber = frame.line != null && frame.line > 0 ? String(frame.line) : unknownLabel;
      if (functionName.length === 0) {
        return translate(
          translationKey(
            'ServerDetailsPage.Logs.LineNoFunction',
            TranslationNamespace.ServerManagement,
          ),
          { filePath, lineNumber },
        );
      }
      return translate(
        translationKey('ServerDetailsPage.Logs.Line', TranslationNamespace.ServerManagement),
        { filePath, lineNumber, functionName },
      );
    },
    [translate],
  );
  const rows = useMemo<AdaptiveDataTableExpandableRow<ServerLogRow, ServerLogDetailRow>[]>(() => {
    const rowIdOccurrences = new Map<string, number>();
    const toDetailRow = (label: string, value: string, content: ReactNode): ServerLogDetailRow => ({
      detail: {
        type: 'value',
        header: labels.details,
        headerDivider: false,
        sortable: false,
        value,
        renderContainer: () => <ServerLogDetail label={label}>{content}</ServerLogDetail>,
      },
    });
    return logs.map((log) => {
      const severityLabel = severityLabels[log.severity];
      const formattedTime = timeFormatter.format(log.messageTimestampMs);
      const formattedTimeUtc = utcTimeFormatter.format(log.messageTimestampMs);
      const rowIdOccurrence = rowIdOccurrences.get(log.id) ?? 0;
      rowIdOccurrences.set(log.id, rowIdOccurrence + 1);

      const detailRows: ServerLogDetailRow[] = [];
      if (log.messageTemplate) {
        detailRows.push(
          toDetailRow(
            labels.messageTemplate,
            log.messageTemplate,
            <ServerLogDetailText>{log.messageTemplate}</ServerLogDetailText>,
          ),
        );
      }
      if (log.context && log.context !== EMPTY_CONTEXT) {
        detailRows.push(
          toDetailRow(
            labels.context,
            log.context,
            <ServerLogDetailText>{log.context}</ServerLogDetailText>,
          ),
        );
      }
      const frames =
        showStructuredStackTraces === true && log.structuredStackTrace.length > 0
          ? log.structuredStackTrace.map((frame) => {
              const studioParams = onOpenInStudio ? getStackFrameStudioParams(log, frame) : null;
              const label = formatStackFrameLabel(frame);
              return { label, studioParams };
            })
          : [];
      if (frames.length > 0) {
        detailRows.push(
          toDetailRow(
            labels.stackTrace,
            frames.map(({ label }) => label).join('\n'),
            <div className='flex flex-col gap-xsmall'>
              {frames.map(({ label, studioParams }, frameIndex) => {
                const frameText = (
                  <span className='[white-space:pre-wrap] [overflow-wrap:anywhere] [font-family:monospace]'>
                    {label}
                  </span>
                );
                // Frames repeat when a function recurses, so the position tells them apart.
                const frameKey = `${label}:${frameIndex}`;
                return studioParams && onOpenInStudio ? (
                  <Link
                    key={frameKey}
                    as='button'
                    color='Standard'
                    underline='always'
                    className='text-align-x-left'
                    title={labels.openInStudio}
                    onClick={() => onOpenInStudio(studioParams)}>
                    {frameText}
                  </Link>
                ) : (
                  <span key={frameKey}>{frameText}</span>
                );
              })}
            </div>,
          ),
        );
      } else if (log.stackTrace) {
        detailRows.push(
          toDetailRow(
            labels.stackTrace,
            log.stackTrace,
            <ServerLogDetailText>{log.stackTrace}</ServerLogDetailText>,
          ),
        );
      }

      const hasMessageBadges = log.skippedCount > 0 || log.rateLimitedCount > 0;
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
          renderContainer: hasMessageBadges
            ? ({ children }) => (
                <span className='flex wrap items-center gap-xsmall min-width-0'>
                  <span className='min-width-0'>{children}</span>
                  {log.skippedCount > 0 && (
                    <Tooltip position='top-center' title={labels.skippedTooltip(log.skippedCount)}>
                      <TooltipTrigger asChild>
                        <Badge
                          label={labels.skippedBadge(log.skippedCount)}
                          size='Small'
                          variant='Neutral'
                        />
                      </TooltipTrigger>
                    </Tooltip>
                  )}
                  {log.rateLimitedCount > 0 && (
                    <Badge
                      label={labels.rateLimited(log.rateLimitedCount)}
                      size='Small'
                      variant='Warning'
                    />
                  )}
                </span>
              )
            : undefined,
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
                  isExpanded ? labels.collapse(formattedTime) : labels.expand(formattedTime)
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
        [AdaptiveDataTableExpandedRows]: detailRows,
      };
    });
  }, [
    columnLabels,
    formatStackFrameLabel,
    labels,
    logs,
    onOpenInStudio,
    severityLabels,
    showStructuredStackTraces,
    timeFormatter,
    utcTimeFormatter,
  ]);
  const errorLabel = tPendingTranslation(
    'Server logs could not be loaded.',
    'Error shown when the logs of the game server a client session ran on fail to load.',
    translationKey('Message.ServerLogsLoadError', TranslationNamespace.ServerManagement),
  );
  const noLogsLabel = tPendingTranslation(
    'No server logs found.',
    'Empty state shown when the game server a client session ran on has no logs.',
    translationKey('Message.NoServerLogs', TranslationNamespace.ServerManagement),
  );
  const noMatchingLogsLabel = tPendingTranslation(
    'No logs match your filters.',
    'Empty state shown when a game server has logs but none match the filters in use.',
    translationKey('Message.NoMatchingServerLogs', TranslationNamespace.ServerManagement),
  );
  const tableLabels = useCommonAdaptiveDataTableLabels({
    error: errorLabel,
    emptyState: showFilteredEmptyState === true ? noMatchingLogsLabel : noLogsLabel,
  });
  const scrollToRowIndex = useMemo(
    () =>
      selectedTimestampMs === undefined
        ? undefined
        : findClosestLogIndexAtOrAfter(logs, selectedTimestampMs),
    [logs, selectedTimestampMs],
  );
  const reportedTimestampMsRef = useRef<number>(undefined);
  const handleVisibleRowRangeChange = useCallback(
    ({ startIndex }: AdaptiveDataTableVisibleRowRange) => {
      const topmostVisibleLog = logs[startIndex];
      if (!topmostVisibleLog) {
        return;
      }
      const timestampMs = topmostVisibleLog.messageTimestampMs.getTime();
      // An unscrolled table rests on its first row, which is where it opened rather than
      // anywhere a reader moved to. Pages added below or above and expanding a row also re-report
      // the row already on top, at a new index when the rows arrived above it, and none of those is
      // a move worth publishing.
      const lastReportedTimestampMs =
        reportedTimestampMsRef.current ?? logs[0]?.messageTimestampMs.getTime();
      reportedTimestampMsRef.current = timestampMs;
      if (lastReportedTimestampMs === timestampMs) {
        return;
      }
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

export default withNamespaceSwitchedTranslation(ServerLogsDataTable, [
  TranslationNamespace.ServerManagement,
  TranslationNamespace.Table,
]);
