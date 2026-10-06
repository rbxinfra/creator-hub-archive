import type { FC } from 'react';
import { useCallback } from 'react';
import { downloadBlob } from '@rbx/core';
import { IconButton, Tooltip, TooltipTrigger } from '@rbx/foundation-ui';
import { useTranslation } from '@rbx/intl';
import useTranslationWrapper from '@modules/analytics-translations/useTranslationWrapper';
import withNamespaceSwitchedTranslation from '@modules/analytics-translations/withNamespaceSwitchedTranslation';
import { translationKey } from '@modules/analytics-translations/wrapperFunctions';
import { TranslationNamespace } from '@modules/miscellaneous/localization';
import useClientSessionLogLabels from '../hooks/useClientSessionLogLabels';
import type { ClientSessionLog } from '../types/ClientSession';
import {
  buildClientSessionLogsCsv,
  getClientSessionLogsCsvFileName,
} from '../utils/clientSessionLogsCsv';

const CSV_CONTENT_TYPE = 'text/csv;charset=utf-8';

export type ClientSessionLogsDownloadButtonProps = {
  readonly logs: readonly ClientSessionLog[];
  readonly sessionId: string | undefined;
  readonly isDisabled?: boolean;
};

/**
 * Writes the logs the table currently holds out to a CSV file. The table pages a session in as the
 * reader scrolls, so this exports what has been loaded rather than issuing a fresh read of the
 * whole session.
 */
const ClientSessionLogsDownloadButton: FC<ClientSessionLogsDownloadButtonProps> = ({
  logs,
  sessionId,
  isDisabled = false,
}) => {
  const { tPendingTranslation } = useTranslationWrapper(useTranslation());
  const { columnLabels, severityLabels } = useClientSessionLogLabels();
  const hasNothingToDownload = isDisabled || sessionId === undefined || logs.length === 0;
  const handleDownload = useCallback(() => {
    if (sessionId === undefined || logs.length === 0) {
      return;
    }

    const csvData = buildClientSessionLogsCsv({ logs, columnLabels, severityLabels });
    // Encode before wrapping so the blob carries UTF-8 bytes for log messages outside ASCII.
    const csvBlob = new Blob([new TextEncoder().encode(csvData)], { type: CSV_CONTENT_TYPE });
    downloadBlob(csvBlob, getClientSessionLogsCsvFileName(sessionId));
  }, [columnLabels, logs, sessionId, severityLabels]);
  const downloadLabel = tPendingTranslation(
    'Download logs as CSV',
    'Accessible label for the button that downloads a client session\u2019s logs as a CSV file.',
    translationKey('Action.DownloadClientSessionLogs', TranslationNamespace.ServerManagement),
  );
  const downloadDescription = tPendingTranslation(
    'Download the logs loaded in the table as a CSV file.',
    'Tooltip explaining that the download covers the client session logs the table has loaded.',
    translationKey('Description.DownloadClientSessionLogs', TranslationNamespace.ServerManagement),
  );
  const nothingToDownloadDescription = tPendingTranslation(
    'No logs to download.',
    'Tooltip on the client session log download button while there are no logs to export.',
    translationKey(
      'Description.NoClientSessionLogsToDownload',
      TranslationNamespace.ServerManagement,
    ),
  );

  return (
    <Tooltip
      position='top-center'
      title={hasNothingToDownload ? nothingToDownloadDescription : downloadDescription}>
      {/* Span wrapper so the tooltip still shows while the button is disabled (disabled controls
          don't emit the pointer events the trigger listens for otherwise). `Tooltip` renders no
          element of its own, so this span is what the surrounding filter row lays out. */}
      <TooltipTrigger asChild>
        <span className='self-end'>
          <IconButton
            ariaLabel={downloadLabel}
            icon='icon-regular-arrow-down-to-line'
            isDisabled={hasNothingToDownload}
            onClick={handleDownload}
            size='Medium'
            variant='Utility'
          />
        </span>
      </TooltipTrigger>
    </Tooltip>
  );
};

export default withNamespaceSwitchedTranslation(ClientSessionLogsDownloadButton, [
  TranslationNamespace.ServerManagement,
]);
