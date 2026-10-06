import { useFlag } from '@rbx/flags';
import { isMomentsShareLinkEnabled } from '@generated/flags/creatorCreations';

const useMomentsShareLinkEnabled = (): boolean => {
  const { ready, value } = useFlag(isMomentsShareLinkEnabled);

  return ready && (value ?? false);
};

export default useMomentsShareLinkEnabled;
