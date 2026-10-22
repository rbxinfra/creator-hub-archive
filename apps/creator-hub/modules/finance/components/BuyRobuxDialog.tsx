import { type FC, useMemo } from 'react';
import { Button, Dialog, DialogBody, DialogContent, DialogTitle, Icon } from '@rbx/foundation-ui';
import { Locale, useLocalization, useTranslation, withTranslation } from '@rbx/intl';
import useTranslationWrapper from '@modules/analytics-translations/useTranslationWrapper';
import { translationKey } from '@modules/analytics-translations/wrapperFunctions';
import type { PreferentialRateProduct } from '@modules/clients/paymentsGateway';
import { TranslationNamespace } from '@modules/miscellaneous/localization';
import { getPaymentMethodsUrl } from '@modules/miscellaneous/urls/www';

type BuyRobuxDialogProps = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** Largest Robux amount first; the first package is highlighted. */
  products: PreferentialRateProduct[];
  /** Called when a package opens checkout in a new tab. */
  onPurchaseStarted: () => void;
};

const BuyRobuxDialog: FC<BuyRobuxDialogProps> = ({
  open,
  onOpenChange,
  products,
  onPurchaseStarted,
}) => {
  const { locale } = useLocalization();
  const { tPendingTranslation } = useTranslationWrapper(useTranslation());
  const resolvedLocale =
    locale === Locale.SimplifiedChineseJV ? Locale.SimplifiedChinese : (locale ?? Locale.English);
  const numberFormatter = useMemo(() => new Intl.NumberFormat(resolvedLocale), [resolvedLocale]);
  // The currency style uses each currency's minor units: $38.00 for USD, ¥1,500 for JPY.
  // An invalid currency code throws, so fall back to the plain number rather than crash the dialog.
  const formatPrice = (price: number, currency: string) => {
    try {
      return new Intl.NumberFormat(resolvedLocale, { style: 'currency', currency }).format(price);
    } catch {
      return numberFormatter.format(price);
    }
  };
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
      <DialogContent className='!width-[429px] max-width-[calc(100vw-32px)]'>
        <DialogBody className='!padding-top-large !padding-x-xxlarge !padding-bottom-xxlarge flex flex-col gap-small'>
          <div className='flex flex-col gap-small'>
            <DialogTitle className='text-heading-small margin-none padding-right-xxlarge'>
              {title}
            </DialogTitle>
            <p className='text-caption-small content-default margin-none'>
              {tPendingTranslation(
                'By purchasing Robux, you agree to our Terms of Use, including the arbitration clause and revocation policy.',
                'Legal notice shown before a creator selects a Robux package',
                translationKey('Description.BuyRobuxTerms', TranslationNamespace.Wallet),
              )}
            </p>
          </div>

          <div className='flex flex-col gap-large stroke-standard stroke-default radius-large padding-xlarge'>
            {products.map(({ productId, robuxAmount, price, currencyCode }, index) => {
              const formattedRobux = numberFormatter.format(robuxAmount);
              const formattedPrice = formatPrice(price, currencyCode);
              return (
                <div
                  key={productId}
                  className='flex height-1000 items-center justify-between gap-medium'>
                  <span className='flex items-center gap-xsmall text-heading-small content-emphasis'>
                    <Icon name='icon-filled-robux' size='Large' aria-hidden='true' />
                    {formattedRobux}
                  </span>
                  <Button
                    asChild
                    variant={index === 0 ? 'Emphasis' : 'Standard'}
                    size='Medium'
                    className='width-3000 shrink-0'>
                    <a
                      href={getPaymentMethodsUrl(productId)}
                      target='_blank'
                      rel='noopener noreferrer'
                      aria-label={tPendingTranslation(
                        'Buy {robux} Robux for {price}',
                        'Accessible label for a Robux package purchase link; {robux} is the Robux amount and {price} is the formatted package price in its currency',
                        translationKey('Action.BuyRobuxPackage', TranslationNamespace.Wallet),
                        { robux: formattedRobux, price: formattedPrice },
                      )}
                      onClick={() => {
                        onPurchaseStarted();
                        onOpenChange(false);
                      }}>
                      {formattedPrice}
                    </a>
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
