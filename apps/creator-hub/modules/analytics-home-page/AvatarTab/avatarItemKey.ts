import { RAQIV2Dimension } from '@rbx/creator-hub-analytics-config';
import type { RAQIV2BreakdownValue } from '@modules/clients/analytics';
import { AvatarItemTargetType } from '@modules/clients/analytics/avatarItemTypes';

export interface ParsedAvatarItemKey {
  itemId: number;
  targetType: AvatarItemTargetType;
}

/**
 * Normalizes the target type from RAQI V2 breakdown values to our expected enum values.
 * The backend may return values like 'Asset' or 'Asset_2' which need to be normalized.
 */
export const normalizeTargetTypeFromBreakdown = (targetType: string): AvatarItemTargetType => {
  // eslint-disable-next-line @typescript-eslint/no-unsafe-enum-comparison -- ADHOC-cleanup - pre-existing tech debt surfaced by PR #13823 (proxy-module cleanup)
  if (targetType === AvatarItemTargetType.AssetItem || targetType === AvatarItemTargetType.Bundle) {
    return targetType;
  }
  if (targetType.startsWith('Bundle')) {
    return AvatarItemTargetType.Bundle;
  }
  return AvatarItemTargetType.AssetItem;
};

export const parseAvatarItemIdBreakdownValue = (
  data: RAQIV2BreakdownValue[],
): ParsedAvatarItemKey | undefined => {
  const avatarItemIdValue = data.find((d) => d.dimension === RAQIV2Dimension.AvatarItemId);
  const avatarItemTargetTypeValue = data.find(
    (d) => d.dimension === RAQIV2Dimension.AvatarItemTargetType,
  );

  if (!avatarItemIdValue?.value || !avatarItemTargetTypeValue?.value) {
    return undefined;
  }

  const itemId = parseInt(avatarItemIdValue.value, 10);
  if (Number.isNaN(itemId)) {
    return undefined;
  }

  return {
    itemId,
    targetType: normalizeTargetTypeFromBreakdown(avatarItemTargetTypeValue.value),
  };
};

export const keyToString = (key: ParsedAvatarItemKey): string => `${key.targetType}_${key.itemId}`;
