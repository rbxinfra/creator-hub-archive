import { type ReactNode, useCallback } from 'react';
import { Link } from '@rbx/foundation-ui';
import { useTranslation } from '@rbx/intl';
import useTranslationWrapper from '@modules/analytics-translations/useTranslationWrapper';
import { translationKey } from '@modules/analytics-translations/wrapperFunctions';
import TranslationNamespace from '@modules/miscellaneous/localization/enums/TranslationNamespace';
import {
  AirwallexLicenseComplaintInfoUrl,
  AirwallexStateLicensesUrl,
} from '../consts/walletLegalLinks';
import { useOnboardingAttemptTelemetry } from '../hooks/useOnboardingTelemetry';
import { logWalletLegalLinkClick } from '../utils/walletTelemetry';
import styles from './AirwallexDisclosure.module.css';

const renderAirwallexLink = (href: string, onClick: () => void) => (chunks: ReactNode) => (
  <Link
    href={href}
    target='_blank'
    rel='noreferrer'
    variant='Inline'
    underline='always'
    isExternal={false}
    onClick={onClick}>
    {chunks}
  </Link>
);

export const AirwallexDisclosureId = 'roblox-wallet-airwallex-disclosure';

const AirwallexDisclosure = () => {
  const { tPendingHtmlTranslation } = useTranslationWrapper(useTranslation());
  const trackAttempt = useOnboardingAttemptTelemetry();
  const handleLinkClick = useCallback(
    () => trackAttempt(logWalletLegalLinkClick, { link: 'airwallex_disclosure' }),
    [trackAttempt],
  );
  return (
    <p
      id={AirwallexDisclosureId}
      className={`${styles.disclosure} text-body-medium content-default`}>
      {tPendingHtmlTranslation(
        'Payment services for US customers provided by {linkStart}Airwallex US, LLC{linkEnd}, a licensed money transmitter in most states (NMLS #1928093). {licensesLinkStart}License and complaint filing information{licensesLinkEnd} is available on the Airwallex website.',
        'Disclosure shown below Roblox Wallet pages; the company name and the license and complaint filing text link to Airwallex state licenses.',
        translationKey(
          'Description.AirwallexPaymentServicesComplaintDisclosure',
          TranslationNamespace.Wallet,
        ),
        [
          {
            opening: 'linkStart',
            closing: 'linkEnd',
            content: renderAirwallexLink(AirwallexStateLicensesUrl, handleLinkClick),
          },
          {
            opening: 'licensesLinkStart',
            closing: 'licensesLinkEnd',
            content: renderAirwallexLink(AirwallexLicenseComplaintInfoUrl, handleLinkClick),
          },
        ],
      )}
    </p>
  );
};

/** Pins the disclosure to the bottom of the page so it stacks directly on the site footer. */
export const WithAirwallexDisclosure = ({ children }: { children: ReactNode }) => (
  <div className='flex flex-col width-full min-height-full'>
    <div className='[display:contents]'>{children}</div>
    <AirwallexDisclosure />
  </div>
);

export default AirwallexDisclosure;
