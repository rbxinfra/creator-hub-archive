import type { FunctionComponent } from 'react';
import { useTranslation } from '@rbx/intl';
import { Typography } from '@rbx/ui';
import useTranslationWrapper from '@modules/analytics-translations/useTranslationWrapper';
import { translationKey } from '@modules/analytics-translations/wrapperFunctions';
import { TranslationNamespace } from '@modules/miscellaneous/localization';
import CellError from '../../../components/error/CellError';

interface MarketplaceAgreementAssetCountProps {
  assetCount?: number;
  maxAssetCount?: number;
  isError: boolean;
}

const MarketplaceAgreementAssetCount: FunctionComponent<MarketplaceAgreementAssetCountProps> = ({
  assetCount,
  maxAssetCount,
  isError,
}) => {
  const translation = useTranslation();
  const { tPendingTranslation } = useTranslationWrapper(translation);

  if (isError) {
    return <CellError />;
  }

  if (assetCount == null || maxAssetCount == null) {
    return (
      <Typography variant='body2' color='primary'>
        {translation.translate('Label.NotApplicable')}
      </Typography>
    );
  }

  const label = tPendingTranslation(
    '{currentNumber} / {maxNumber} assets',
    'Label shown in Creator and rights holder agreement tables showing the current and maximum number of assets associated with a Marketplace sales license agreement',
    translationKey(
      'Label.MarketplaceAgreementAssetCountWithLimit',
      TranslationNamespace.AgreementsManager,
    ),
    {
      currentNumber: assetCount.toString(),
      maxNumber: maxAssetCount.toString(),
    },
  );

  return (
    <Typography variant='body2' color='primary'>
      {label}
    </Typography>
  );
};

export default MarketplaceAgreementAssetCount;
