import { useTranslation, withTranslation } from '@rbx/intl';
import useTranslationWrapper from '@modules/analytics-translations/useTranslationWrapper';
import { translationKey } from '@modules/analytics-translations/wrapperFunctions';
import { TranslationNamespace } from '@modules/miscellaneous/localization';
import ProcessReceiptCodeSnippet from './ProcessReceiptCodeSnippet';

interface CreatePlacementProcessReceiptStepProps {
  productIds: number[];
  showPwRRobuxRewards?: boolean;
}

const CreatePlacementProcessReceiptStep = ({
  productIds,
  showPwRRobuxRewards = false,
}: CreatePlacementProcessReceiptStepProps) => {
  const { translate } = useTranslationWrapper(useTranslation());

  return (
    <div className='flex flex-col gap-large'>
      <div className='flex flex-col gap-small padding-y-small'>
        <p className='text-body-large content-muted margin-none'>
          {translate(
            translationKey(
              'Description.ProcessReceipt',
              TranslationNamespace.ImmersiveAdsAnalytics,
            ),
          )}
        </p>
        {showPwRRobuxRewards && (
          <p className='text-body-large content-muted margin-none'>
            {translate(
              translationKey(
                'Description.ProcessReceiptRobuxRewards',
                TranslationNamespace.ImmersiveAdsAnalytics,
              ),
            )}
          </p>
        )}
      </div>
      <ProcessReceiptCodeSnippet productIds={productIds} />
    </div>
  );
};

export default withTranslation(CreatePlacementProcessReceiptStep, [
  TranslationNamespace.ImmersiveAdsAnalytics,
]);
