import type { FunctionComponent } from 'react';
import { useCallback, useMemo, useState } from 'react';
import type { StructuredStackFrame } from '@rbx/client-server-management-service/v1';
import { Badge, IconButton, Link, Snackbar, Tooltip, TooltipTrigger } from '@rbx/foundation-ui';
import { useTranslation } from '@rbx/intl';
import { EStudioTaskType, type StudioDialogParams } from '@rbx/studio';
import { Card, TableCell, TableRow, Typography } from '@rbx/ui';
import { useUnifiedLoggerProvider } from '@modules/miscellaneous/hooks/UnifiedLoggerProvider';
import type { GameServerLog } from '../../../types/GameServerLog';

export interface ServerLogRowProps {
  log: GameServerLog;
  showStructuredStackTraces: boolean;
  /** Omit to show stack frames as plain text instead of links that open the script in Studio. */
  openStudio?: (params: StudioDialogParams) => void;
}

const OPEN_IN_STUDIO_EVENT = 'clickServerLogStackFrame.openInStudio';
const COPY_STACK_TRACE_EVENT = 'clickServerLogStackTrace.copy';
function stackFrameFunctionName(frame: StructuredStackFrame): string {
  // oxlint-disable-next-line no-underscore-dangle -- generated OpenAPI field is named `_function`
  return frame._function ?? '';
}
function toEditPlaceRevisionParams(
  log: GameServerLog,
  frame: StructuredStackFrame,
): StudioDialogParams | null {
  if (!log.placeId || !log.universeId || !log.placeVersion) {
    return null;
  }

  if (!frame.scriptUniqueId || frame.isDynamic !== false) {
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
}

const TIMESTAMP_COLUMN_WIDTH = 150;
const COLLAPSED_MESSAGE_LINES = 2.5;
const MESSAGE_LINE_HEIGHT = 1.4;
const COLLAPSED_MESSAGE_MAX_HEIGHT = `calc(${COLLAPSED_MESSAGE_LINES} * ${MESSAGE_LINE_HEIGHT}em)`;
const COLLAPSED_MESSAGE_FADE = `linear-gradient(to bottom, black 0%, black 60%, transparent 100%)`;

const ServerLogRow: FunctionComponent<ServerLogRowProps> = ({
  log,
  showStructuredStackTraces,
  openStudio,
}) => {
  const { translateWithNamespace } = useTranslation();
  const { unifiedLogger } = useUnifiedLoggerProvider();

  const formatStackFrameLabel = (frame: StructuredStackFrame): string => {
    const functionName = stackFrameFunctionName(frame);
    const unknownLabel = translateWithNamespace(
      'CreatorDashboard.ServerManagement',
      'ServerDetailsPage.Logs.Unknown',
    );
    const filePath =
      frame.scriptPath && frame.scriptPath.length > 0 ? frame.scriptPath : unknownLabel;
    const lineNumber = frame.line != null && frame.line > 0 ? String(frame.line) : unknownLabel;
    if (functionName.length === 0) {
      return translateWithNamespace(
        'CreatorDashboard.ServerManagement',
        'ServerDetailsPage.Logs.LineNoFunction',
        { filePath, lineNumber },
      );
    }
    return translateWithNamespace(
      'CreatorDashboard.ServerManagement',
      'ServerDetailsPage.Logs.Line',
      { filePath, lineNumber, functionName },
    );
  };
  const [isExpanded, setIsExpanded] = useState(false);
  const [isOverflowing, setIsOverflowing] = useState(false);
  const [copyToastOpen, setCopyToastOpen] = useState(false);

  const structuredFrames =
    showStructuredStackTraces && log.structuredStackTrace && log.structuredStackTrace.length > 0
      ? log.structuredStackTrace
      : [];

  const stackTraceText =
    structuredFrames.length > 0
      ? structuredFrames.map(formatStackFrameLabel).join('\n')
      : (log.stackTrace ?? '');

  const handleCopyStackTrace = useCallback(() => {
    void navigator.clipboard.writeText(stackTraceText);
    unifiedLogger.logClickEvent({ eventName: COPY_STACK_TRACE_EVENT });
    setCopyToastOpen(true);
  }, [stackTraceText, unifiedLogger]);

  const handleCloseCopyToast = useCallback(() => setCopyToastOpen(false), []);

  const hasExtraData =
    structuredFrames.length > 0 ||
    !!log.stackTrace ||
    !!log.messageTemplate ||
    (!!log.context && log.context !== '{}');

  const handleOpenFrame = useCallback(
    (frame: StructuredStackFrame) => {
      const params = toEditPlaceRevisionParams(log, frame);
      if (!params || !openStudio) {
        return;
      }
      unifiedLogger.logClickEvent({ eventName: OPEN_IN_STUDIO_EVENT });
      openStudio(params);
    },
    [log, openStudio, unifiedLogger],
  );

  const measureMessageOverflow = useCallback((node: HTMLDivElement | null) => {
    if (node) {
      setIsOverflowing(node.scrollHeight > node.clientHeight);
    }
  }, []);

  const severityBadge = useMemo(() => {
    switch (log.severity) {
      case 'LogSeverity.Output':
        return (
          <Badge
            label={translateWithNamespace(
              'CreatorDashboard.ServerManagement',
              'ServerDetailsPage.Logs.Severity.Output',
            )}
            variant='Neutral'
          />
        );
      case 'LogSeverity.Info':
        return (
          <Badge
            label={translateWithNamespace(
              'CreatorDashboard.ServerManagement',
              'ServerDetailsPage.Logs.Severity.Info',
            )}
            variant='Neutral'
          />
        );
      case 'LogSeverity.Warning':
        return (
          <Badge
            label={translateWithNamespace(
              'CreatorDashboard.ServerManagement',
              'ServerDetailsPage.Logs.Severity.Warning',
            )}
            variant='Warning'
          />
        );
      case 'LogSeverity.Error':
        return (
          <Badge
            label={translateWithNamespace(
              'CreatorDashboard.ServerManagement',
              'ServerDetailsPage.Logs.Severity.Error',
            )}
            variant='Alert'
          />
        );
      case '':
        return null;
      default:
        return null;
    }
  }, [log.severity, translateWithNamespace]);

  const cellStyle = isExpanded && hasExtraData ? { borderBottom: 'none' } : undefined;
  const showMask = !isExpanded && isOverflowing;

  return (
    <>
      {!!log.rateLimitedCount && log.rateLimitedCount > 0 && (
        <TableRow selected>
          <TableCell colSpan={4} className='text-align-x-center padding-xlarge'>
            {log.rateLimitedCount === 1
              ? translateWithNamespace(
                  'CreatorDashboard.ServerManagement',
                  'ServerDetailsPage.Logs.RateLimitReachedSingular',
                  {
                    count: log.rateLimitedCount.toString(),
                  },
                )
              : translateWithNamespace(
                  'CreatorDashboard.ServerManagement',
                  'ServerDetailsPage.Logs.RateLimitReachedPlural',
                  {
                    count: log.rateLimitedCount.toString(),
                  },
                )}
          </TableCell>
        </TableRow>
      )}
      <TableRow>
        <TableCell
          style={{
            minWidth: TIMESTAMP_COLUMN_WIDTH,
            maxWidth: TIMESTAMP_COLUMN_WIDTH,
            ...cellStyle,
          }}>
          <div className='flex wrap gap-x-xsmall'>
            <span className='text-no-wrap'>
              {`${log.messageTimestampMs.toLocaleString(undefined, {
                year: 'numeric',
                month: 'short',
                day: 'numeric',
                timeZone: 'UTC',
              })},`}
            </span>
            <span className='text-no-wrap'>
              {log.messageTimestampMs.toLocaleString(undefined, {
                hour: 'numeric',
                minute: '2-digit',
                second: '2-digit',
                fractionalSecondDigits: 3,
                timeZone: 'UTC',
              })}
            </span>
          </div>
        </TableCell>
        <TableCell style={cellStyle}>{severityBadge}</TableCell>
        <TableCell className='width-full' style={cellStyle}>
          <div
            ref={measureMessageOverflow}
            className={`flex gap-small ${isExpanded ? 'items-center' : 'items-start'}`}
            style={{
              maxHeight: isExpanded ? undefined : COLLAPSED_MESSAGE_MAX_HEIGHT,
              maskImage: showMask ? COLLAPSED_MESSAGE_FADE : undefined,
              WebkitMaskImage: showMask ? COLLAPSED_MESSAGE_FADE : undefined,
            }}>
            <span
              className='min-width-0'
              style={{
                whiteSpace: 'pre-wrap',
                wordBreak: 'break-word',
              }}>
              {log.message}
            </span>
            {!!log.skippedCount && log.skippedCount > 0 && (
              <Tooltip
                title={
                  log.skippedCount === 1
                    ? translateWithNamespace(
                        'CreatorDashboard.ServerManagement',
                        'ServerDetailsPage.Logs.SkippedCountTooltipSingular',
                        {
                          count: log.skippedCount.toString(),
                        },
                      )
                    : translateWithNamespace(
                        'CreatorDashboard.ServerManagement',
                        'ServerDetailsPage.Logs.SkippedCountTooltipPlural',
                        {
                          count: log.skippedCount.toString(),
                        },
                      )
                }
                position='right-center'>
                <TooltipTrigger asChild>
                  <Badge
                    label={translateWithNamespace(
                      'CreatorDashboard.ServerManagement',
                      'ServerDetailsPage.Logs.SkippedCountBadge',
                      {
                        count: log.skippedCount.toString(),
                      },
                    )}
                    className='shrink-0'
                  />
                </TooltipTrigger>
              </Tooltip>
            )}
          </div>
        </TableCell>
        <TableCell style={{ verticalAlign: 'top', ...cellStyle }}>
          {(hasExtraData || isOverflowing) && (
            <IconButton
              icon={isExpanded ? 'icon-filled-chevron-large-up' : 'icon-filled-chevron-large-down'}
              size='Small'
              variant='Utility'
              ariaLabel={translateWithNamespace(
                'CreatorDashboard.ServerManagement',
                'SeverDetailsPage.Log.ExpandDetails',
              )}
              onClick={() => {
                setIsExpanded((prev) => !prev);
                setCopyToastOpen(false);
              }}
            />
          )}
        </TableCell>
      </TableRow>
      {isExpanded && hasExtraData && (
        <TableRow>
          <TableCell colSpan={4}>
            <div className='flex flex-col gap-small'>
              {!!log.messageTemplate && (
                <>
                  <Typography>
                    {translateWithNamespace(
                      'CreatorDashboard.ServerManagement',
                      'ServerDetailsPage.Logs.Header.MessageTemplate',
                    )}
                  </Typography>
                  <Card variant='outlined' className='padding-large'>
                    <span
                      className="[font-family:'Builder_Mono']"
                      style={{
                        whiteSpace: 'pre-wrap',
                        wordBreak: 'break-word',
                      }}>
                      {log.messageTemplate}
                    </span>
                  </Card>
                </>
              )}
              {!!log.context && log.context !== '{}' && (
                <>
                  <Typography>
                    {translateWithNamespace(
                      'CreatorDashboard.ServerManagement',
                      'ServerDetailsPage.Logs.Header.MessageContext',
                    )}
                  </Typography>
                  <Card variant='outlined' className='padding-large'>
                    <span
                      className="[font-family:'Builder_Mono']"
                      style={{
                        whiteSpace: 'pre-wrap',
                        wordBreak: 'break-word',
                      }}>
                      {log.context}
                    </span>
                  </Card>
                </>
              )}
              {(structuredFrames.length > 0 || !!log.stackTrace) && (
                <>
                  <Typography>
                    {translateWithNamespace(
                      'CreatorDashboard.ServerManagement',
                      'ServerDetailsPage.Logs.Header.StackTrace',
                    )}
                  </Typography>
                  <Card variant='outlined' className='relative padding-large'>
                    <div className='absolute right-[8px] top-[8px]'>
                      <Tooltip
                        title={translateWithNamespace(
                          'CreatorDashboard.ServerManagement',
                          'ServerDetailsPage.Logs.CopyStackTrace',
                        )}
                        position='left-center'>
                        <TooltipTrigger asChild>
                          <IconButton
                            icon='icon-regular-two-stacked-squares'
                            size='Small'
                            variant='Utility'
                            ariaLabel={translateWithNamespace(
                              'CreatorDashboard.ServerManagement',
                              'ServerDetailsPage.Logs.CopyStackTrace',
                            )}
                            onClick={handleCopyStackTrace}
                          />
                        </TooltipTrigger>
                      </Tooltip>
                    </div>
                    {structuredFrames.length > 0 ? (
                      <div className='flex flex-col gap-xsmall padding-right-xlarge'>
                        {structuredFrames.map((frame, index) => {
                          const label = formatStackFrameLabel(frame);
                          const canOpen =
                            !!openStudio && toEditPlaceRevisionParams(log, frame) !== null;
                          const frameKey = `${frame.scriptPath ?? ''}:${frame.scriptUniqueId ?? ''}:${frame.line ?? ''}:${index}`;
                          const frameText = (
                            <span
                              className="[font-family:'Builder_Mono']"
                              style={{
                                whiteSpace: 'pre-wrap',
                                wordBreak: 'break-word',
                              }}>
                              {label}
                            </span>
                          );
                          if (!canOpen) {
                            return <span key={frameKey}>{frameText}</span>;
                          }
                          return (
                            <Link
                              key={frameKey}
                              as='button'
                              color='Standard'
                              className='text-align-x-left'
                              aria-label={translateWithNamespace(
                                'CreatorDashboard.ServerManagement',
                                'ServerDetailsPage.Logs.OpenInStudio',
                              )}
                              onClick={() => handleOpenFrame(frame)}>
                              <span className='underline'>{frameText}</span>
                            </Link>
                          );
                        })}
                      </div>
                    ) : (
                      <div className='padding-right-xlarge'>
                        <span
                          className="[font-family:'Builder_Mono']"
                          style={{
                            whiteSpace: 'pre-wrap',
                            wordBreak: 'break-word',
                          }}>
                          {log.stackTrace}
                        </span>
                      </div>
                    )}
                  </Card>
                </>
              )}
            </div>
            {copyToastOpen && (
              <Snackbar
                title={translateWithNamespace(
                  'CreatorDashboard.ServerManagement',
                  'ServerDetailsPage.Logs.StackTraceCopied',
                )}
                icon='icon-regular-circle-check'
                onClose={handleCloseCopyToast}
                shouldAutoDismiss
              />
            )}
          </TableCell>
        </TableRow>
      )}
    </>
  );
};

export default ServerLogRow;
