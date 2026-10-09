import { useQuery } from '@tanstack/react-query';
import { StatusCodes } from '@rbx/core';
import groupsClient from '@modules/clients/groups';
import getResponseFromError from '@modules/clients/utils/getResponseFromError';

const STALE_TIME_MS = 5 * 60_000;
/** Matches groups-api `MaxGroupIdsForMultiGet`. A normal user membership cap is 100, so this is one request. */
const GROUP_LOOKUP_BATCH_SIZE = 100;
/**
 * `GET /v2/groups` allows one request per IP per second. Batches and throttle retries stay at
 * least this far apart so a second in-flight call is not rejected.
 */
const BATCH_REQUEST_SPACING_MS = 1000;
const MAX_RATE_LIMIT_RETRIES = 2;
const MAX_RATE_LIMIT_DELAY_MS = 30_000;

const getOwnedGroupsQueryKey = (userId: number | undefined, groupIds: number[]) =>
  ['groupsClient/getOwnedGroups', userId, groupIds] as const;

interface UseGetOwnedGroupsParams {
  userId: number | undefined;
  groupIds: number[];
  enabled?: boolean;
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

/** Delay before retrying a 429, or `undefined` when the error should fail the lookup. */
function rateLimitRetryDelayMs(error: unknown): number | undefined {
  const response = getResponseFromError(error);
  if (response?.status !== StatusCodes.TOO_MANY_REQUESTS) {
    return undefined;
  }

  const retryAfter = response.headers?.get('retry-after');
  let delayMs = BATCH_REQUEST_SPACING_MS;
  if (retryAfter) {
    const seconds = Number(retryAfter);
    if (Number.isFinite(seconds)) {
      delayMs = seconds * 1000;
    } else {
      const dateMs = Date.parse(retryAfter);
      if (!Number.isNaN(dateMs)) {
        delayMs = dateMs - Date.now();
      }
    }
  }

  return Math.min(Math.max(delayMs, BATCH_REQUEST_SPACING_MS), MAX_RATE_LIMIT_DELAY_MS);
}

async function getGroupsInfoWithRateLimitRetry(batch: number[]) {
  let attempt = 0;
  while (true) {
    try {
      return await groupsClient.getGroupsInfo(batch);
    } catch (error) {
      const delayMs = rateLimitRetryDelayMs(error);
      if (delayMs == null || attempt >= MAX_RATE_LIMIT_RETRIES) {
        throw error;
      }
      attempt += 1;
      await sleep(delayMs);
    }
  }
}

/**
 * Ownership is not a roleset, so groups a creator can apply as are resolved by matching each
 * group's owner. Memberships are loaded in sequential multiget batches. The query resolves only
 * after every batch succeeds, so the apply-as step stays on its loading state instead of showing
 * a partial list of owned groups.
 */
const useGetOwnedGroups = ({ userId, groupIds, enabled = true }: UseGetOwnedGroupsParams) => {
  return useQuery({
    queryKey: getOwnedGroupsQueryKey(userId, groupIds),
    queryFn: async () => {
      const ownedGroupIds = new Set<number>();
      for (let index = 0; index < groupIds.length; index += GROUP_LOOKUP_BATCH_SIZE) {
        if (index > 0) {
          await sleep(BATCH_REQUEST_SPACING_MS);
        }

        const batch = groupIds.slice(index, index + GROUP_LOOKUP_BATCH_SIZE);
        const response = await getGroupsInfoWithRateLimitRetry(batch);
        response.data?.forEach((group) => {
          if (group.id != null && group.owner?.id === userId) {
            ownedGroupIds.add(group.id);
          }
        });
      }

      return groupIds.filter((groupId) => ownedGroupIds.has(groupId));
    },
    enabled: enabled && userId != null && groupIds.length > 0,
    staleTime: STALE_TIME_MS,
  });
};

export default useGetOwnedGroups;
