export const MAX_PAID_LIMITED_QUANTITY = 3000;
export const MAX_LIMITED_QUANTITY = 1_000_000;
export const MAX_LIMITED_QUANTITY_LIMIT_PER_USER = 500;

export interface LimitedQuantityValidationInput {
  isLimited: boolean;
  isFree: boolean;
  quantity: number | undefined;
}

export interface LimitedLimitValidationInput {
  isLimited: boolean;
  quantity: number | undefined;
  limit: number | undefined;
}

/**
 * Validates Limited item stock quantity against Item Configuration's publish constraints:
 * positive integer, capped at 3,000 for paid Limiteds and 1,000,000 for free Limiteds.
 */
export function hasLimitedQuantityError({
  isLimited,
  isFree,
  quantity,
}: LimitedQuantityValidationInput): boolean {
  if (!isLimited) {
    return false;
  }
  if (quantity == null || !Number.isInteger(quantity) || quantity <= 0) {
    return true;
  }
  const maxQuantity = isFree ? MAX_LIMITED_QUANTITY : MAX_PAID_LIMITED_QUANTITY;
  return quantity > maxQuantity;
}

/**
 * Validates the optional Limited per-user purchase limit against Item Configuration's
 * publish constraints: when set (> 0), must be a positive integer at most both 500 and quantity.
 */
export function hasLimitedLimitError({
  isLimited,
  quantity,
  limit,
}: LimitedLimitValidationInput): boolean {
  if (!isLimited || limit == null || limit === 0) {
    return false;
  }
  if (!Number.isInteger(limit) || limit < 0) {
    return true;
  }
  return limit > (quantity ?? 0) || limit > MAX_LIMITED_QUANTITY_LIMIT_PER_USER;
}
