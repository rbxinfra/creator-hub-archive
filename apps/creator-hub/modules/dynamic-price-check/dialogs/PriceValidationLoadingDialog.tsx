import { Dialog, DialogBody, DialogContent, DialogTitle, ProgressCircle } from '@rbx/foundation-ui';
import { useTranslation, withTranslation } from '@rbx/intl';
import { TranslationNamespace } from '@modules/miscellaneous/localization';
import { closeDialog, openDialog } from '@modules/monetization-shared/dialog/actions';
import { dialogStore } from '@modules/monetization-shared/dialog/store';

type Props = {
  isEnabling: boolean;
  open: boolean;
  onOpenChange: (open: boolean) => void;
};

function PriceValidationLoadingDialog({ isEnabling, open, onOpenChange }: Props) {
  const { translate } = useTranslation();

  const heading = isEnabling
    ? translate('Heading.PriceCheckEnabling')
    : translate('Heading.PriceCheckDisabling');

  return (
    <Dialog
      size='Medium'
      isModal
      open={open}
      onOpenChange={onOpenChange}
      hasCloseAffordance
      closeLabel={translate('Action.Close')}>
      <DialogContent>
        <DialogBody className='flex flex-col gap-medium'>
          <DialogTitle className='text-heading-small margin-none'>{heading}</DialogTitle>
          <p className='text-body-medium content-default margin-none'>
            {isEnabling
              ? translate('Description.PriceCheckEnabling')
              : translate('Description.PriceCheckDisabling')}
          </p>
          <div className='flex justify-center items-center'>
            <ProgressCircle ariaLabel={heading} size='Large' variant='Indeterminate' />
          </div>
        </DialogBody>
      </DialogContent>
    </Dialog>
  );
}

const TranslatedPriceValidationLoadingDialog = withTranslation(PriceValidationLoadingDialog, [
  TranslationNamespace.PriceOptimization,
  TranslationNamespace.Controls,
]);

export function openPriceValidationLoadingDialog(params: Pick<Props, 'isEnabling'>) {
  openDialog({
    component: TranslatedPriceValidationLoadingDialog,
    props: params,
    options: { mode: 'standalone' },
  });
}

/** Closes the loading dialog only if it is still the active dialog, leaving any other dialog open. */
export function closePriceValidationLoadingDialog() {
  const { render } = dialogStore.getSnapshot();
  const isLoadingDialogActive =
    typeof render === 'object' &&
    render !== null &&
    'Component' in render &&
    render.Component === TranslatedPriceValidationLoadingDialog;

  if (isLoadingDialogActive) {
    closeDialog();
  }
}
