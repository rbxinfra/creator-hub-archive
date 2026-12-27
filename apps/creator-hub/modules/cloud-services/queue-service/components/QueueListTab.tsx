import type { FunctionComponent } from 'react';
import { useCallback, useMemo, useState } from 'react';
import type { LinkProps } from 'next/link';
import NextLink from 'next/link';
import {
  Badge,
  Button,
  ProgressCircle,
  SearchInput,
  Table,
  TableBody,
  TableCell,
  TableHeader,
  TableHeaderCell,
  TableRow,
} from '@rbx/foundation-ui';
import { useLocalization, useTranslation } from '@rbx/intl';
import { useMediaQuery } from '@rbx/ui';
import useTranslationWrapper from '@modules/analytics-translations/useTranslationWrapper';
import { translationKey } from '@modules/analytics-translations/wrapperFunctions';
import type { QueueDetails } from '@modules/clients/creatorQueue';
import { TranslationNamespace } from '@modules/miscellaneous/localization';
import { useDeleteQueue, useQueueList } from '../hooks/queueConfigQueries';
import { queueDetailsToFormValues } from '../utils/queueConfigForm';
import DeleteQueueDialog from './DeleteQueueDialog';
import QueueActionsMenu from './QueueActionsMenu';
import QueueApiErrorBanner from './QueueApiErrorBanner';
import QueueListEmptyState from './QueueListEmptyState';
import type { QueueSuccessMessage } from './QueueSuccessAlert';
import QueueSuccessAlert from './QueueSuccessAlert';

type QueueHref = LinkProps['href'];

type QueueListTabProps = {
  universeId: number;
  createQueueHref: QueueHref;
  getInsightsHref: (queueName: string) => QueueHref;
  getManageQueueHref: (queueName: string) => QueueHref;
  successMessage: QueueSuccessMessage | undefined;
  onSuccessMessageChange: (message: QueueSuccessMessage | undefined) => void;
};

type SortDirection = 'ascending' | 'descending';

const EMPTY_VALUE = '—';

const COMPACT_CARD_FIELDS = [
  'model',
  'groups',
  'retention',
  'visibilityTimeout',
  'maxRedeliveries',
] as const;

const QueueListTab: FunctionComponent<QueueListTabProps> = ({
  universeId,
  createQueueHref,
  getInsightsHref,
  getManageQueueHref,
  successMessage,
  onSuccessMessageChange,
}) => {
  const { locale } = useLocalization();
  const { translate, tPendingTranslation } = useTranslationWrapper(useTranslation());
  const isCompact = useMediaQuery((theme) => theme.breakpoints.down('Medium'));
  const [search, setSearch] = useState('');
  const [sortDirection, setSortDirection] = useState<SortDirection>('ascending');
  const [queueToDelete, setQueueToDelete] = useState<string>();

  const queueListQuery = useQueueList(universeId);
  const deleteQueueMutation = useDeleteQueue(universeId, queueToDelete ?? '');
  const { mutate: deleteQueue, reset: resetDeleteQueue } = deleteQueueMutation;

  const numberFormat = useMemo(() => new Intl.NumberFormat(locale ?? undefined), [locale]);
  const secondsFormat = useMemo(
    () =>
      new Intl.NumberFormat(locale ?? undefined, {
        style: 'unit',
        unit: 'second',
        unitDisplay: 'long',
      }),
    [locale],
  );

  const visibleQueues = useMemo(() => {
    const normalizedSearch = search.trim().toLowerCase();
    const queues = (queueListQuery.data ?? []).filter((queue) =>
      queue.name.toLowerCase().includes(normalizedSearch),
    );
    const direction = sortDirection === 'ascending' ? 1 : -1;
    return queues.toSorted((a, b) => direction * a.name.localeCompare(b.name, locale ?? undefined));
  }, [locale, queueListQuery.data, search, sortDirection]);

  const handleDelete = useCallback(() => {
    if (queueToDelete == null) {
      return;
    }
    deleteQueue(undefined, {
      onSuccess: () => {
        onSuccessMessageChange({ type: 'deleted', queueName: queueToDelete });
        setQueueToDelete(undefined);
      },
    });
  }, [deleteQueue, onSuccessMessageChange, queueToDelete]);

  const openDeleteDialog = useCallback(
    (queueName: string) => {
      resetDeleteQueue();
      onSuccessMessageChange(undefined);
      setQueueToDelete(queueName);
    },
    [onSuccessMessageChange, resetDeleteQueue],
  );

  const createQueueLabel = tPendingTranslation(
    'Create queue',
    'Create queue',
    translationKey('Action.QueueServiceCreateQueue', TranslationNamespace.CloudServices),
  );
  const createQueueButton = (
    <Button asChild variant='Emphasis' size='Medium'>
      <NextLink
        href={createQueueHref}
        className='[text-decoration:none]'
        onClick={() => onSuccessMessageChange(undefined)}>
        {createQueueLabel}
      </NextLink>
    </Button>
  );

  const columnLabels = {
    model: tPendingTranslation(
      'Model',
      'Model',
      translationKey('Label.QueueServiceModelColumn', TranslationNamespace.CloudServices),
    ),
    name: tPendingTranslation(
      'Name',
      'Name',
      translationKey('Label.QueueServiceNameColumn', TranslationNamespace.CloudServices),
    ),
    groups: tPendingTranslation(
      'Groups',
      'Groups',
      translationKey('Label.QueueServiceGroupsColumn', TranslationNamespace.CloudServices),
    ),
    retention: tPendingTranslation(
      'Retention',
      'Retention',
      translationKey('Label.QueueServiceRetentionColumn', TranslationNamespace.CloudServices),
    ),
    visibilityTimeout: tPendingTranslation(
      'Visibility timeout',
      'Visibility timeout',
      translationKey(
        'Label.QueueServiceVisibilityTimeoutTitle',
        TranslationNamespace.CloudServices,
      ),
    ),
    maxRedeliveries: tPendingTranslation(
      'Max redeliveries',
      'Max redeliveries',
      translationKey('Label.QueueServiceMaxRedeliveries', TranslationNamespace.CloudServices),
    ),
    actions: tPendingTranslation(
      'Actions',
      'Actions',
      translationKey('Label.QueueServiceActionsColumn', TranslationNamespace.CloudServices),
    ),
  };

  const standardLabel = tPendingTranslation(
    'Standard',
    'Standard',
    translationKey('Label.QueueServiceStandardQueue', TranslationNamespace.CloudServices),
  );

  const noRedeliveryLimitLabel = tPendingTranslation(
    'No limit',
    'No limit',
    translationKey('Label.QueueServiceNoRedeliveryLimit', TranslationNamespace.CloudServices),
  );

  const clearSuccessMessage = () => onSuccessMessageChange(undefined);

  const formatSeconds = (seconds: number | null) => (
    <span>{seconds == null ? EMPTY_VALUE : secondsFormat.format(seconds)}</span>
  );

  const getQueueCells = (queue: QueueDetails) => {
    const values = queueDetailsToFormValues(queue);
    return {
      model: <Badge label={standardLabel} variant='Neutral' size='Small' shape='Box' />,
      groups: <span>{numberFormat.format(values.consumerGroups.length)}</span>,
      retention: formatSeconds(values.retentionSeconds),
      visibilityTimeout: formatSeconds(values.visibilityTimeoutSeconds),
      maxRedeliveries: (
        <span>
          {values.maxRedeliveries == null
            ? noRedeliveryLimitLabel
            : numberFormat.format(values.maxRedeliveries)}
        </span>
      ),
      actions: (
        <QueueActionsMenu
          queueName={queue.name}
          manageHref={getManageQueueHref(queue.name)}
          insightsHref={getInsightsHref(queue.name)}
          onNavigate={clearSuccessMessage}
          onDelete={() => openDeleteDialog(queue.name)}
        />
      ),
    };
  };

  const successBanner = successMessage && (
    <QueueSuccessAlert message={successMessage} onDismiss={clearSuccessMessage} />
  );

  if (queueListQuery.isPending) {
    return (
      <ProgressCircle
        variant='Indeterminate'
        size='Large'
        ariaLabel={tPendingTranslation(
          'Loading queues',
          'Loading queues',
          translationKey('Label.QueueServiceLoadingQueues', TranslationNamespace.CloudServices),
        )}
      />
    );
  }

  if (queueListQuery.isError) {
    return (
      <QueueApiErrorBanner error={queueListQuery.error} onRetry={() => queueListQuery.refetch()} />
    );
  }

  const deleteDialog = (
    <DeleteQueueDialog
      queueName={queueToDelete ?? ''}
      isOpen={queueToDelete != null}
      isDeleting={deleteQueueMutation.isPending}
      error={deleteQueueMutation.isError ? deleteQueueMutation.error : undefined}
      onConfirm={handleDelete}
      onClose={() => setQueueToDelete(undefined)}
    />
  );

  if (queueListQuery.data.length === 0) {
    return (
      <div className='flex flex-col gap-large'>
        {successBanner}
        <QueueListEmptyState action={createQueueButton} />
      </div>
    );
  }

  const hasMatches = visibleQueues.length > 0;

  return (
    <div className='flex flex-col gap-large'>
      {successBanner}
      <div className='flex flex-col gap-medium medium:flex-row medium:items-center medium:justify-between'>
        <SearchInput
          value={search}
          onChange={(event) => setSearch(event.target.value)}
          placeholder={tPendingTranslation(
            'Search queues',
            'Search queues',
            translationKey('Label.QueueServiceSearchQueues', TranslationNamespace.CloudServices),
          )}
          aria-label={translate(translationKey('Label.Search', TranslationNamespace.Controls))}
          size='Medium'
          className='medium:max-width-[440px] grow-1'
        />
        {createQueueButton}
      </div>
      {!hasMatches && (
        <p className='text-body-medium content-default padding-y-large'>
          {tPendingTranslation(
            'No queues match your search.',
            'No queues match your search.',
            translationKey(
              'Message.QueueServiceNoSearchResults',
              TranslationNamespace.CloudServices,
            ),
          )}
        </p>
      )}
      {hasMatches && isCompact && (
        <ul className='flex flex-col gap-medium'>
          {visibleQueues.map((queue) => {
            const cells = getQueueCells(queue);
            return (
              <li key={queue.name} className='flex flex-col radius-medium bg-surface-100'>
                <div className='flex items-center justify-between padding-x-medium padding-y-small bg-surface-200 radius-medium'>
                  <span className='text-title-medium content-emphasis text-truncate-split min-width-0'>
                    {queue.name}
                  </span>
                  <span className='flex shrink-0'>{cells.actions}</span>
                </div>
                <dl className='flex flex-col gap-small padding-medium'>
                  {COMPACT_CARD_FIELDS.map((key) => (
                    <div key={key} className='flex items-center justify-between gap-medium'>
                      <dt className='text-body-medium content-default'>{columnLabels[key]}</dt>
                      <dd className='text-body-medium content-emphasis'>{cells[key]}</dd>
                    </div>
                  ))}
                </dl>
              </li>
            );
          })}
        </ul>
      )}
      {hasMatches && !isCompact && (
        <Table size='Medium' variant='Divided'>
          <TableHeader>
            <TableRow>
              <TableHeaderCell>{columnLabels.model}</TableHeaderCell>
              <TableHeaderCell
                sortDirection={sortDirection}
                onSort={() =>
                  setSortDirection((current) =>
                    current === 'ascending' ? 'descending' : 'ascending',
                  )
                }>
                {columnLabels.name}
              </TableHeaderCell>
              <TableHeaderCell align='end'>{columnLabels.groups}</TableHeaderCell>
              <TableHeaderCell align='end'>{columnLabels.retention}</TableHeaderCell>
              <TableHeaderCell align='end'>{columnLabels.visibilityTimeout}</TableHeaderCell>
              <TableHeaderCell align='end'>{columnLabels.maxRedeliveries}</TableHeaderCell>
              <TableHeaderCell align='end'>{columnLabels.actions}</TableHeaderCell>
            </TableRow>
          </TableHeader>
          <TableBody>
            {visibleQueues.map((queue) => {
              const cells = getQueueCells(queue);
              return (
                <TableRow key={queue.name}>
                  <TableCell>{cells.model}</TableCell>
                  <TableCell>
                    <span className='content-emphasis [overflow-wrap:anywhere]'>{queue.name}</span>
                  </TableCell>
                  <TableCell align='end'>{cells.groups}</TableCell>
                  <TableCell align='end'>{cells.retention}</TableCell>
                  <TableCell align='end'>{cells.visibilityTimeout}</TableCell>
                  <TableCell align='end'>{cells.maxRedeliveries}</TableCell>
                  <TableCell align='end'>{cells.actions}</TableCell>
                </TableRow>
              );
            })}
          </TableBody>
        </Table>
      )}
      {deleteDialog}
    </div>
  );
};

export default QueueListTab;
