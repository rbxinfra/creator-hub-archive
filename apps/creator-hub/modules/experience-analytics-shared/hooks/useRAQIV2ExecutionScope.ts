import { useMemo, useSyncExternalStore } from 'react';
import { useRobloxAuthentication } from '@rbx/auth';
import { getMrRouterEnvName } from '@rbx/clients-core/mr-router';

const RouteCheckIntervalMs = 250;

// clients-core's dev console setter updates localStorage without a same-tab event.
// Read its effective route, rather than a second route configuration.
// One shared timer serves every mounted observer instead of one interval per query.
// TODO(DSA-6226): Have @rbx/clients-core/mr-router expose a route-change subscription
// that notifies same-tab setter changes and cross-tab storage updates. Once that API
// is published and adopted here, replace this polling fallback with its subscription.
// Keep the transport route guards to reject superseded requests.
// Upstream: https://github.rbx.com/Roblox/grasshopper/blob/master/packages/clients-core/src/middlewares/MrRouterMiddleware/storage.ts
const routeListeners = new Set<() => void>();
let routeTimer: ReturnType<typeof setInterval> | undefined;

const notifyRouteListeners = () => routeListeners.forEach((listener) => listener());
const subscribeWithoutRouteListener = () => () => {};

const subscribeToRoute = (onChange: () => void) => {
  routeListeners.add(onChange);
  if (routeListeners.size === 1) {
    routeTimer = setInterval(notifyRouteListeners, RouteCheckIntervalMs);
    window.addEventListener('storage', notifyRouteListeners);
    window.addEventListener('focus', notifyRouteListeners);
  }
  return () => {
    routeListeners.delete(onChange);
    if (routeListeners.size === 0) {
      clearInterval(routeTimer);
      routeTimer = undefined;
      window.removeEventListener('storage', notifyRouteListeners);
      window.removeEventListener('focus', notifyRouteListeners);
    }
  };
};

export type RAQIV2ExecutionScope = {
  userId: number | null;
  environment: string | undefined;
  buildTarget: string | undefined;
  mrRouterEnv: string;
};

export const useRAQIV2ExecutionScope = (enabled = true): RAQIV2ExecutionScope => {
  const { user } = useRobloxAuthentication();
  const mrRouterEnv = useSyncExternalStore(
    enabled ? subscribeToRoute : subscribeWithoutRouteListener,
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
