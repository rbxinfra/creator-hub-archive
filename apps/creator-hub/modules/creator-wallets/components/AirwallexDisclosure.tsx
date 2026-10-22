import type { ReactNode } from 'react';
import { Link } from '@rbx/foundation-ui';
import { useTranslation } from '@rbx/intl';
import useTranslationWrapper from '@modules/analytics-translations/useTranslationWrapper';
import { translationKey } from '@modules/analytics-translations/wrapperFunctions';
import TranslationNamespace from '@modules/miscellaneous/localization/enums/TranslationNamespace';
import { AirwallexStateLicensesUrl } from '../consts/walletLegalLinks';

type AirwallexDisclosureProps = {
  paddingTopClassName?: string;
};

const renderStateLicensesLink = (chunks: ReactNode) => (
  <Link
    href={AirwallexStateLicensesUrl}
    target='_blank'
    rel='noreferrer'
    variant='Inline'
    underline='always'
    isExternal={false}>
    {chunks}
  </Link>
);

const AirwallexDisclosure = ({
  paddingTopClassName = 'padding-top-small',
}: AirwallexDisclosureProps) => {
  const { tPendingHtmlTranslation } = useTranslationWrapper(useTranslation());
  // The site footer's first visible row (its icons) starts 32px below its top edge: 24px padding
  // plus 8px icon button padding. Pulling 12px into it leaves the 20px gap from Figma, and
  // `relative` keeps the text above the footer's opaque background.
  return (
    <p
      className={`relative width-full text-body-small content-default text-align-x-left margin-top-none margin-bottom-[-12px] padding-x-[28px] padding-bottom-none ${paddingTopClassName}`}>
      {tPendingHtmlTranslation(
        'Payment services for US customers provided by {linkStart}Airwallex US, LLC{linkEnd}, a licensed money transmitter in most states (NMLS #1928093).',
        'Disclosure shown below Roblox Wallet setup steps; the company name links to Airwallex state licenses.',
        translationKey(
          'Description.AirwallexPaymentServicesDisclosure',
          TranslationNamespace.Wallet,
        ),
        [{ opening: 'linkStart', closing: 'linkEnd', content: renderStateLicensesLink }],
      )}
    </p>
  );
};

export default AirwallexDisclosure;
