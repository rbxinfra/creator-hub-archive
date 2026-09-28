import { useMemo } from 'react';
import { useFlag } from '@rbx/flags';
import { newCreatorWallets } from '@generated/flags/creatorBusiness';

const useCreatorWalletsNavigation = () => {
  const { ready, value } = useFlag(newCreatorWallets);

  return useMemo(() => ({ visible: ready && value }), [ready, value]);
};

export default useCreatorWalletsNavigation;
