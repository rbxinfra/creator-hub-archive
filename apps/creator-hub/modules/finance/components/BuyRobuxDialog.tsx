import { type FC, type ReactNode, useMemo } from 'react';
import NextLink from 'next/link';
import {
  Button,
  clsx,
  Dialog,
  DialogBody,
  DialogContent,
  DialogTitle,
  Icon,
  Link,
} from '@rbx/foundation-ui';
import { Locale, useLocalization, useTranslation, withTranslation } from '@rbx/intl';
import useTranslationWrapper from '@modules/analytics-translations/useTranslationWrapper';
import { translationKey } from '@modules/analytics-translations/wrapperFunctions';
import type { PreferentialRateProduct } from '@modules/clients/paymentsGateway';
import { TranslationNamespace } from '@modules/miscellaneous/localization';
import {
  BUY_ROBUX_CTX_CREATOR_HUB,
  getBuyRobuxUrl,
  getPaymentMethodsUrl,
} from '@modules/miscellaneous/urls/www';

const BUY_ROBUX_HREF = getBuyRobuxUrl(BUY_ROBUX_CTX_CREATOR_HUB);

// Foundation's Link always uses content-emphasis; match the surrounding caption text instead.
const renderBuyRobuxLink = (chunks: ReactNode) => (
  <Link
    href={BUY_ROBUX_HREF}
    target='_blank'
    rel='noopener noreferrer'
    variant='Inline'
    underline='always'
    isExternal={false}
    className='!content-default'>
    {chunks}
  </Link>
);

type SpecialRatePackagesProps = {
  products: PreferentialRateProduct[];
  /** Robux the creator can still buy at the preferential rate this calendar month (UTC). */
  remainingRobux: number;
  locale: Locale;
  resetDate: string;
  onSelect: () => void;
};

const SpecialRatePackages: FC<SpecialRatePackagesProps> = ({
  products,
  remainingRobux,
  locale,
  resetDate,
  onSelect,
}) => {
  const { tPendingTranslation, tPendingHtmlTranslation } = useTranslationWrapper(useTranslation());
  const numberFormatter = useMemo(() => new Intl.NumberFormat(locale), [locale]);
  // The currency style uses each currency's minor units: $38.00 for USD, ¥1,500 for JPY.
  // An invalid currency code throws, so fall back to the plain number rather than crash the dialog.
  const formatPrice = (price: number, currency: string) => {
    try {
      return new Intl.NumberFormat(locale, { style: 'currency', currency }).format(price);
    } catch {
      return numberFormatter.format(price);
    }
  };

  const highlightedProductId = products.find(
    ({ robuxAmount }) => robuxAmount <= remainingRobux,
  )?.productId;

  return (
    <div className='flex flex-col gap-small'>
      <p className='text-caption-small content-default margin-none'>
        {tPendingTranslation(
          'By purchasing Robux, you agree to our Terms of Use, including the arbitration clause and revocation policy.',
          'Legal notice shown before a creator selects a Robux package',
          translationKey('Description.BuyRobuxTerms', TranslationNamespace.Wallet),
        )}
      </p>
      <div className='flex flex-col gap-large stroke-standard stroke-default radius-large padding-xlarge'>
        {products.map(({ productId, robuxAmount, price, currencyCode }) => {
          const formattedRobux = numberFormatter.format(robuxAmount);
          const formattedPrice = formatPrice(price, currencyCode);
          const fitsLimit = robuxAmount <= remainingRobux;
          const variant = productId === highlightedProductId ? 'Emphasis' : 'Standard';
          const buyPackageLabel = tPendingTranslation(
            'Buy {robux} Robux for {price}',
            'Accessible label for a Robux package purchase link; {robux} is the Robux amount and {price} is the USD price',
            translationKey('Action.BuyRobuxPackage', TranslationNamespace.Wallet),
            { robux: formattedRobux, price: formattedPrice },
          );
          return (
            <div
              key={productId}
              className='flex height-1000 items-center justify-between gap-medium'>
              <span
                className={clsx(
                  'flex items-center gap-xsmall text-heading-small content-emphasis',
                  !fitsLimit && 'opacity-[0.5]',
                )}>
                <Icon name='icon-filled-robux' size='Large' aria-hidden='true' />
                {formattedRobux}
              </span>
              {fitsLimit ? (
                <Button asChild variant={variant} size='Medium' className='width-3000 shrink-0'>
                  <NextLink
                    href={getPaymentMethodsUrl(productId)}
                    target='_blank'
                    rel='noopener noreferrer'
                    aria-label={buyPackageLabel}
                    onClick={onSelect}>
                    {formattedPrice}
                  </NextLink>
                </Button>
              ) : (
                <Button
                  variant={variant}
                  size='Medium'
                  className='width-3000 shrink-0'
                  isDisabled
                  aria-label={buyPackageLabel}>
                  {formattedPrice}
                </Button>
              )}
            </div>
          );
        })}
      </div>
      <p className='text-caption-small content-default margin-none'>
        {tPendingHtmlTranslation(
          'You have {robux} Robux available at the special rate. This limit will reset on {resetDate}. To buy more, visit {linkStart}Buy Robux{linkEnd}.',
          'Shown below the special-rate Robux packages; {robux} is the Robux the creator can still buy at the special rate this month, {resetDate} is the month and day the limit resets (for example, November 1), and {linkStart}{linkEnd} wrap a link to the regular Buy Robux page',
          translationKey(
            'Description.BuyRobuxSpecialRateRemainingResets',
            TranslationNamespace.Wallet,
          ),
          [{ opening: 'linkStart', closing: 'linkEnd', content: renderBuyRobuxLink }],
          { robux: numberFormatter.format(remainingRobux), resetDate },
        )}
      </p>
    </div>
  );
};

const SpecialRateLimitReached: FC<{ resetDate: string }> = ({ resetDate }) => {
  const { tPendingTranslation } = useTranslationWrapper(useTranslation());

  return (
    <div className='flex flex-col gap-large padding-top-[6px]'>
      <p className='text-body-medium content-default margin-none'>
        {tPendingTranslation(
          "You've reached your special-rate limit. This limit will reset on {resetDate}. You can still buy Robux at the regular rate.",
          "Shown in the Buy Robux dialog instead of the Robux packages when none fits within the creator's remaining monthly special-rate limit; {resetDate} is the month and day the limit resets (for example, November 1)",
          translationKey(
            'Description.BuyRobuxSpecialRateLimitReachedResets',
            TranslationNamespace.Wallet,
          ),
          { resetDate },
        )}
      </p>
      <Button asChild variant='Emphasis' size='Medium' className='width-full'>
        <NextLink href={BUY_ROBUX_HREF} target='_blank' rel='noopener noreferrer'>
          {tPendingTranslation(
            'Buy Robux',
            'Button that opens the Robux purchase page.',
            translationKey('Action.BuyRobux', TranslationNamespace.Wallet),
          )}
        </NextLink>
      </Button>
    </div>
  );
};

type BuyRobuxDialogProps = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** Largest Robux amount first; the largest package that fits is highlighted. */
  products: PreferentialRateProduct[];
  /** Robux the creator bought at the preferential rate this calendar month (UTC). */
  purchasedRobux: number;
  /** Robux the creator can buy at the preferential rate each calendar month. */
  limitRobux: number;
  /** Start of the next calendar month (UTC), when the monthly limit resets. */
  limitResetsAt: Date;
  /** Called when a package opens checkout in a new tab. */
  onPurchaseStarted: () => void;
};

const BuyRobuxDialog: FC<BuyRobuxDialogProps> = ({
  open,
  onOpenChange,
  products,
  purchasedRobux,
  limitRobux,
  limitResetsAt,
  onPurchaseStarted,
}) => {
  const { locale } = useLocalization();
  const { tPendingTranslation } = useTranslationWrapper(useTranslation());
  const resolvedLocale =
    locale === Locale.SimplifiedChineseJV ? Locale.SimplifiedChinese : (locale ?? Locale.English);
  const resetDate = new Intl.DateTimeFormat(resolvedLocale, {
    month: 'long',
    day: 'numeric',
    timeZone: 'UTC',
  }).format(limitResetsAt);
  const remainingRobux = limitRobux - purchasedRobux;
  const hasFittingPackage = products.some(({ robuxAmount }) => robuxAmount <= remainingRobux);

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
        <DialogBody className='!padding-top-medium !padding-bottom-large'>
          <DialogTitle className='text-heading-small margin-none padding-right-xxlarge min-height-1000 flex items-center'>
            {tPendingTranslation(
              'Buy Robux',
              'Title for the dialog where creators choose a Robux package',
              translationKey('Heading.BuyRobux', TranslationNamespace.Wallet),
            )}
          </DialogTitle>
          {hasFittingPackage ? (
            <SpecialRatePackages
              products={products}
              remainingRobux={remainingRobux}
              locale={resolvedLocale}
              resetDate={resetDate}
              onSelect={() => {
                onPurchaseStarted();
                onOpenChange(false);
              }}
            />
          ) : (
            <SpecialRateLimitReached resetDate={resetDate} />
          )}
        </DialogBody>
      </DialogContent>
    </Dialog>
  );
};

export default withTranslation(BuyRobuxDialog, [TranslationNamespace.Wallet]);
