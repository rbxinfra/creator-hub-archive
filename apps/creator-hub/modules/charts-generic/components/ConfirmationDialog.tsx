import type { FC, ReactNode } from 'react';
import { useCallback } from 'react';
import {
  Button,
  Dialog,
  DialogBody,
  DialogContent,
  DialogFooter,
  DialogTitle,
} from '@rbx/foundation-ui';
import { useTranslation } from '@rbx/intl';
import type { FormattedText } from '@modules/analytics-translations/types';
import useTranslationWrapper from '@modules/analytics-translations/useTranslationWrapper';
import { translationKey } from '@modules/analytics-translations/wrapperFunctions';
import { TranslationNamespace } from '@modules/miscellaneous/localization';

export type ConfirmationDialogProps = {
  readonly open: boolean;
  readonly title: FormattedText;
  /**
   * Prefer {@link FormattedText} from a translation helper. Use a React node
   * when the body needs inline markup (for example links).
   */
  readonly body: ReactNode;
  readonly onPrimaryAction: () => void;
  readonly isLoading?: boolean;
  readonly onOpenChange?: (open: boolean) => void;
  readonly onSecondaryAction?: () => void;
  readonly primaryLabel?: FormattedText;
  readonly secondaryLabel?: FormattedText;
};

const ConfirmationDialog: FC<ConfirmationDialogProps> = ({
  open,
  title,
  body,
  onPrimaryAction,
  isLoading = false,
  onOpenChange,
  onSecondaryAction,
  primaryLabel,
  secondaryLabel,
}) => {
  const { translate } = useTranslationWrapper(useTranslation());

  const resolvedPrimaryLabel =
    primaryLabel ?? translate(translationKey('Action.Confirm', TranslationNamespace.Controls));
  const resolvedSecondaryLabel =
    secondaryLabel ?? translate(translationKey('Action.Cancel', TranslationNamespace.Controls));

  const dismiss = useCallback(() => {
    if (onSecondaryAction) {
      onSecondaryAction();
      return;
    }
    onOpenChange?.(false);
  }, [onOpenChange, onSecondaryAction]);

  const handleOpenChange = useCallback(
    (nextOpen: boolean) => {
      if (!nextOpen && !isLoading) {
        dismiss();
      }
    },
    [dismiss, isLoading],
  );

  const handleSecondaryClick = useCallback(() => {
    if (!isLoading) {
      dismiss();
    }
  }, [dismiss, isLoading]);

  if (!open) {
    return null;
  }

  return (
    <Dialog
      open
      onOpenChange={handleOpenChange}
      size='Medium'
      type='Default'
      isModal
      hasCloseAffordance
      closeLabel={translate(translationKey('Action.Close', TranslationNamespace.Controls))}>
      <DialogContent>
        <DialogBody className='flex flex-col gap-y-xsmall'>
          <DialogTitle className='text-heading-medium margin-none'>{title}</DialogTitle>
          <div className='text-body-medium content-default'>{body}</div>
        </DialogBody>
        <DialogFooter className='flex gap-x-small'>
          <Button
            size='Medium'
            variant='Emphasis'
            type='button'
            className='fill basis-0'
            isLoading={isLoading}
            isDisabled={isLoading}
            onClick={onPrimaryAction}>
            {resolvedPrimaryLabel}
          </Button>
          <Button
            size='Medium'
            variant='Standard'
            type='button'
            className='fill basis-0'
            isDisabled={isLoading}
            onClick={handleSecondaryClick}>
            {resolvedSecondaryLabel}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
};

export default ConfirmationDialog;
