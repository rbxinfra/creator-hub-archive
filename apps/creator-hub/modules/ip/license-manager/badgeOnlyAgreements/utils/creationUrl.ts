import { RobloxCatalogApiMultigetItemDetailsRequestItemItemTypeEnum as CatalogItemType } from '@rbx/client-catalog/v1';
import { BadgeContentType } from '@rbx/client-content-licensing-api/v1';
import { ThumbnailTypes } from '@rbx/thumbnails';
import catalogClient from '@modules/clients/catalog';
import developClient from '@modules/clients/develop';
import gamesClient from '@modules/clients/games';
import { Audience } from '@modules/creations/common/audiences';
import { getCreatorDisplayName, normalizeCreatorType } from '../../utils/creatorName';
import { getUniverseIdFromExperienceInput } from '../../utils/experienceUrl';

/** A universe or collectible a badge-only agreement can cover, with what to show for it. */
export interface Creation {
  contentType: BadgeContentType;
  /** Universe ID, or the collectible item ID for avatar items. */
  contentId: string;
  name: string;
  /** @username for a user, or the group name. */
  creatorDisplayName: string;
  thumbnailTargetId: number;
  thumbnailType: ThumbnailTypes;
}

/** Returned when the link points at a creation that isn't public, which agreements can't cover. */
export const CREATION_NOT_PUBLIC = 'CREATION_NOT_PUBLIC' as const;

export type CreationUrlResult = Creation | typeof CREATION_NOT_PUBLIC | null;

/** Marketplace item URLs, e.g. https://www.roblox.com/catalog/12345/Item-Name or /bundles/12345. */
const CATALOG_URL_REGEX =
  /^(https?:\/\/)?(www\.)?(sitetest\d\.)?roblox(labs)?\.com(\/[A-Za-z]{2}(?:-[A-Za-z0-9]{2,3})?)?\/(catalog|bundles)\/(\d+)/;

export interface CatalogItemReference {
  itemType: CatalogItemType;
  id: number;
}

export const parseCatalogUrl = (input: string): CatalogItemReference | undefined => {
  const match = input.trim().match(CATALOG_URL_REGEX);
  if (!match) {
    return undefined;
  }
  const segment = match[7];
  const id = Number(segment);
  if (!Number.isSafeInteger(id) || id <= 0 || String(id) !== segment) {
    return undefined;
  }
  return {
    itemType: match[6] === 'bundles' ? CatalogItemType.NUMBER_2 : CatalogItemType.NUMBER_1,
    id,
  };
};

const resolveCollectible = async ({
  itemType,
  id,
}: CatalogItemReference): Promise<CreationUrlResult> => {
  const response = await catalogClient.postItemDetails([{ itemType, id }]);
  const item = response.data?.[0];
  // The catalog only returns items that are public.
  if (!item) {
    return CREATION_NOT_PUBLIC;
  }
  if (!item.collectibleItemId) {
    return null;
  }
  return {
    contentType: BadgeContentType.Collectible,
    contentId: item.collectibleItemId,
    name: item.name ?? '',
    creatorDisplayName: getCreatorDisplayName(
      normalizeCreatorType(item.creatorType),
      item.creatorName ?? '',
    ),
    thumbnailTargetId: id,
    thumbnailType:
      itemType === CatalogItemType.NUMBER_2
        ? ThumbnailTypes.bundleThumbnail
        : ThumbnailTypes.assetThumbnail,
  };
};

type UniverseDetails = NonNullable<
  Awaited<ReturnType<typeof developClient.getUniversesDetails>>['data']
>[number];

/** Keep in sync with `useExperiencePrivacyCheck`, which applies the same rule to experience links. */
const isUniversePublic = (details: UniverseDetails, audiencesReplacementOn: boolean): boolean => {
  if (details.isArchived === true) {
    return false;
  }
  return audiencesReplacementOn
    ? (details.audiences?.includes(Audience.Public) ?? false)
    : details.privacyType === 'Public' && details.isActive !== false;
};

const resolveExperience = async (
  input: string,
  audiencesReplacementOn: boolean,
): Promise<CreationUrlResult> => {
  const universeId = await getUniverseIdFromExperienceInput(input);
  if (!universeId) {
    return null;
  }
  const [detailsResponse, gamesResponse] = await Promise.all([
    developClient.getUniversesDetails([universeId]),
    gamesClient.getDetails([universeId]),
  ]);
  const details = detailsResponse.data?.[0];
  const game = gamesResponse.data?.[0];
  if (!details || !game) {
    return null;
  }
  // The games API answers for an experience that isn't public with a placeholder whose id is 0.
  if (!isUniversePublic(details, audiencesReplacementOn) || game.id !== universeId) {
    return CREATION_NOT_PUBLIC;
  }
  return {
    contentType: BadgeContentType.Universe,
    contentId: universeId.toString(),
    name: game.name ?? '',
    creatorDisplayName: getCreatorDisplayName(
      normalizeCreatorType(game.creator?.type),
      game.creator?.name ?? '',
    ),
    thumbnailTargetId: universeId,
    thumbnailType: ThumbnailTypes.gameIcon,
  };
};

/**
 * Resolves an experience URL or root place ID, or a Marketplace item URL, to the creation it
 * points at.
 *
 * - Null when the input matches neither, the place has no universe or its lookup fails, the
 *   experience has no details, or the Marketplace item isn't a collectible.
 * - {@link CREATION_NOT_PUBLIC} when the experience is private, archived, or a draft, or the
 *   Marketplace item isn't public.
 * - Throws when the catalog, games, or develop lookup fails, so callers can ask to try again.
 */
export const resolveCreationUrl = async (
  input: string,
  audiencesReplacementOn: boolean,
): Promise<CreationUrlResult> => {
  const catalogItem = parseCatalogUrl(input);
  return catalogItem
    ? resolveCollectible(catalogItem)
    : resolveExperience(input, audiencesReplacementOn);
};
