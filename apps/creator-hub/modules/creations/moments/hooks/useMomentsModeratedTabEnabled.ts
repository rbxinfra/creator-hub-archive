import { useFlag } from '@rbx/flags';
import { isMomentsModeratedTabEnabled } from '@generated/flags/creatorCreations';

const useMomentsModeratedTabEnabled = (): boolean => {
  const { ready, value } = useFlag(isMomentsModeratedTabEnabled);

  return ready && (value ?? false);
};

export default useMomentsModeratedTabEnabled;
