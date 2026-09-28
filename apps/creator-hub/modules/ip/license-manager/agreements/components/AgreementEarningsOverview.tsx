import { type FC, useMemo } from 'react';
import { Alert, Button, Icon, ProgressCircle } from '@rbx/foundation-ui';
import { Locale, useLocalization, useTranslation, withTranslation } from '@rbx/intl';
import { Typography } from '@rbx/ui';
import useTranslationWrapper from '@modules/analytics-translations/useTranslationWrapper';
import { translationKey } from '@modules/analytics-translations/wrapperFunctions';
import { TranslationNamespace } from '@modules/miscellaneous/localization';
import OverviewCard from '../../components/OverviewCard';
import { EXTERNAL_MY_TRANSACTIONS_HREF } from '../../urls';
import { useGetRevenueTargetEarningsByAgreement } from '../hooks/useGetRevenueTargetEarningsByAgreement';
import AgreementEarningsTable, {
  type AgreementEarningsAudience,
  isDisplayableRevenueTargetEarning,
} from './AgreementEarningsTable';

interface AgreementEarningsOverviewProps {
  agreementId: string;
  audience: AgreementEarningsAudience;
}

const AgreementEarningsOverview: FC<AgreementEarningsOverviewProps> = ({
  agreementId,
  audience,
}) => {
  const { translate } = useTranslation();
  const { tPendingTranslation } = useTranslationWrapper(useTranslation());
  const { locale } = useLocalization();
  const numberFormatter = useMemo(() => new Intl.NumberFormat(locale ?? Locale.English), [locale]);
  const earningsQuery = useGetRevenueTargetEarningsByAgreement(agreementId);

  const totalEarnings = useMemo(
    () =>
      (earningsQuery.data?.revenueTargetEarnings ?? [])
        .filter(isDisplayableRevenueTargetEarning)
        .reduce(
          (total, earning) =>
            total +
            (audience === 'iph'
              ? (earning.iphEarningsRobux ?? 0)
              : (earning.creatorEarningsRobux ?? 0)),
          0,
        ),
    [audience, earningsQuery.data],
  );

  const fundsHeading = tPendingTranslation(
    'Funds',
    'Heading for total funds earned from an agreement',
    translationKey('Heading.Funds', TranslationNamespace.AgreementsManager),
  );
  const earningsSubheading = tPendingTranslation(
    'Robux earned from agreement',
    'Description of earnings shown for an agreement',
    translationKey('Description.RobuxEarnedFromAgreement', TranslationNamespace.AgreementsManager),
  );

  if (earningsQuery.isPending) {
    return (
      <div className='flex justify-center padding-large'>
        <ProgressCircle
          variant='Indeterminate'
          ariaLabel={translate('Label.Loading')}
          size='Medium'
        />
      </div>
    );
  }

  if (earningsQuery.isError) {
    return (
      <Alert variant='Feedback' severity='Error' hasCloseAffordance={false}>
        {translate('Error.LoadingData')}
      </Alert>
    );
  }

  return (
    <section aria-labelledby='agreement-analytics-overview' className='flex flex-col gap-xlarge'>
      <Typography variant='h5' component='h2' id='agreement-analytics-overview'>
        {translate('Heading.Overview')}
      </Typography>

      {/* `OverviewCard` caps each card at 576px, so the full-width table has to match that
          combined width or its right edge overhangs the cards. */}
      <div className='flex flex-col gap-xxlarge max-width-[calc(576px*2+var(--gap-medium))]'>
        <div className='grid gap-medium [grid-template-columns:minmax(0,1fr)] medium:[grid-template-columns:repeat(2,minmax(0,576px))]'>
          <OverviewCard heading={fundsHeading} subheading={earningsSubheading}>
            <div className='inline-flex items-center gap-small text-heading-medium content-emphasis'>
              <Icon name='icon-filled-robux' size='Large' />
              <span>{numberFormatter.format(totalEarnings)}</span>
            </div>
          </OverviewCard>

          <OverviewCard heading={translate('Heading.Transactions')} subheading={earningsSubheading}>
            <Button
              as='a'
              href={EXTERNAL_MY_TRANSACTIONS_HREF()}
              target='_blank'
              rel='noreferrer'
              variant='Standard'
              size='Medium'
              className='width-fit'>
              {translate('Action.ViewTransactions')}
            </Button>
          </OverviewCard>
        </div>

        <AgreementEarningsTable agreementId={agreementId} audience={audience} />
      </div>
    </section>
  );
};

export default withTranslation(AgreementEarningsOverview, [TranslationNamespace.AgreementsManager]);
