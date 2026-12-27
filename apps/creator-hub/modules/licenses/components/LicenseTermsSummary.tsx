import type { FunctionComponent, ReactNode } from 'react';
import { Link } from '@rbx/foundation-ui';
import { useTranslation } from '@rbx/intl';
import { Grid, Typography } from '@rbx/ui';
import useTranslationWrapper from '@modules/analytics-translations/useTranslationWrapper';
import { translationKey } from '@modules/analytics-translations/wrapperFunctions';
import { Flex } from '@modules/miscellaneous/components/Flex';
import { TranslationNamespace } from '@modules/miscellaneous/localization';
import { ROBLOX_TERMS_OF_USE_HREF } from '../urls';

interface LicenseTerm {
  key: string;
  content: ReactNode;
  isNested?: boolean;
}

interface LicenseTermsSummaryProps {
  layout?: 'modal' | 'reviewTermsStep';
  contentClassName?: string;
}

const LicenseTermsSummary: FunctionComponent<LicenseTermsSummaryProps> = ({
  layout = 'reviewTermsStep',
  contentClassName,
}) => {
  const translation = useTranslation();
  const { translate } = translation;
  const { tPendingHtmlTranslation } = useTranslationWrapper(translation);
  const termTags = [
    {
      opening: 'boldStart',
      closing: 'boldEnd',
      content(chunks: ReactNode) {
        return <b>{chunks}</b>;
      },
    },
  ];

  const introduction = tPendingHtmlTranslation(
    'These License Terms apply when you apply for or accept a license to use a rights holder’s intellectual property offered via License Manager. Roblox grants each license to you. Your license consists of these License Terms and the license details shown in License Manager, such as the licensed IP, duration, revenue share rate, and the rights holder’s Content Standards and Brand Guidelines (together, your “License”). These License Terms use some terms defined in {termsLinkStart}Roblox Terms{termsLinkEnd}, which you already agreed to and continue to apply.',
    'Introduction to the license terms shown when a creator applies for or accepts a license through License Manager. {termsLinkStart} and {termsLinkEnd} wrap a link to the Roblox Terms.',
    translationKey('Description.LicenseTermsV2Intro', TranslationNamespace.Licenses),
    [
      {
        opening: 'termsLinkStart',
        closing: 'termsLinkEnd',
        content(chunks: ReactNode) {
          return (
            <Link
              href={ROBLOX_TERMS_OF_USE_HREF}
              target='_blank'
              variant='Inline'
              underline='always'
              className='[font:inherit] [letter-spacing:inherit]'>
              {chunks}
            </Link>
          );
        },
      },
    ],
  );
  const terms: LicenseTerm[] = [
    {
      key: 'yourLicense',
      content: tPendingHtmlTranslation(
        '{boldStart}Your License.{boldEnd} Subject to your compliance with the License and the Roblox Terms, Roblox grants you a limited, non-exclusive, non-transferable, revocable license as follows:',
        'The main license grant shown to creators applying for or accepting a license. {boldStart} and {boldEnd} wrap the section heading.',
        translationKey('Label.TermsV2YourLicense', TranslationNamespace.Licenses),
        termTags,
      ),
    },
    {
      key: 'scope',
      isNested: true,
      content: tPendingHtmlTranslation(
        '{boldStart}Scope.{boldEnd} The license covers the intellectual property identified in your License (the “Licensed IP”), only as used in the specific UGC identified in your License (the “Licensed Content”). It applies only for the content type and duration in your License, and only on the Roblox platform unless your License says otherwise. Your License takes effect when you accept the rights holder’s offer or the rights holder accepts your application, as applicable. Until your License takes effect, you may use the Licensed IP only to create mockups for your application to the rights holder.',
        'Scope of the license granted to a creator, including when it takes effect. {boldStart} and {boldEnd} wrap the section heading.',
        translationKey('Label.TermsV2Scope', TranslationNamespace.Licenses),
        termTags,
      ),
    },
    {
      key: 'cancellations',
      isNested: true,
      content: tPendingHtmlTranslation(
        '{boldStart}Cancellations.{boldEnd} You may be able to cancel a pending request as License Manager allows. If the request is accepted and you do not cancel within the cancellation window, then you will be subject to the License Terms, including any applicable revenue share.',
        'Cancellation terms for a pending creator license request. {boldStart} and {boldEnd} wrap the section heading.',
        translationKey('Label.TermsV2Cancellations', TranslationNamespace.Licenses),
        termTags,
      ),
    },
    {
      key: 'revenueShare',
      content: tPendingHtmlTranslation(
        '{boldStart}Revenue Share.{boldEnd} In exchange for your License, you agree that Roblox will pay the rights holder a share of the Creator Payments you would otherwise receive for the Licensed Content, at the rate shown in your License. Where applicable, this includes Creator Payments from resales. The revenue share applies while your License is in effect and until the Licensed IP is fully removed from the Licensed Content, as described in the License Manager documentation.',
        'Revenue share terms for creators applying for or accepting a license. {boldStart} and {boldEnd} wrap the section heading.',
        translationKey('Label.TermsV2RevenueShare', TranslationNamespace.Licenses),
        termTags,
      ),
    },
    {
      key: 'contentStandards',
      content: tPendingHtmlTranslation(
        '{boldStart}Content Standards.{boldEnd} You must comply with the Content Standards and Brand Guidelines in your License. If you receive a notice of a violation, including through your Roblox Inbox and email, you must fix it within the time stated in the notice. If you don’t, your License may be terminated.',
        'Content standards obligations for creators applying for or accepting a license. {boldStart} and {boldEnd} wrap the section heading.',
        translationKey('Label.TermsV2ContentStandards', TranslationNamespace.Licenses),
        termTags,
      ),
    },
    {
      key: 'informationSharing',
      content: tPendingHtmlTranslation(
        '{boldStart}Information Sharing.{boldEnd} Roblox may share information about the Licensed Content, including performance data, with the rights holder.',
        'Information sharing terms for creators applying for or accepting a license. {boldStart} and {boldEnd} wrap the section heading.',
        translationKey('Label.TermsV2InformationSharing', TranslationNamespace.Licenses),
        termTags,
      ),
    },
    {
      key: 'endingYourLicense',
      content: tPendingHtmlTranslation(
        '{boldStart}Ending Your License.{boldEnd} Your License ends when its duration expires, or when Roblox or the rights holder terminates it where appropriate. Roblox may also suspend or terminate your License if you violate your License or the Roblox Terms, or as needed to comply with law. When your License ends, you must remove the Licensed IP from the Licensed Content, or stop sales if it can’t be removed, provided that you may continue to use Licensed IP solely to maintain any already-sold Licensed Content.',
        'Terms explaining when a creator license ends and the creator’s resulting obligations. {boldStart} and {boldEnd} wrap the section heading.',
        translationKey('Label.TermsV2EndingYourLicense', TranslationNamespace.Licenses),
        termTags,
      ),
    },
    {
      key: 'noGuarantee',
      content: tPendingHtmlTranslation(
        '{boldStart}No Guarantee.{boldEnd} Roblox makes no promises about the Licensed IP, including the rights holder’s rights in it or any action a rights holder may take. To the extent the law allows, the Licensed IP is provided “as is.”',
        'Disclaimer about the licensed intellectual property shown to creators. {boldStart} and {boldEnd} wrap the section heading.',
        translationKey('Label.TermsV2NoGuarantee', TranslationNamespace.Licenses),
        termTags,
      ),
    },
    {
      key: 'licensedIp',
      content: tPendingHtmlTranslation(
        '{boldStart}Licensed IP.{boldEnd} Licensed IP is the applicable rights holder’s property. The rights holder retains all rights in the Licensed IP. All goodwill from your use of the Licensed IP goes to the rights holder.',
        'Ownership terms for licensed intellectual property shown to creators. {boldStart} and {boldEnd} wrap the section heading.',
        translationKey('Label.TermsV2LicensedIp', TranslationNamespace.Licenses),
        termTags,
      ),
    },
  ];

  const introductionContent = (
    <Typography variant='body2' className={contentClassName}>
      {introduction}
    </Typography>
  );
  const summaryContent = (
    <Typography variant={layout === 'modal' ? 'body2' : 'h6'} className={contentClassName}>
      {translate('Description.SummaryOfTerms')}
    </Typography>
  );

  if (layout === 'modal') {
    return (
      <>
        {introductionContent}
        <Flex flexDirection='column' gap={8}>
          {terms.map(({ key, content, isNested }) => (
            <div key={key} className={isNested ? 'padding-left-medium' : undefined}>
              <Typography variant='body2' className={contentClassName}>
                {content}
              </Typography>
            </div>
          ))}
        </Flex>
      </>
    );
  }

  return (
    <>
      <Grid item width='auto'>
        {summaryContent}
      </Grid>
      <Grid item width='50%'>
        {introductionContent}
      </Grid>
      <Grid
        item
        container
        flexDirection='column'
        alignItems='left'
        spacing={1}
        paddingBottom={3}
        width='50%'>
        {terms.map(({ key, content, isNested }) => (
          <Grid item key={key}>
            <div className={isNested ? 'padding-left-medium' : undefined}>
              <Typography variant='body2' className={contentClassName}>
                {content}
              </Typography>
            </div>
          </Grid>
        ))}
      </Grid>
    </>
  );
};

export default LicenseTermsSummary;
