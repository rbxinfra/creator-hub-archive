import { useFlag } from '@rbx/flags';
import { isMomentsPostCreationEnabled } from '@generated/flags/creatorCreations';

/**
 * Whether a moment is published as a Post asset via the content-captures
 * create-post/complete-post two-step flow instead of the legacy single
 * create-influencer-moment-from-video call.
 *
 * Resolves to `false` until the flag is ready so the legacy publish path is the default.
 */
const useMomentsPostCreationEnabled = (): boolean => {
  const { ready, value } = useFlag(isMomentsPostCreationEnabled);

  return ready && (value ?? false);
};

export default useMomentsPostCreationEnabled;
