import { UniverseAudienceReachEnum } from '@rbx/client-core-content-api/v1';
import { PublishStatusVariant, type TPublicPublishStatusVariant } from '../status/PublishStatus';

export type TPublishReleaseType = 'PrivatePlaytest' | 'Public';

export type TAudience = 1 | 2 | 3 | 4;

const AUDIENCE_EDITOR: TAudience = 1;
const AUDIENCE_PLAYTEST: TAudience = 2;
// AUDIENCE 3 is friends/group members
const AUDIENCE_PUBLIC: TAudience = 4;

export function audiencesToReleaseType(
  audiences: readonly number[] | undefined,
): TPublishReleaseType | undefined {
  if (audiences?.includes(AUDIENCE_PUBLIC)) {
    return 'Public';
  }
  if (audiences?.includes(AUDIENCE_PLAYTEST)) {
    return 'PrivatePlaytest';
  }
  return undefined;
}

const publicStatusVariantByReach = {
  [UniverseAudienceReachEnum.AllAges]: PublishStatusVariant.PublicAllAges,
  [UniverseAudienceReachEnum.Ages5Plus]: PublishStatusVariant.PublicAges5Plus,
  [UniverseAudienceReachEnum.Ages9Plus]: PublishStatusVariant.PublicAges9Plus,
  [UniverseAudienceReachEnum.Ages13Plus]: PublishStatusVariant.PublicAges13Plus,
  [UniverseAudienceReachEnum.Ages16Plus]: PublishStatusVariant.PublicAges16Plus,
  [UniverseAudienceReachEnum.Ages16PlusAndTrustedFriends]:
    PublishStatusVariant.PublicAges16PlusAndTrustedFriends,
  [UniverseAudienceReachEnum.Ages17Plus]: PublishStatusVariant.PublicAges17Plus,
  [UniverseAudienceReachEnum.Ages18Plus]: PublishStatusVariant.PublicAges18Plus,
  [UniverseAudienceReachEnum.PersonalUse]: PublishStatusVariant.PublicAges16Plus,
  [UniverseAudienceReachEnum.Private]: PublishStatusVariant.PublicAges16Plus,
} as const satisfies Record<UniverseAudienceReachEnum, TPublicPublishStatusVariant>;

export function audienceReachToPublicStatusVariant(
  universeAudienceReach: UniverseAudienceReachEnum | undefined,
): TPublicPublishStatusVariant {
  if (!universeAudienceReach) {
    return PublishStatusVariant.PublicAges16Plus;
  }
  return publicStatusVariantByReach[universeAudienceReach];
}

export function releaseTypeToAudiences(releaseType: TPublishReleaseType): TAudience[] {
  switch (releaseType) {
    case 'Public':
      return [AUDIENCE_EDITOR, AUDIENCE_PUBLIC];
    case 'PrivatePlaytest':
      return [AUDIENCE_EDITOR, AUDIENCE_PLAYTEST];
    default:
      return [AUDIENCE_EDITOR];
  }
}
