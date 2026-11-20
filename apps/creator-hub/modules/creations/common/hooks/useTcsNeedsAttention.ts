import { useFlag } from '@rbx/flags';
import { isTcsNoticeEnabled } from '@generated/flags/creatorPlatform';
import { showNeedsAttentionStatus } from '@generated/flags/tcsExperienceStatus';
import { useUniversePermissions } from '@modules/react-query/groups/resolvedPermissionsQueries';

/**
 * TEMPORARY (TCS, remove with isTcsNoticeEnabled and tcs-experience-status): whether to show the
 * TCS notices (the "Needs attention" pill and the Overview banner) for a universe. True only when
 * the notices are turned on, the universe is targeted, and the user has edit access to it.
 */
const useTcsNeedsAttention = (universeId = 0): boolean => {
  const { ready: isNoticeFlagReady, value: isNoticeEnabled } = useFlag(isTcsNoticeEnabled);
  // While the notices are off, universeId 0 resolves to the default without a targeting request.
  const shouldCheckTargeting = isNoticeFlagReady && isNoticeEnabled && universeId > 0;
  // useFlag only reports a value evaluated for the current universeId, so switching universes
  // never reuses the previous universe's result.
  const { ready: isTargetingReady, value: isTargeted } = useFlag(showNeedsAttentionStatus, {
    universeId: shouldCheckTargeting ? universeId : 0,
  });
  const isTargetedUniverse = shouldCheckTargeting && isTargetingReady && isTargeted;
  // Only targeted universes look up edit access; the query is skipped for undefined.
  const { data: universePermissions, isSuccess: isPermissionsSuccess } = useUniversePermissions(
    isTargetedUniverse ? universeId : undefined,
  );

  // A failed refresh keeps the cached permissions, so also require the latest lookup to succeed.
  return isTargetedUniverse && isPermissionsSuccess && universePermissions?.canEdit === true;
};

export default useTcsNeedsAttention;
