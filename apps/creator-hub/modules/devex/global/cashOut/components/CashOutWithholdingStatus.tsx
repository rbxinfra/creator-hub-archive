import type { FunctionComponent } from 'react';
import { Button, ProgressCircle } from '@rbx/foundation-ui';
import { useTranslation, withTranslation } from '@rbx/intl';
import useTranslationWrapper from '@modules/analytics-translations/useTranslationWrapper';
import { translationKey } from '@modules/analytics-translations/wrapperFunctions';
import { TranslationNamespace } from '@modules/miscellaneous/localization';

const CashOutWithholdingStatus: FunctionComponent<{
  isLoading: boolean;
  onRetry?: () => void;
}> = ({ isLoading, onRetry }) => {
  const translation = useTranslation();
  const { translateWithNamespace } = translation;
  const { tPendingTranslation } = useTranslationWrapper(translation);

  const retryLabel = translateWithNamespace(
    TranslationNamespace.TaxDocumentation,
    'Taxes.Action.TryAgain',
  );

  return (
    <div className='flex flex-col gap-xsmall width-full'>
      <div className='flex items-center justify-between gap-small width-full'>
        <div className='text-title-medium content-emphasis min-width-0'>
          {tPendingTranslation(
            'U.S. tax withholding',
            'Title for displaying how much how a DevEx cash out will be withheld for US taxes',
            translationKey('Description.USTaxWithholding', TranslationNamespace.DevEx),
          )}
        </div>
        {isLoading ? (
          <ProgressCircle
            size='Small'
            variant='Indeterminate'
            ariaLabel={translateWithNamespace(
              TranslationNamespace.TaxDocumentation,
              'Taxes.Description.LoadingTaxInformation',
            )}
          />
        ) : (
          <Button
            type='button'
            size='Small'
            variant='Utility'
            className='shrink-0 text-no-wrap'
            onClick={onRetry}>
            {retryLabel}
          </Button>
        )}
      </div>
      {!isLoading && (
        <div role='alert' className='text-caption-medium content-muted'>
          {translateWithNamespace(
            TranslationNamespace.TaxDocumentation,
            'Taxes.Error.LoadTaxInformation',
          )}
        </div>
      )}
    </div>
  );
};

export default withTranslation(CashOutWithholdingStatus, [
  TranslationNamespace.DevEx,
  TranslationNamespace.TaxDocumentation,
]);
