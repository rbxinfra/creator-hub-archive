import { closeDialog, openDialog } from '@modules/monetization-shared/dialog/actions';
import ErrorDialogContent from '@modules/monetization-shared/error-dialogs/ErrorDialogContent';

/**
 * Generic error dialog shown when publishing shop item edits fails.
 */
export function openPublishErrorDialog({ message }: { message: string }) {
  openDialog({
    content: (
      <ErrorDialogContent
        titleKey='Heading.ErrorOccurred'
        body={message}
        actionKey='Action.Continue'
        onClose={closeDialog}
      />
    ),
  });
}
