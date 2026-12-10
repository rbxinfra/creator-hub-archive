import type { RobloxApiDevelopAssetCreatorTypeEnum } from '@rbx/client-develop/v1';
import AssetCreator from '../common/enums/AssetCreator';
import Creator from '../common/enums/Creator';

/**
 * Typed against the generated enum so a new develop API creator type fails to compile here,
 * rather than being silently dropped, when `@rbx/client-develop` is bumped.
 */
const DEVELOP_CREATOR_TYPE_TO_ASSET_CREATOR: Record<
  RobloxApiDevelopAssetCreatorTypeEnum,
  AssetCreator
> = {
  User: AssetCreator.User,
  Group: AssetCreator.Group,
  Experience: AssetCreator.Experience,
};

const isDevelopCreatorType = (type: string): type is RobloxApiDevelopAssetCreatorTypeEnum =>
  Object.hasOwn(DEVELOP_CREATOR_TYPE_TO_ASSET_CREATOR, type);

/** Parses an asset owner's type as the develop API reports it. Unknown types return undefined. */
export const parseAssetCreator = (type: string | null | undefined): AssetCreator | undefined => {
  if (!type || !isDevelopCreatorType(type)) {
    return undefined;
  }
  return DEVELOP_CREATOR_TYPE_TO_ASSET_CREATOR[type];
};

/**
 * Converts an asset owner to the account it belongs to, for code that acts as that account
 * (store, monetization, group APIs). Experience owners are not accounts, so they return undefined.
 */
export const toCreator = (type: AssetCreator): Creator | undefined => {
  switch (type) {
    case AssetCreator.User:
      return Creator.User;
    case AssetCreator.Group:
      return Creator.Group;
    case AssetCreator.Experience:
      return undefined;
    default: {
      const unhandled: never = type;
      return unhandled;
    }
  }
};
