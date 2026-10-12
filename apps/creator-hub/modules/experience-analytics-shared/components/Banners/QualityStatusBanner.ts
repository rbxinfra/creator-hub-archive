import { useGetUniverseQualityStatus } from '@modules/react-query/contentQuality/contentQualityQueries';
import { useUniverseResource } from '../../hooks/useChartResourceProvider';

export const useIsQualityStatusBannerOn = () => {
  const { id: universeId } = useUniverseResource();
  const { data } = useGetUniverseQualityStatus(universeId);

  return data?.isContentQualityCompliant === false;
};
