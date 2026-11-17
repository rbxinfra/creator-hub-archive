import { Button, DialogBody, DialogContent, DialogFooter, DialogTitle } from '@rbx/foundation-ui';
import { useTranslation, withTranslation } from '@rbx/intl';
import { TranslationNamespace } from '@modules/miscellaneous/localization';
import { closeDialog, openDialog } from '@modules/monetization-shared/dialog/actions';

const freeTrialButtonDetailsIllustrationLink = `${process.env.assetPathPrefix}/shops/free-trial-chip-example.webp`;

type Props = {
  onClose: () => void;
};

function FreeTrialButtonDetailsDialogContent({ onClose }: Props) {
  const { translate } = useTranslation();

  return (
    <DialogContent className='width-full'>
      <DialogBody className='flex flex-col gap-large'>
        <DialogTitle className='text-heading-small content-emphasis margin-none'>
          {translate('Heading.FreeTrialButtonTooltip')}
        </DialogTitle>
        <div className='flex flex-col gap-medium'>
          <div className='aspect-[16/9] width-full radius-small bg-shift-400 clip'>
            <img
              src={freeTrialButtonDetailsIllustrationLink}
              alt=''
              className='size-full [object-fit:cover]'
            />
          </div>
          <span className='text-body-medium content-default margin-none'>
            {translate('Description.FreeTrialButtonTooltip')}
          </span>
        </div>
      </DialogBody>
      <DialogFooter className='flex'>
        <Button variant='Standard' size='Medium' className='width-full' onClick={onClose}>
          {translate('Action.Close')}
        </Button>
      </DialogFooter>
    </DialogContent>
  );
}

const TranslatedFreeTrialButtonDetailsDialogContent = withTranslation(
  FreeTrialButtonDetailsDialogContent,
  [TranslationNamespace.ProductTrials, TranslationNamespace.Controls],
);

export function openFreeTrialButtonDetailsDialog() {
  openDialog({
    content: <TranslatedFreeTrialButtonDetailsDialogContent onClose={closeDialog} />,
    options: { size: 'Small' },
  });
}
