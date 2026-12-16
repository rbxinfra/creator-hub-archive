import { useCallback, useState } from 'react';
import { Badge, Media } from '@rbx/foundation-ui';
import type { CampaignCreativePreview } from '@modules/clients/analytics/annotations/campaignCreatives';
import useRecordedCampaignAdsQuery from './useRecordedCampaignAdsQuery';

const RecordedCampaignAds = ({
  campaignId,
  scope,
  fallback,
}: {
  campaignId: string;
  scope: string;
  fallback?: CampaignCreativePreview;
}) => {
  const result = useRecordedCampaignAdsQuery(scope, campaignId);
  const [failedImage, setFailedImage] = useState<string | null>(null);
  const preview = result.data ?? fallback;
  const images = preview?.imageUrls ?? [];
  const image = preview?.firstImageUrl === undefined ? images[0] : preview.firstImageUrl;
  const handleImageError = useCallback(() => setFailedImage(image ?? null), [image]);
  const additionalCount = Math.max((preview?.creativeCount ?? images.length) - 1, 0);
  if (result.isError || !image || image === failedImage) {
    return null;
  }
  return (
    <div className='relative height-1200 aspect-16-9' data-testid='recorded-ad-preview'>
      <Media aspectRatio='16:9' src={image} alt='' onError={handleImageError} />
      {additionalCount > 0 && (
        <Badge
          className='absolute bottom-[0px] right-[0px]'
          size='XSmall'
          variant='OverMedia'
          label={`+${additionalCount}`}
        />
      )}
    </div>
  );
};

export default RecordedCampaignAds;
