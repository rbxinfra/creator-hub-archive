import type { FC } from 'react';
import { useCallback } from 'react';
import { useTranslation } from '@rbx/intl';
import useTranslationWrapper from '@modules/analytics-translations/useTranslationWrapper';
import withNamespaceSwitchedTranslation from '@modules/analytics-translations/withNamespaceSwitchedTranslation';
import { translationKey } from '@modules/analytics-translations/wrapperFunctions';
import { TranslationNamespace } from '@modules/miscellaneous/localization';
import useClientSessionLogLabels from '../hooks/useClientSessionLogLabels';
import type { ClientSessionLog } from '../types/ClientSession';
import type { ServerLog } from '../types/ServerSession';
import {
  buildClientSessionLogsCsv,
  buildServerSessionLogsCsv,
  getClientSessionLogsCsvFileName,
  getServerSessionLogsCsvFileName,
} from '../utils/sessionLogsCsv';
import SessionCsvDownloadButton from './SessionCsvDownloadButton';

type Props = {
  readonly isDisabled?: boolean;
} & (
  | { readonly logs: readonly ClientSessionLog[]; readonly sessionId: string | undefined }
  | {
      readonly logs: readonly ServerLog[];
      readonly jobId: string | undefined;
      readonly showStructuredStackTraces: boolean;
    }
);

/**
 * Writes the logs the table currently holds out to a CSV file. The table pages a session in as the
 * reader scrolls, so this exports what has been loaded rather than issuing a fresh read of the
 * whole session.
 */
const SessionLogsDownloadButton: FC<Props> = (props) => {
  const { ready, tPendingTranslation, translate } = useTranslationWrapper(useTranslation());
  const labels = useClientSessionLogLabels();
  const fileName =
    'jobId' in props
      ? props.jobId && getServerSessionLogsCsvFileName(props.jobId)
      : props.sessionId && getClientSessionLogsCsvFileName(props.sessionId);
  const hasNothingToDownload = props.isDisabled || !fileName || props.logs.length === 0;
  const getCsv = useCallback(
    () =>
      'jobId' in props
        ? buildServerSessionLogsCsv({
            ...labels,
            logs: props.logs,
            showStructuredStackTraces: props.showStructuredStackTraces,
            translate,
          })
        : buildClientSessionLogsCsv({ ...labels, logs: props.logs }),
    [labels, props, translate],
  );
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

  if (!ready || !downloadLabel) {
    return null;
  }
  return (
    <SessionCsvDownloadButton
      label={downloadLabel}
      tooltip={hasNothingToDownload ? nothingToDownloadDescription : downloadDescription}
      fileName={hasNothingToDownload ? undefined : fileName}
      getCsv={getCsv}
    />
  );
};

export default withNamespaceSwitchedTranslation(SessionLogsDownloadButton, [
  TranslationNamespace.ServerManagement,
]);
