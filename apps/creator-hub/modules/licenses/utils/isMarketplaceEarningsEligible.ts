import { CreatorEarningsBucket } from '@rbx/client-content-licensing-api/v1';

const earningsBucketRank: Partial<Record<CreatorEarningsBucket, number>> = {
  [CreatorEarningsBucket.Small]: 0,
  [CreatorEarningsBucket.Medium]: 1,
  [CreatorEarningsBucket.Large]: 2,
  [CreatorEarningsBucket.VeryLarge]: 3,
};

export function isMarketplaceEarningsEligible(
  creatorBucket: CreatorEarningsBucket | undefined,
  minimumBucket: CreatorEarningsBucket | undefined,
): boolean {
  if (
    minimumBucket == null ||
    minimumBucket === CreatorEarningsBucket.NotApplicable ||
    minimumBucket === CreatorEarningsBucket.Invalid
  ) {
    return true;
  }

  const creatorRank = creatorBucket == null ? undefined : earningsBucketRank[creatorBucket];
  const minimumRank = earningsBucketRank[minimumBucket];

  return creatorRank != null && minimumRank != null && creatorRank >= minimumRank;
}
