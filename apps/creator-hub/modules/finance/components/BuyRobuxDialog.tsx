import { type FC, useMemo } from 'react';
import { Button, Dialog, DialogBody, DialogContent, DialogTitle, Icon } from '@rbx/foundation-ui';
import { Locale, useLocalization, useTranslation, withTranslation } from '@rbx/intl';
import useTranslationWrapper from '@modules/analytics-translations/useTranslationWrapper';
import { translationKey } from '@modules/analytics-translations/wrapperFunctions';
import { TranslationNamespace } from '@modules/miscellaneous/localization';

// TODO: Buy Robux amounts and prices are placeholders; replace with live catalog packages.
const ROBUX_PACKAGES = [
  { robux: 30_000, usd: 1, variant: 'Emphasis' },
  { robux: 10_000, usd: 1, variant: 'Standard' },
] as const;

type BuyRobuxDialogProps = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
};

const BuyRobuxDialog: FC<BuyRobuxDialogProps> = ({ open, onOpenChange }) => {
  const { locale } = useLocalization();
  const { tPendingTranslation } = useTranslationWrapper(useTranslation());
  const resolvedLocale =
    locale === Locale.SimplifiedChineseJV ? Locale.SimplifiedChinese : (locale ?? Locale.English);
  const numberFormatter = useMemo(() => new Intl.NumberFormat(resolvedLocale), [resolvedLocale]);
  const priceFormatter = useMemo(
    () =>
      new Intl.NumberFormat(resolvedLocale, {
        style: 'currency',
        currency: 'USD',
        maximumFractionDigits: 0,
      }),
    [resolvedLocale],
  );
  const title = tPendingTranslation(
    'Buy Robux',
    'Title for the dialog where creators choose a Robux package',
    translationKey('Heading.BuyRobux', TranslationNamespace.Wallet),
  );

  return (
    <Dialog
      size='Medium'
      open={open}
      isModal
      hasCloseAffordance
      closeLabel={tPendingTranslation(
        'Close',
        'Accessible label for closing a Roblox Wallet dialog.',
        translationKey('Action.CloseWalletDialog', TranslationNamespace.Wallet),
      )}
      onOpenChange={onOpenChange}>
      <DialogContent className='!width-[429px] max-width-[calc(100vw-32px)] min-height-[252px]'>
        <DialogBody className='!padding-top-large !padding-x-xxlarge !padding-bottom-xxlarge flex flex-col gap-medium'>
          <div className='flex flex-col gap-small'>
            <DialogTitle className='text-heading-small margin-none padding-right-xxlarge'>
              {title}
            </DialogTitle>
            <p className='text-body-small content-muted margin-none'>
              {tPendingTranslation(
                'By purchasing Robux, you agree to our Terms of Use, including the arbitration clause and revocation policy.',
                'Legal notice shown before a creator selects a Robux package',
                translationKey('Description.BuyRobuxTerms', TranslationNamespace.Wallet),
              )}
            </p>
          </div>

          <div className='flex flex-col gap-large stroke-standard stroke-default radius-large padding-xlarge'>
            {ROBUX_PACKAGES.map(({ robux, usd, variant }) => {
              const formattedRobux = numberFormatter.format(robux);
              const formattedPrice = priceFormatter.format(usd);
              return (
                <div
                  key={robux}
                  className='flex height-1000 items-center justify-between gap-medium'>
                  <span className='flex items-center gap-small text-heading-small content-emphasis'>
                    <Icon name='icon-filled-robux' size='Large' aria-hidden='true' />
                    {formattedRobux}
                  </span>
                  {/* TODO: Wire the package purchase; this button is a no-op until the catalog API lands. */}
                  <Button
                    variant={variant}
                    size='Medium'
                    className='width-3000 shrink-0'
                    aria-label={tPendingTranslation(
                      'Buy {robux} Robux for {price}',
                      'Accessible label for a Robux package purchase link; {robux} is the Robux amount and {price} is the USD price',
                      translationKey('Action.BuyRobuxPackage', TranslationNamespace.Wallet),
                      { robux: formattedRobux, price: formattedPrice },
                    )}>
                    {formattedPrice}
                  </Button>
                </div>
              );
            })}
          </div>
        </DialogBody>
      </DialogContent>
    </Dialog>
  );
};

export default withTranslation(BuyRobuxDialog, [TranslationNamespace.Wallet]);
