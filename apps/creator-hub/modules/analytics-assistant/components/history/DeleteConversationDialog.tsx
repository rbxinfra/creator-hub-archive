import type { FC } from 'react';
import { useCallback } from 'react';
import { useRailContext } from '@rbx/creator-hub-navigation';
import {
  Button,
  Dialog,
  DialogBody,
  DialogContent,
  DialogFooter,
  DialogTitle,
} from '@rbx/foundation-ui';
import { useTranslation } from '@rbx/intl';
import useTranslationWrapper from '@modules/analytics-translations/useTranslationWrapper';
import { translationKey } from '@modules/analytics-translations/wrapperFunctions';
import { TranslationNamespace } from '@modules/miscellaneous/localization';
import type { ConversationHistoryItem } from './ConversationHistorySidebar';

interface DeleteConversationDialogProps {
  conversation: ConversationHistoryItem;
  canDelete: boolean;
  isDeleting: boolean;
  hasDeleteError: boolean;
  deleteErrorStatus?: number;
  onCancel: () => void;
  onConfirm: () => void;
}

const DeleteConversationDialog: FC<DeleteConversationDialogProps> = ({
  conversation,
  canDelete,
  isDeleting,
  hasDeleteError,
  deleteErrorStatus,
  onCancel,
  onConfirm,
}) => {
  const { drawerVariant } = useRailContext();
  // Match WorkplaceSelector: the temporary MUI drawer sits above Foundation portals.
  const portalClassName = drawerVariant === 'temporary' ? '[z-index:1300!important]' : undefined;
  const { translate } = useTranslationWrapper(useTranslation());
  const title = translate(
    translationKey('Heading.AIChat.DeleteConversation', TranslationNamespace.AnalyticsAssistant),
  );
  const body = translate(
    translationKey('Message.AIChat.DeleteConversation', TranslationNamespace.AnalyticsAssistant),
    { name: conversation.title ?? '' },
  );
  const errorMessage = translate(
    translationKey('Message.AIChat.DeleteFailed', TranslationNamespace.AnalyticsAssistant),
  );
  const unavailableMessage = translate(
    translationKey('Message.AIChat.DeleteUnavailable', TranslationNamespace.AnalyticsAssistant),
  );
  const deleteLabel = translate(translationKey('Action.Delete', TranslationNamespace.Controls));
  const cancelLabel = translate(translationKey('Action.Cancel', TranslationNamespace.Controls));
  const missingMessage = translate(
    translationKey(
      'Message.AIChat.ConversationUnavailable',
      TranslationNamespace.AnalyticsAssistant,
    ),
  );
  const handleOpenChange = useCallback(
    (open: boolean) => {
      if (!open && !isDeleting) {
        onCancel();
      }
    },
    [isDeleting, onCancel],
  );

  return (
    <Dialog open onOpenChange={handleOpenChange} size='Small' isModal hasCloseAffordance={false}>
      <DialogContent className={portalClassName} overlayClassName={portalClassName}>
        <DialogBody className='flex flex-col gap-medium'>
          <DialogTitle>{title}</DialogTitle>
          <p className='margin-none text-body-medium'>{body}</p>
          {(!canDelete || hasDeleteError) && (
            <p role='alert' className='margin-none text-body-medium'>
              {!canDelete
                ? unavailableMessage
                : deleteErrorStatus === 404
                  ? missingMessage
                  : errorMessage}
            </p>
          )}
        </DialogBody>
        <DialogFooter className='flex justify-end gap-small'>
          <Button variant='Standard' isDisabled={isDeleting} onClick={onCancel}>
            {cancelLabel}
          </Button>
          <Button
            variant='Alert'
            isDisabled={!canDelete || isDeleting}
            isLoading={isDeleting}
            onClick={onConfirm}>
            {deleteLabel}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
};

export default DeleteConversationDialog;
