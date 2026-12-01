import type { FunctionComponent } from 'react';
import { useTranslation } from '@rbx/intl';
import { Typography } from '@rbx/ui';
import useTranslationWrapper from '@modules/analytics-translations/useTranslationWrapper';
import { translationKey } from '@modules/analytics-translations/wrapperFunctions';
import type { CreatorType } from '@modules/miscellaneous/common';
import { TranslationNamespace } from '@modules/miscellaneous/localization';
import CellError from '../../../components/error/CellError';
import CreatorName from '../../components/CreatorName';
import { getCreatorDisplayName } from '../../utils/creatorName';

interface MarketplaceAgreementAssetCountProps {
  assetCount?: number;
  creatorName?: string;
  creatorType?: CreatorType;
  hasVerifiedBadge?: boolean;
  isError: boolean;
}

const MarketplaceAgreementAssetCount: FunctionComponent<MarketplaceAgreementAssetCountProps> = ({
  assetCount,
  creatorName,
  creatorType,
  hasVerifiedBadge,
  isError,
}) => {
  const translation = useTranslation();
  const { tPendingTranslation } = useTranslationWrapper(translation);

  if (isError) {
    return <CellError />;
  }

  if (assetCount == null) {
    return (
      <Typography variant='body2' color='primary'>
        {translation.translate('Label.NotApplicable')}
      </Typography>
    );
  }

  const label =
    assetCount === 1
      ? tPendingTranslation(
          '1 asset',
          'Label shown in Creator and rights holder agreement tables when a Marketplace sales license agreement has exactly one associated asset',
          translationKey(
            'Label.MarketplaceAgreementAssetCountSingular',
            TranslationNamespace.AgreementsManager,
          ),
        )
      : tPendingTranslation(
          '{count} assets',
          'Label shown in Creator and rights holder agreement tables showing the number of assets associated with a Marketplace sales license agreement',
          translationKey(
            'Label.MarketplaceAgreementAssetCount',
            TranslationNamespace.AgreementsManager,
          ),
          { count: assetCount.toString() },
        );

  return (
    <div>
      <Typography variant='body2' color='primary' component='div'>
        {label}
      </Typography>
      {creatorName && (
        <Typography variant='body2' color='secondary' component='div'>
          <CreatorName
            name={getCreatorDisplayName(creatorType, creatorName)}
            hasVerifiedBadge={hasVerifiedBadge}
          />
        </Typography>
      )}
    </div>
  );
};

export default MarketplaceAgreementAssetCount;
