const RolloutBucketCount = 100;
const RolloutSalt = 'devexFinancialPolicyRolloutPercentage';
const FnvOffsetBasis = 2166136261;
const FnvPrime = 16777619;

/** Stable user cohorts: increasing the percentage retains previously included users. */
export function isUserInDevexFinancialPolicyRollout(
  userId: number | undefined,
  percentage: number,
) {
  if (
    userId === undefined ||
    !Number.isSafeInteger(userId) ||
    userId <= 0 ||
    !Number.isInteger(percentage) ||
    percentage < 0 ||
    percentage > RolloutBucketCount
  ) {
    return false;
  }

  if (percentage === RolloutBucketCount) {
    return true;
  }

  // FNV-1a over the salted decimal ID preserves IDs larger than 32 bits.
  // Keep the salt and algorithm stable to avoid reshuffling the rollout cohort.
  let hash = FnvOffsetBasis;
  for (const character of `${RolloutSalt}:${userId}`) {
    hash = Math.imul(hash ^ character.charCodeAt(0), FnvPrime);
  }

  const bucket = (hash >>> 0) % RolloutBucketCount;
  return bucket < percentage;
}
