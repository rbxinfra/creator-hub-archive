import { useQuery } from '@tanstack/react-query';
import { getHomepageThumbnails } from './thumbnailPersonalizationRequests';

/** Checks upload presence without fetching the images or polling their moderation status. */
const useHasHomepageThumbnailsQuery = (universeId?: number) =>
  useQuery({
    queryKey: ['thumbnailPersonalizationApi-hasHomepageThumbnails', universeId],
    queryFn: async () => {
      if (!universeId) {
        return false;
      }

      const { homepageThumbnails } = await getHomepageThumbnails(universeId, undefined, 1);
      return homepageThumbnails.length > 0;
    },
    enabled: Boolean(universeId),
  });

export default useHasHomepageThumbnailsQuery;
