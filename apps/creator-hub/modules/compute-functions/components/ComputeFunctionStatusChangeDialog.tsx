import type { FC } from 'react';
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

type ComputeFunctionStatusChangeDialogProps = {
  isOpen: boolean;
  /** The status being saved. */
  isEnabling: boolean;
  isSubmitting: boolean;
  onConfirm: () => void;
  onCancel: () => void;
};

/** Confirms a save that enables or disables the function, along with any code changes. */
const ComputeFunctionStatusChangeDialog: FC<ComputeFunctionStatusChangeDialogProps> = ({
  isOpen,
  isEnabling,
  isSubmitting,
  onConfirm,
  onCancel,
}) => {
  const { tPendingTranslation } = useTranslationWrapper(useTranslation());

  return (
    <Dialog
      open={isOpen}
      onOpenChange={(open) => {
        if (!open && !isSubmitting) {
          onCancel();
        }
      }}
      isModal
      size='Medium'
      hasCloseAffordance={false}>
      <DialogContent className='width-full'>
        <DialogBody className='gap-xsmall flex flex-col'>
          <DialogTitle className='text-heading-small margin-y-none padding-bottom-xsmall'>
            {isEnabling
              ? tPendingTranslation(
                  'Save and enable this compute function?',
                  'Title of the dialog confirming a save that enables a disabled compute function',
                  translationKey('Heading.ConfirmEnable', TranslationNamespace.ComputeFunctions),
                )
              : tPendingTranslation(
                  'Save and disable this compute function?',
                  'Title of the dialog confirming a save that disables a compute function',
                  translationKey('Heading.ConfirmDisable', TranslationNamespace.ComputeFunctions),
                )}
          </DialogTitle>
          <span className='content-default text-body-medium'>
            {isEnabling
              ? tPendingTranslation(
                  'It starts processing messages from its queue again, using the code you are saving.',
                  'Explains what saving a compute function as enabled does',
                  translationKey(
                    'Description.ConfirmEnable',
                    TranslationNamespace.ComputeFunctions,
                  ),
                )
              : tPendingTranslation(
                  'It stops processing messages from its queue. Its code and configuration are kept, and you can enable it again later.',
                  'Explains what saving a compute function as disabled does',
                  translationKey(
                    'Description.ConfirmDisable',
                    TranslationNamespace.ComputeFunctions,
                  ),
                )}
          </span>
        </DialogBody>
        <DialogFooter className='gap-small flex flex-row'>
          <Button
            variant='Standard'
            size='Medium'
            className='grow-1 basis-0'
            isDisabled={isSubmitting}
            onClick={onCancel}>
            {tPendingTranslation(
              'Cancel',
              'Button that closes the dialog without saving',
              translationKey('Action.Cancel', TranslationNamespace.ComputeFunctions),
            )}
          </Button>
          <Button
            variant={isEnabling ? 'Emphasis' : 'Alert'}
            size='Medium'
            className='grow-1 basis-0'
            isLoading={isSubmitting}
            onClick={onConfirm}>
            {isEnabling
              ? tPendingTranslation(
                  'Save and enable',
                  'Button that confirms saving the compute function as enabled',
                  translationKey('Action.SaveAndEnable', TranslationNamespace.ComputeFunctions),
                )
              : tPendingTranslation(
                  'Save and disable',
                  'Button that confirms saving the compute function as disabled',
                  translationKey('Action.SaveAndDisable', TranslationNamespace.ComputeFunctions),
                )}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
};

export default ComputeFunctionStatusChangeDialog;
