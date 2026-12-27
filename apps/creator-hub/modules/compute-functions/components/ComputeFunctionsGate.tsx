import type { FC, ReactNode } from 'react';
import PageLoading from '@modules/miscellaneous/components/PageLoading';
import { PageNotFound } from '@modules/miscellaneous/error';
import { useCurrentGame } from '@modules/providers/game/GameProvider';
import useComputeFunctionsFlag from '../hooks/useComputeFunctionsFlag';

/** Renders children only when Compute Functions is enabled for the current universe. */
const ComputeFunctionsGate: FC<{ children: ReactNode }> = ({ children }) => {
  const { gameDetails } = useCurrentGame();
  const { ready, isEnabled } = useComputeFunctionsFlag(gameDetails?.id);

  if (!ready) {
    return <PageLoading />;
  }
  if (!isEnabled) {
    return <PageNotFound />;
  }
  return children;
};

export default ComputeFunctionsGate;
