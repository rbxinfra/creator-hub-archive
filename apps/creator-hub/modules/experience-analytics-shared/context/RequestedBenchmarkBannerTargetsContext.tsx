'use memo';

import type { PropsWithChildren } from 'react';
import React, { useCallback, useContext, useEffect, useMemo, useState } from 'react';
import type { TBenchmarkBannerTarget } from '../constants/statusConfig';

/**
 * Collects the benchmark comparisons that charts currently request, so a page can match
 * benchmark-only banners (`Benchmark:<metric>` targets) without warning about benchmarks
 * the creator isn't looking at.
 *
 * "Requested" is deliberate: a delayed benchmark usually comes back empty, so the chart draws
 * nothing, and that is exactly when the banner has to show. Register on the request, never on
 * the presence of benchmark data.
 *
 * Banners are resolved once per page, above the charts, while each chart decides on its own
 * whether to request a benchmark. Charts register the targets for the benchmark they request,
 * and the page includes those targets when it resolves banners.
 */

type RegisterBenchmarkBannerTarget = (target: TBenchmarkBannerTarget) => () => void;

const RequestedBenchmarkBannerTargetsContext =
  React.createContext<RegisterBenchmarkBannerTarget | null>(null);

const emptyTargetCounts: ReadonlyMap<TBenchmarkBannerTarget, number> = new Map();

const ignoreBenchmarkBannerTarget: RegisterBenchmarkBannerTarget = () => () => undefined;

/**
 * State for a {@link RequestedBenchmarkBannerTargetsProvider}. Returns the requested benchmark
 * targets, sorted, and the registration function to pass to the provider.
 */
export const useRequestedBenchmarkBannerTargetsState = () => {
  const [targetCounts, setTargetCounts] = useState(emptyTargetCounts);

  const register = useCallback<RegisterBenchmarkBannerTarget>((target) => {
    setTargetCounts((previous) => new Map(previous).set(target, (previous.get(target) ?? 0) + 1));
    return () => {
      setTargetCounts((previous) => {
        const next = new Map(previous);
        const count = (next.get(target) ?? 0) - 1;
        if (count > 0) {
          next.set(target, count);
        } else {
          next.delete(target);
        }
        return next;
      });
    };
  }, []);

  const targets = useMemo(() => [...targetCounts.keys()].sort(), [targetCounts]);

  return { targets, register };
};

export const RequestedBenchmarkBannerTargetsProvider = ({
  register,
  children,
}: PropsWithChildren<{ register: RegisterBenchmarkBannerTarget }>) => (
  <RequestedBenchmarkBannerTargetsContext.Provider value={register}>
    {children}
  </RequestedBenchmarkBannerTargetsContext.Provider>
);

/**
 * Passes registrations through to the enclosing provider while `active`, and drops them
 * otherwise. Wrap charts that stay mounted but hidden, such as inactive tabs, so a benchmark the
 * creator cannot see doesn't raise a banner. The wrapper stays in the tree either way, so
 * toggling `active` doesn't remount the chart.
 */
export const RequestedBenchmarkBannerTargetsGate = ({
  active,
  children,
}: PropsWithChildren<{ active: boolean }>) => {
  const register = useContext(RequestedBenchmarkBannerTargetsContext);
  return (
    <RequestedBenchmarkBannerTargetsContext.Provider
      value={active ? register : ignoreBenchmarkBannerTarget}>
      {children}
    </RequestedBenchmarkBannerTargetsContext.Provider>
  );
};

/**
 * Registers that the calling chart requests a benchmark comparison matching `targets` while it
 * is mounted. Pass a memoized list, empty when no benchmark is requested. Without a provider this
 * is a no-op.
 */
export const useRequestedBenchmarkBannerTargets = (targets: readonly TBenchmarkBannerTarget[]) => {
  const register = useContext(RequestedBenchmarkBannerTargetsContext);

  useEffect(() => {
    if (!register) {
      return undefined;
    }
    const unregisters = targets.map((target) => register(target));
    return () => {
      unregisters.forEach((unregister) => unregister());
    };
  }, [register, targets]);
};
