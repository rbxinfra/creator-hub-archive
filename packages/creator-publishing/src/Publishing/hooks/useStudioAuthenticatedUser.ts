import { useQuery } from '@tanstack/react-query';
import { getAuthenticatedUserQueryOptions } from '../../queries/usersQueries';
import { PublishingPlatform, type TPublishingPlatform } from '../../telemetry/publishingEvents';

const useStudioAuthenticatedUser = (platform: TPublishingPlatform) =>
  useQuery({
    ...getAuthenticatedUserQueryOptions(),
    enabled: platform === PublishingPlatform.Studio,
  });

export default useStudioAuthenticatedUser;
