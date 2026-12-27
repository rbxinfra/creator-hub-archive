import {
  PublishStatusVariant,
  type TPublicPublishStatusVariant,
  type TPublishStatusVariant,
} from '../status/PublishStatus';
import { audienceReachToPublicStatusVariant, type TPublishReleaseType } from './audienceUtils';

export const getPublicStatusVariant = audienceReachToPublicStatusVariant;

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
