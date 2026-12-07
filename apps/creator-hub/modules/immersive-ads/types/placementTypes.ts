import type { ParsedUrlQuery } from 'node:querystring';
import {
  PlacementRewardStatusEnum,
  PlacementStatusEnum,
  type Placement as ApiPlacement,
  type PlacementReward as ApiPlacementReward,
} from '@rbx/client-developer-ads-stats-api/v1';
export { PlacementStatusEnum as PlacementStatus } from '@rbx/client-developer-ads-stats-api/v1';
export { PlacementRewardStatusEnum } from '@rbx/client-developer-ads-stats-api/v1';

export enum PlacementType {
  Unspecified = 0,
  RewardedVideo = 1,
  PlayWithReward = 2,
  AdPlacement = 4,
}

export const SHOW_MANAGE_TOOLTIP_QUERY_PARAM = 'showManageTooltip';

export const CREATE_PLACEMENT_TYPE_QUERY_PARAM = 'type';
export const IN_GAME_TEMPLATE_QUERY_VALUE = 'template';

/** Sent by Studio when it links out to create a placement, and echoed back on Open in Studio. */
export interface StudioReferrer {
  placeId: number;
  referrerId: string;
}

const STUDIO_PLACE_ID_PATTERN = /^[1-9]\d*$/;
// Echoed into the Studio protocol URL, whose `key:value` pairs are joined with `+`.
const STUDIO_REFERRER_ID_PATTERN = /^[\w-]{1,64}$/;

export const getStudioReferrer = (query: ParsedUrlQuery): StudioReferrer | undefined => {
  const { placeId, referrerId } = query;
  if (
    typeof placeId !== 'string' ||
    typeof referrerId !== 'string' ||
    !STUDIO_PLACE_ID_PATTERN.test(placeId) ||
    !STUDIO_REFERRER_ID_PATTERN.test(referrerId)
  ) {
    return undefined;
  }
  return { placeId: Number(placeId), referrerId };
};

/** The edit placement route's dynamic segment, linked to from Creator Hub and Studio. */
export const EDIT_PLACEMENT_ID_QUERY_PARAM = 'placementId';

const PLACEMENT_ID_PATTERN = /^[1-9]\d*$/;

/** `undefined` when the link has no placement ID, `null` when it has one that isn't valid. */
export const getEditPlacementId = (query: ParsedUrlQuery): number | null | undefined => {
  const placementId = query[EDIT_PLACEMENT_ID_QUERY_PARAM];
  if (placementId === undefined) {
    return undefined;
  }
  return typeof placementId === 'string' && PLACEMENT_ID_PATTERN.test(placementId)
    ? Number(placementId)
    : null;
};

export const MAX_PLACEMENT_NAME_LENGTH = 40;
export const placementNameSpecialCharacters = ['&', '<', '>', '"', "'"];
const placementNameSpecialCharactersRegex = new RegExp(
  `[${placementNameSpecialCharacters.join('')}]`,
);
export const hasPlacementNameSpecialCharacters = (input: string) =>
  placementNameSpecialCharactersRegex.test(input);

export interface PlacementReward {
  productId: number;
  name: string;
  imageAssetId?: number;
  status: PlacementRewardStatusEnum;
}

/** A reward in test access mode, including one flagged for an unapproved image. */
export const isTestModeRewardStatus = (status?: PlacementRewardStatusEnum): boolean =>
  status === PlacementRewardStatusEnum.REWARD_STATUS_TEST ||
  status === PlacementRewardStatusEnum.REWARD_STATUS_TEST_INVALID_IMAGE;

// Active and test-mode products keep Robux off a placement that has no active products, while draft
// and inactive ones don't. Matches `hasDeveloperProductRewards` in ads-serving-api.
export const hasDeveloperProductRewards = (rewards: { status?: PlacementRewardStatusEnum }[]) =>
  rewards.some(
    (reward) =>
      reward.status === PlacementRewardStatusEnum.REWARD_STATUS_ACTIVE ||
      isTestModeRewardStatus(reward.status),
  );

export interface PlacementFrequencyCapSettings {
  frequencyCapLimit?: number;
  frequencyCapWindowMinutes?: number;
}

export interface Placement {
  id: number;
  type: PlacementType;
  name: string;
  universeId: number;
  defaultPlacement: boolean;
  createdTimestampMs: number;
  updatedTimestampMs: number;
  status: PlacementStatusEnum;
  rewards: PlacementReward[];
  excludeLikelyPayers?: boolean;
  frequencyCapSettings?: PlacementFrequencyCapSettings;
}

function normalizeRewards(apiRewards?: ApiPlacementReward[]): PlacementReward[] {
  if (!apiRewards) {
    return [];
  }
  return apiRewards.map((reward) => ({
    productId: reward.productId ?? 0,
    name: reward.rewardHydrationData?.productName ?? '',
    imageAssetId: reward.rewardHydrationData?.imageAssetId,
    status: reward.status ?? PlacementRewardStatusEnum.REWARD_STATUS_UNSPECIFIED,
  }));
}

function normalizePlacementType(type?: number): PlacementType {
  if (
    type === PlacementType.RewardedVideo ||
    type === PlacementType.PlayWithReward ||
    type === PlacementType.AdPlacement
  ) {
    return type;
  }
  return PlacementType.Unspecified;
}

export function normalizePlacements(apiPlacements: ApiPlacement[]): Placement[] {
  return apiPlacements.map((placement) => ({
    id: placement.id ?? 0,
    type: normalizePlacementType(placement.type),
    name: placement.name ?? '',
    universeId: placement.universeId ?? 0,
    defaultPlacement: placement.defaultPlacement ?? false,
    createdTimestampMs: placement.createdTimestampMs ?? 0,
    updatedTimestampMs: placement.updatedTimestampMs ?? 0,
    status: placement.status ?? PlacementStatusEnum.PLACEMENT_STATUS_UNSPECIFIED,
    rewards: normalizeRewards(placement.rewards),
    excludeLikelyPayers: placement.excludeLikelyPayers,
    frequencyCapSettings: placement.frequencyCapSettings,
  }));
}
