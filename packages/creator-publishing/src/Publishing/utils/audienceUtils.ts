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

const ALL_AGES_REACH = new Set<UniverseAudienceReachEnum>([
  UniverseAudienceReachEnum.AllAges,
  UniverseAudienceReachEnum.Ages5Plus,
  UniverseAudienceReachEnum.Ages9Plus,
  UniverseAudienceReachEnum.Ages13Plus,
]);

export function audienceReachToPublicStatusVariant(
  universeAudienceReach: UniverseAudienceReachEnum | undefined,
): TPublicPublishStatusVariant {
  if (universeAudienceReach && ALL_AGES_REACH.has(universeAudienceReach)) {
    return PublishStatusVariant.PublicAllAges;
  }
  return PublishStatusVariant.PublicAges16Plus;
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
