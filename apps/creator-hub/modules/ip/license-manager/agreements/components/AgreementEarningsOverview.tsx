import { type FC, useMemo } from 'react';
import { Alert, Button, Icon, ProgressCircle } from '@rbx/foundation-ui';
import { Locale, useLocalization, useTranslation, withTranslation } from '@rbx/intl';
import useTranslationWrapper from '@modules/analytics-translations/useTranslationWrapper';
import { translationKey } from '@modules/analytics-translations/wrapperFunctions';
import { TranslationNamespace } from '@modules/miscellaneous/localization';
import { EXTERNAL_MY_TRANSACTIONS_HREF } from '../../urls';
import useGetRevenueTargetEarningsByAgreement from '../hooks/useGetRevenueTargetEarningsByAgreement';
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
    <section aria-labelledby='agreement-analytics-overview' className='flex flex-col gap-large'>
      <h2 id='agreement-analytics-overview' className='text-heading-small content-emphasis'>
        {translate('Heading.Overview')}
      </h2>

      <div className='flex flex-col gap-xxlarge'>
        <div className='grid gap-medium [grid-template-columns:repeat(auto-fit,minmax(min(100%,280px),1fr))]'>
          <div className='flex flex-col gap-small padding-large bg-shift-100 radius-medium'>
            <div>
              <h3 className='text-heading-small content-emphasis'>{fundsHeading}</h3>
              <p className='text-body-small content-default'>{earningsSubheading}</p>
            </div>
            <div className='inline-flex items-center gap-small text-heading-large content-emphasis'>
              <Icon name='icon-filled-robux' size='Medium' />
              <span>{numberFormatter.format(totalEarnings)}</span>
            </div>
          </div>

          <div className='flex flex-col items-start gap-small padding-large bg-shift-100 radius-medium'>
            <div>
              <h3 className='text-heading-small content-emphasis'>
                {translate('Heading.Transactions')}
              </h3>
              <p className='text-body-small content-default'>{earningsSubheading}</p>
            </div>
            <Button
              as='a'
              href={EXTERNAL_MY_TRANSACTIONS_HREF()}
              target='_blank'
              rel='noreferrer'
              variant='Emphasis'
              size='Small'>
              {translate('Action.ViewTransactions')}
            </Button>
          </div>
        </div>

        <AgreementEarningsTable agreementId={agreementId} audience={audience} />
      </div>
    </section>
  );
};

export default withTranslation(AgreementEarningsOverview, [TranslationNamespace.AgreementsManager]);
