import { useMemo, useSyncExternalStore } from 'react';
import { useRobloxAuthentication } from '@rbx/auth';
import { getMrRouterEnvName, subscribeMrRouterEnvName } from '@rbx/clients-core/mr-router';

const subscribeWithoutRouteListener = () => () => {};

export type RAQIV2ExecutionScope = {
  userId: number | null;
  environment: string | undefined;
  buildTarget: string | undefined;
  mrRouterEnv: string;
};

export const useRAQIV2ExecutionScope = (enabled = true): RAQIV2ExecutionScope => {
  const { user } = useRobloxAuthentication();
  const mrRouterEnv = useSyncExternalStore(
    enabled ? subscribeMrRouterEnvName : subscribeWithoutRouteListener,
    getMrRouterEnvName,
    () => '',
  );
  const userId = user?.id ?? null;
  const environment = process.env.targetEnvironment;
  const buildTarget = process.env.buildTarget;
  // Same-scope rerenders must return the same object so memoized query options stay stable.
  return useMemo(
    () => ({
      userId,
      environment,
      buildTarget,
      mrRouterEnv,
    }),
    [userId, environment, buildTarget, mrRouterEnv],
  );
};
