import type { FunctionComponent } from 'react';
import { numberFormatter } from '@rbx/core';
import { Icon } from '@rbx/foundation-ui';
import { useLocalization, useTranslation, withTranslation } from '@rbx/intl';
import useTranslationWrapper from '@modules/analytics-translations/useTranslationWrapper';
import { translationKey } from '@modules/analytics-translations/wrapperFunctions';
import { TranslationNamespace } from '@modules/miscellaneous/localization';
import type { DevexWithholdingEstimate } from '../utils/devexWithholding';

const BASIS_POINTS_PER_PERCENT = 100;

export type CashOutWithholdingEstimate = Omit<DevexWithholdingEstimate, 'userId'>;

const CashOutTaxWithholding: FunctionComponent<{
  estimate: CashOutWithholdingEstimate;
  isTreatyEligible?: boolean;
}> = ({ estimate, isTreatyEligible = false }) => {
  const { locale } = useLocalization();
  const { tPendingTranslation } = useTranslationWrapper(useTranslation());
  const withholdingRate = new Intl.NumberFormat(locale ?? undefined, {
    maximumFractionDigits: 2,
  }).format(estimate.withholdingRateBps / BASIS_POINTS_PER_PERCENT);
  // Show zero withholding as a deduction too (-$0.00).
  const deduction = String(numberFormatter(-Math.abs(estimate.withheldAmountUsd), 'currency'));
  const taxInformationColor = isTreatyEligible ? 'content-system-warning' : 'content-muted';

  return (
    <div className='flex items-start justify-between gap-small width-full'>
      <div className='min-width-0'>
        <div className='text-title-medium content-emphasis'>
          {tPendingTranslation(
            'U.S. tax withholding',
            'Title for displaying how much how a DevEx cash out will be withheld for US taxes',
            translationKey('Description.USTaxWithholding', TranslationNamespace.DevEx),
          )}
        </div>
        <div className={`text-caption-medium ${taxInformationColor}`}>
          {estimate.basis === 'US_SOURCE'
            ? tPendingTranslation(
                '{withholdingRate}% of U.S. source',
                "withholdingRate is the amount that will be withheld for a user's DevEx cash out based on their submitted tax info",
                translationKey('Description.TaxWithholdingAmount', TranslationNamespace.DevEx),
                { withholdingRate },
              )
            : tPendingTranslation(
                '{rate}% of all earnings',
                'Tax withholding rate applied on all earnings; {rate} is a percentage.',
                translationKey(
                  'Taxes.Card.WithholdingRate.DeterminedAllEarningsValue',
                  TranslationNamespace.TaxDocumentation,
                ),
                { rate: withholdingRate },
              )}
        </div>
        <div className='flex items-start gap-xsmall text-caption-medium content-muted'>
          <Icon name='icon-regular-circle-i' size='Small' className='shrink-0' />
          <span className={taxInformationColor}>
            {tPendingTranslation(
              'This is based on your current tax information.',
              'A subtitle on the displayed withheld amount explaining where this comes from.',
              translationKey('Description.CurrentTaxInfo', TranslationNamespace.DevEx),
            )}
          </span>
        </div>
      </div>
      <div className='text-title-small content-emphasis text-no-wrap shrink-0'>{deduction}</div>
    </div>
  );
};

export default withTranslation(CashOutTaxWithholding, [
  TranslationNamespace.DevEx,
  TranslationNamespace.TaxDocumentation,
]);
