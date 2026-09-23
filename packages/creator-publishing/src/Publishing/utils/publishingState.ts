import type { UniverseAudienceReachEnum } from '@rbx/client-core-content-api/v1';
import {
  PublishStatusVariant,
  type TPublicPublishStatusVariant,
  type TPublishStatusVariant,
} from '../status/PublishStatus';
import type { TPublishReleaseType } from './audienceUtils';

export const getPublicStatusVariant = (
  universeAudienceReach: UniverseAudienceReachEnum | undefined,
): TPublicPublishStatusVariant =>
  universeAudienceReach === 'AllAges'
    ? PublishStatusVariant.PublicAllAges
    : PublishStatusVariant.PublicAges16Plus;

export const getPublishStatusVariant = (
  releaseType: TPublishReleaseType | undefined,
  hasPlaytesters: boolean,
  publicStatusVariant: TPublicPublishStatusVariant,
): TPublishStatusVariant => {
  if (releaseType === 'Public') {
    return publicStatusVariant;
  }
  return hasPlaytesters
    ? PublishStatusVariant.PrivatePlaytesters
    : PublishStatusVariant.PrivateNoPlaytesters;
};
