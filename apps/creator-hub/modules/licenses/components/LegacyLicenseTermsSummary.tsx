import type { FunctionComponent } from 'react';
import React from 'react';
import { LicenseType, type LicenseResponse } from '@rbx/client-content-licensing-api/v1';
import { useTranslation } from '@rbx/intl';
import { Grid, Typography } from '@rbx/ui';
import useTranslationWrapper from '@modules/analytics-translations/useTranslationWrapper';
import { translationKey } from '@modules/analytics-translations/wrapperFunctions';
import { Link } from '@modules/miscellaneous/components';
import { TranslationNamespace } from '@modules/miscellaneous/localization';
import { MARKETPLACE_FEES_AND_COMMISSIONS_HREF } from '../urls';

const TERM_KEYS = [
  'revenueShareAndData',
  'contentStandards',
  'licensedIp',
  'onPlatformUsage',
  'cancellations',
  'termination',
  'inboxUpdates',
] as const;

interface LegacyLicenseTermsSummaryProps {
  license: LicenseResponse;
}

const LegacyLicenseTermsSummary: FunctionComponent<LegacyLicenseTermsSummaryProps> = ({
  license,
}) => {
  const translation = useTranslation();
  const { translate } = translation;
  const { tPendingHtmlTranslation } = useTranslationWrapper(translation);
  const termTags = [
    {
      opening: 'boldStart',
      closing: 'boldEnd',
      content(chunks: React.ReactNode) {
        return <b>{chunks}</b>;
      },
    },
  ];
  const marketplaceTermTags = [
    ...termTags,
    {
      opening: 'linkStart',
      closing: 'linkEnd',
      content(chunks: React.ReactNode) {
        return (
          <Link href={MARKETPLACE_FEES_AND_COMMISSIONS_HREF} target='_blank'>
            {chunks}
          </Link>
        );
      },
    },
  ];

  const terms = [
    license.licenseType === LicenseType.MarketplaceSale
      ? tPendingHtmlTranslation(
          '{boldStart}Revenue Share & Data.{boldEnd} The rights holder will receive a share of the gross Robux you earn from the licensed creation. They will also receive certain data about the creation. Some rights holders may defer collecting their revenue share on a license to a future date of their choosing. Once the rights holder has accepted your offer, you will link this license to the IP-based items (and only those items) during publication. Sales of the IP-based items will continue to be subject to {linkStart}marketplace fees{linkEnd}, before the revenue share with the rights holder.',
          'Updated terms for revenue share and data shown to creators in the license request flow for a marketplace license',
          translationKey(
            'Label.TermsRevShareAndDataMarketplaceLicense',
            TranslationNamespace.Licenses,
          ),
          marketplaceTermTags,
        )
      : tPendingHtmlTranslation(
          '{boldStart}Revenue Share & Data.{boldEnd} The rights holder will receive a share of the gross Robux you earn from the licensed creation. They will also receive certain data about the creation. Some rights holders may defer collecting their revenue share on a license to a future date of their choosing.',
          'License request terms covering revenue share and data.',
          translationKey('Label.TermsRevShareAndData', TranslationNamespace.Licenses),
          termTags,
        ),
    tPendingHtmlTranslation(
      '{boldStart}Content Standards & Brand Guidelines.{boldEnd} You must comply with all Content Standards and Brand Guidelines provided by the rights holder.',
      'License request terms covering content standards and brand guidelines.',
      translationKey('Label.TermsContentStandards', TranslationNamespace.Licenses),
      termTags,
    ),
    tPendingHtmlTranslation(
      "{boldStart}Licensed IP.{boldEnd} This license only allows you to use the specific IP licensed and no other IP. As a reminder, you are required to only upload content that you have the rights or permission to use. Remember to treat any IP you're using with respect and conduct yourself professionally on/off platform.",
      'Terms specific to Licensed IP that is shown to Creator\'s in the "Acknowledge Terms" step when they are requesting a license. An approved license request would allow the Creator to use the rights holder\'s IP (intellectual property) in their creation.',
      translationKey('Label.TermsLicensedIpV2', TranslationNamespace.Licenses),
      termTags,
    ),
    tPendingHtmlTranslation(
      '{boldStart}On-Platform Usage.{boldEnd} Unless the Content Standards say otherwise, your permission to use the licensed IP is limited to the Roblox platform and does not extend to off-platform activity including promotion of your content on social media.',
      'Terms specific to On-Platform Usage that is shown to Creator\'s in the "Acknowledge Terms" step when they are requesting a license. An approved license request would allow the Creator to use the rights holder\'s IP (intellectual property) in their creation.',
      translationKey('Label.TermsOnPlatformUsageV2', TranslationNamespace.Licenses),
      termTags,
    ),
    tPendingHtmlTranslation(
      '{boldStart}Cancellations.{boldEnd} You can cancel a pending license request under certain conditions, including after a rights holder sends a conditional approval. Failure to cancel a license agreement within the cancellation window means that your content will be subject to the terms of the license, including the revenue share.',
      'Terms for Cancellation shown to creators as part of their license request flow',
      translationKey('Label.TermsCancellation', TranslationNamespace.Licenses),
      termTags,
    ),
    tPendingHtmlTranslation(
      '{boldStart}License Expiration and Termination.{boldEnd} In the scenario that the time-limited license expires or the license is terminated (by you, the rights holder, or Roblox), you may be required to stop using the IP, including removing the licensed IP from your content or halting sales of the content if the content cannot be modified.',
      'Terms specific to Termination that is shown to Creator\'s in the "Acknowledge Terms" step when they are requesting a license. An approved license request would allow the Creator to use the rights holder\'s IP (intellectual property) in their creation.',
      translationKey('Label.TermsTerminationV2', TranslationNamespace.Licenses),
      termTags,
    ),
    tPendingHtmlTranslation(
      '{boldStart}Inbox for Updates.{boldEnd} Keep an eye on your Inbox messages for important communications from the rights holder, such as change requests to conform with their Content Standards and Brand Guidelines. Some requests may require a timely response. Failure to respond could result in loss of your license.',
      'License request terms covering inbox updates and timely responses.',
      translationKey('Label.TermsInboxForUpdates', TranslationNamespace.Licenses),
      termTags,
    ),
  ];

  return (
    <>
      <Grid item width='auto'>
        <Typography variant='h6'>{translate('Description.SummaryOfTerms')}</Typography>
      </Grid>
      <Grid
        item
        container
        flexDirection='column'
        alignItems='left'
        spacing={1}
        paddingBottom={3}
        width='50%'>
        {terms.map((term, index) => (
          <Grid item key={TERM_KEYS[index]}>
            <Typography variant='body2'>{term}</Typography>
          </Grid>
        ))}
      </Grid>
    </>
  );
};

export default LegacyLicenseTermsSummary;
