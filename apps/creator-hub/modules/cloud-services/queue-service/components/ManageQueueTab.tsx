import type { FunctionComponent } from 'react';
import { useCallback, useMemo, useState } from 'react';
import type { LinkProps } from 'next/link';
import { StatusCodes } from '@rbx/core';
import { Alert, ProgressCircle } from '@rbx/foundation-ui';
import { useTranslation } from '@rbx/intl';
import useTranslationWrapper from '@modules/analytics-translations/useTranslationWrapper';
import { translationKey } from '@modules/analytics-translations/wrapperFunctions';
import { TranslationNamespace } from '@modules/miscellaneous/localization';
import {
  useCreateQueue,
  useDeleteQueue,
  useQueueConfig,
  useSaveQueue,
} from '../hooks/queueConfigQueries';
import getQueueApiErrorStatus from '../utils/getQueueApiErrorStatus';
import type { QueueConfigFormValues } from '../utils/queueConfigForm';
import {
  getDefaultQueueConfigFormValues,
  queueDetailsToFormValues,
} from '../utils/queueConfigForm';
import DeleteQueueDialog from './DeleteQueueDialog';
import QueueApiErrorBanner from './QueueApiErrorBanner';
import QueueConfigForm from './QueueConfigForm';
import QueueSuccessAlert from './QueueSuccessAlert';

type ManageQueueTabProps = {
  universeId: number;
  /** The queue to edit. When absent, the tab shows the create form. */
  queueName: string | undefined;
  queueListHref: LinkProps['href'];
  onQueueCreated: (queueName: string) => void;
  onQueueDeleted: (queueName: string) => void;
};

const ManageQueueTab: FunctionComponent<ManageQueueTabProps> = ({
  universeId,
  queueName,
  queueListHref,
  onQueueCreated,
  onQueueDeleted,
}) => {
  const { translate, tPendingTranslation } = useTranslationWrapper(useTranslation());
  const [savedQueueName, setSavedQueueName] = useState<string>();
  const [isDeleteDialogOpen, setIsDeleteDialogOpen] = useState(false);
  // Keeps the deleted queue from being refetched while the URL switches back to the queues list.
  const [deletedQueueName, setDeletedQueueName] = useState<string>();

  const createQueueMutation = useCreateQueue(universeId);
  const saveQueueMutation = useSaveQueue(universeId, queueName ?? '');
  const deleteQueueMutation = useDeleteQueue(universeId, queueName ?? '');
  const { mutate: createQueue } = createQueueMutation;
  const { mutate: saveQueue } = saveQueueMutation;
  const { mutate: deleteQueue } = deleteQueueMutation;
  const queueQuery = useQueueConfig(universeId, queueName, {
    enabled: queueName !== deletedQueueName,
  });

  const createInitialValues = useMemo(() => getDefaultQueueConfigFormValues(), []);
  const editInitialValues = useMemo(
    () => (queueQuery.data ? queueDetailsToFormValues(queueQuery.data) : undefined),
    [queueQuery.data],
  );

  const handleCreate = useCallback(
    (values: QueueConfigFormValues) => {
      createQueue(values, {
        onSuccess: (queue) => onQueueCreated(queue.name),
      });
    },
    [createQueue, onQueueCreated],
  );

  const handleSave = useCallback(
    (values: QueueConfigFormValues) => {
      if (!editInitialValues || queueName == null) {
        return;
      }
      setSavedQueueName(undefined);
      saveQueue(
        { initial: editInitialValues, values },
        { onSuccess: () => setSavedQueueName(queueName) },
      );
    },
    [editInitialValues, queueName, saveQueue],
  );

  const handleReapplyRetention = useCallback(() => {
    if (!editInitialValues || queueName == null) {
      return;
    }
    saveQueue(
      { initial: editInitialValues, values: editInitialValues, reapplyRetention: true },
      { onSuccess: () => setSavedQueueName(queueName) },
    );
  }, [editInitialValues, queueName, saveQueue]);

  const handleDelete = useCallback(() => {
    if (queueName == null) {
      return;
    }
    deleteQueue(undefined, {
      onSuccess: () => {
        setDeletedQueueName(queueName);
        setIsDeleteDialogOpen(false);
        onQueueDeleted(queueName);
      },
    });
  }, [deleteQueue, onQueueDeleted, queueName]);

  if (queueName == null) {
    return (
      <div className='flex flex-col gap-large'>
        <h2 className='text-heading-medium content-emphasis'>
          {tPendingTranslation(
            'Create queue',
            'Create queue',
            translationKey('Heading.QueueServiceCreateQueue', TranslationNamespace.CloudServices),
          )}
        </h2>
        <QueueConfigForm
          mode='create'
          initialValues={createInitialValues}
          isSubmitting={createQueueMutation.isPending}
          onSubmit={handleCreate}
          cancelHref={queueListHref}>
          <>
            {createQueueMutation.isError && (
              <QueueApiErrorBanner error={createQueueMutation.error} />
            )}
          </>
        </QueueConfigForm>
      </div>
    );
  }

  if (queueQuery.isPending) {
    return (
      <ProgressCircle
        variant='Indeterminate'
        size='Large'
        ariaLabel={tPendingTranslation(
          'Loading queue',
          'Loading queue',
          translationKey('Label.QueueServiceLoadingQueue', TranslationNamespace.CloudServices),
        )}
      />
    );
  }

  if (queueQuery.isError || !editInitialValues) {
    return <QueueApiErrorBanner error={queueQuery.error} onRetry={() => queueQuery.refetch()} />;
  }

  const isRetentionNotApplied =
    saveQueueMutation.isError &&
    getQueueApiErrorStatus(saveQueueMutation.error) === StatusCodes.BAD_GATEWAY;

  return (
    <div className='flex flex-col gap-large'>
      {savedQueueName != null && (
        <QueueSuccessAlert
          message={{ type: 'saved', queueName: savedQueueName }}
          onDismiss={() => setSavedQueueName(undefined)}
        />
      )}
      <h2 className='text-heading-medium content-emphasis [overflow-wrap:anywhere]'>
        {tPendingTranslation(
          'Manage queue: {name}',
          'Manage queue: {name}',
          translationKey('Heading.QueueServiceManageQueue', TranslationNamespace.CloudServices),
          { name: queueName },
        )}
      </h2>
      <QueueConfigForm
        key={queueQuery.dataUpdatedAt}
        mode='edit'
        initialValues={editInitialValues}
        isSubmitting={saveQueueMutation.isPending}
        onSubmit={handleSave}
        cancelHref={queueListHref}>
        <>
          {isRetentionNotApplied && (
            <Alert
              severity='Warning'
              variant='Feedback'
              hasCloseAffordance={false}
              primaryActionLabel={translate(
                translationKey('Action.TryAgain', TranslationNamespace.Analytics),
              )}
              onPrimaryAction={handleReapplyRetention}>
              <span>
                {tPendingTranslation(
                  "Your changes were saved, but the new message retention didn't take effect yet.",
                  "Your changes were saved, but the new message retention didn't take effect yet.",
                  translationKey(
                    'Error.QueueServiceRetentionNotApplied',
                    TranslationNamespace.CloudServices,
                  ),
                )}
              </span>
            </Alert>
          )}
          {saveQueueMutation.isError && !isRetentionNotApplied && (
            <QueueApiErrorBanner error={saveQueueMutation.error} />
          )}
          <Alert
            severity='Error'
            variant='Feedback'
            hasCloseAffordance={false}
            primaryActionLabel={tPendingTranslation(
              'Delete queue',
              'Delete queue',
              translationKey('Action.QueueServiceDeleteQueue', TranslationNamespace.CloudServices),
            )}
            onPrimaryAction={() => {
              deleteQueueMutation.reset();
              setIsDeleteDialogOpen(true);
            }}>
            <div className='flex flex-col gap-xsmall'>
              <span className='text-label-medium content-emphasis'>
                {tPendingTranslation(
                  'Danger zone',
                  'Danger zone',
                  translationKey(
                    'Heading.QueueServiceDangerZone',
                    TranslationNamespace.CloudServices,
                  ),
                )}
              </span>
              <span className='text-body-medium content-default'>
                {tPendingTranslation(
                  "This permanently deletes the queue and all buffered messages. This can't be undone.",
                  "This permanently deletes the queue and all buffered messages. This can't be undone.",
                  translationKey(
                    'Description.QueueServiceDeleteQueue',
                    TranslationNamespace.CloudServices,
                  ),
                )}
              </span>
            </div>
          </Alert>
        </>
      </QueueConfigForm>
      <DeleteQueueDialog
        queueName={queueName}
        isOpen={isDeleteDialogOpen}
        isDeleting={deleteQueueMutation.isPending}
        error={deleteQueueMutation.isError ? deleteQueueMutation.error : undefined}
        onConfirm={handleDelete}
        onClose={() => setIsDeleteDialogOpen(false)}
      />
    </div>
  );
};

export default ManageQueueTab;
