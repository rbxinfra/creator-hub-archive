const RolloutBucketCount = 100;

/** Stable user cohorts: increasing the percentage retains previously included users. */
export function isUserInDevexWithholdingRollout(userId: number | undefined, percentage: number) {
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

  return userId % RolloutBucketCount < percentage;
}
