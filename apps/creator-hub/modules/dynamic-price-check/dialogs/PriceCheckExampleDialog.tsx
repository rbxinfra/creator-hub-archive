import {
  Dialog,
  DialogBody,
  DialogContent,
  DialogHeroMedia,
  DialogTitle,
} from '@rbx/foundation-ui';
import { useTranslation, withTranslation } from '@rbx/intl';
import { TranslationNamespace } from '@modules/miscellaneous/localization';
import { openDialog } from '@modules/monetization-shared/dialog/actions';

export const priceCheckExampleImageLink =
  `${process.env.assetPathPrefix}/dynamic-price-check/price_check_game_example.webp` as const;

type Props = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
};

function PriceCheckExampleDialog({ open, onOpenChange }: Props) {
  const { translate } = useTranslation();

  const heading = translate('Heading.ImageExampleModal');

  return (
    <Dialog
      size='Medium'
      isModal
      open={open}
      onOpenChange={onOpenChange}
      hasCloseAffordance
      closeLabel={translate('Action.Close')}>
      <DialogContent>
        <DialogHeroMedia>
          <img className='block width-full' alt={heading} src={priceCheckExampleImageLink} />
        </DialogHeroMedia>
        <DialogBody className='flex flex-col gap-small'>
          <DialogTitle className='text-heading-small margin-none'>{heading}</DialogTitle>
          <p className='text-body-medium content-muted margin-none'>
            {translate('Description.ImageExampleModal')}
          </p>
        </DialogBody>
      </DialogContent>
    </Dialog>
  );
}

const TranslatedPriceCheckExampleDialog = withTranslation(PriceCheckExampleDialog, [
  TranslationNamespace.PriceOptimization,
  TranslationNamespace.Controls,
]);

export function openPriceCheckExampleDialog() {
  openDialog({
    component: TranslatedPriceCheckExampleDialog,
    options: { mode: 'standalone' },
  });
}
