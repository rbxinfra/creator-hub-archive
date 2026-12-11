'use memo';

import { useContext, useEffect, useLayoutEffect, useMemo, useSyncExternalStore } from 'react';
import { OrderedChartColors, type ChartColor } from '@rbx/analytics-ui';
import type { TRAQIV2Dimension } from '@rbx/creator-analytics/configured';
import type { RAQIV2BreakdownValue } from '@modules/clients/analytics';
import {
  BreakdownColorConsistencyContext,
  type BreakdownColorSnapshot,
  type BreakdownValueKey,
  EMPTY_BREAKDOWN_COLOR_SNAPSHOT,
  getBreakdownValueKey,
  getDimensionSetKey,
} from '../context/BreakdownColorConsistencyContext';

export type BreakdownColorLookup = (
  breakdownValues: readonly RAQIV2BreakdownValue[],
) => ChartColor | undefined;

const noopLookup: BreakdownColorLookup = () => {};
const noopSubscribe = (): (() => void) => () => {};
const getEmptySnapshot = () => EMPTY_BREAKDOWN_COLOR_SNAPSHOT;

/**
 * Returns true when every dimension in `breakdownValues` is a member of
 * `dimensionSet`. Empty breakdown values (total series) always pass because
 * they don't carry dimension info.
 *
 * This guards against registering stale series data under the wrong dimension
 * set during breakdown transitions: `breakdownDimensions` (from the spec)
 * updates immediately, but `seriesBreakdownValues` (from the API response)
 * lags until the new response arrives.
 */
const seriesMatchesDimensions = (
  breakdownValues: readonly RAQIV2BreakdownValue[],
  dimensionSet: ReadonlySet<string>,
): boolean => {
  if (breakdownValues.length === 0) {
    return true;
  }
  return breakdownValues.every((bv) => !bv.dimension || dimensionSet.has(bv.dimension));
};

/**
 * Registers breakdown values with the page-wide color consistency context
 * and returns a lookup function that maps breakdown values to a stable ChartColor.
 *
 * Series without breakdown values (e.g., total series) get `undefined` from the
 * lookup, letting the chart component apply its own default styling.
 *
 * The lookup only resolves breakdown values passed in `seriesBreakdownValues`.
 * Any other value returns `undefined`, even if another chart assigned it a color.
 *
 * After rendering, records the series ordering so the context can detect
 * adjacency conflicts and rebalance colors when the palette wraps.
 *
 * @param breakdownDimensions The breakdown dimensions from the chart spec
 * @param seriesBreakdownValues Breakdown values for each series, in rendering order
 */
const useBreakdownColors = (
  breakdownDimensions: readonly TRAQIV2Dimension[] | undefined,
  seriesBreakdownValues: ReadonlyArray<readonly RAQIV2BreakdownValue[]>,
): BreakdownColorLookup => {
  const colorContext = useContext(BreakdownColorConsistencyContext);
  const store = colorContext?.store;
  const recordSeriesOrder = colorContext?.recordSeriesOrder;
  const dimensionSetKey = useMemo(
    () => getDimensionSetKey(breakdownDimensions),
    [breakdownDimensions],
  );
  const dimensionSet = useMemo(
    () => new Set<string>(breakdownDimensions ?? []),
    [breakdownDimensions],
  );

  const batchKeys = useMemo(() => {
    const collectedKeys: BreakdownValueKey[] = [];
    seriesBreakdownValues.forEach((breakdownValues) => {
      if (!seriesMatchesDimensions(breakdownValues, dimensionSet)) {
        return;
      }
      const valueKey = getBreakdownValueKey([...breakdownValues]);
      if (valueKey) {
        collectedKeys.push(valueKey);
      }
    });
    return collectedKeys;
  }, [dimensionSet, seriesBreakdownValues]);

  const hasBatchKeys = batchKeys.length > 0;
  const subscribe = useMemo(() => {
    if (!store || !dimensionSetKey || !hasBatchKeys) {
      return noopSubscribe;
    }
    return (listener: () => void) => store.subscribe(dimensionSetKey, listener);
  }, [dimensionSetKey, hasBatchKeys, store]);

  // Cache only the colors this chart uses. Registering another chart's keys
  // leaves both this snapshot and the lookup unchanged. As a result, the lookup
  // only resolves keys present in `seriesBreakdownValues`.
  const getSnapshot = useMemo(() => {
    if (!store || !dimensionSetKey || !hasBatchKeys) {
      return getEmptySnapshot;
    }
    let selectedSnapshot: BreakdownColorSnapshot = EMPTY_BREAKDOWN_COLOR_SNAPSHOT;
    return () => {
      const allColors = store.getSnapshot(dimensionSetKey);
      if (batchKeys.every((key) => selectedSnapshot.get(key) === allColors.get(key))) {
        return selectedSnapshot;
      }
      // oxlint-disable-next-line react/immutability -- existing host implementation.
      selectedSnapshot = new Map(
        batchKeys.flatMap((key) => {
          const colorIndex = allColors.get(key);
          return colorIndex === undefined ? [] : [[key, colorIndex] as const];
        }),
      );
      return selectedSnapshot;
    };
  }, [batchKeys, dimensionSetKey, hasBatchKeys, store]);
  const snapshot = useSyncExternalStore(subscribe, getSnapshot, getSnapshot);

  // Unassigned keys return undefined so the chart keeps its default Blue
  // (the total-series color) until the layout effect commits the
  // collision-aware batch and subscribers refresh against one snapshot.
  useLayoutEffect(() => {
    if (!dimensionSetKey || !store || batchKeys.length === 0) {
      return;
    }
    store.registerBatch(dimensionSetKey, batchKeys);
  }, [batchKeys, dimensionSetKey, store]);

  const lookup: BreakdownColorLookup = useMemo(() => {
    if (!dimensionSetKey || !store) {
      return noopLookup;
    }

    return (breakdownValues: readonly RAQIV2BreakdownValue[]) => {
      if (!seriesMatchesDimensions(breakdownValues, dimensionSet)) {
        return undefined;
      }
      const valueKey = getBreakdownValueKey([...breakdownValues]);
      if (!valueKey) {
        return undefined;
      }
      const colorIndex = store.getColorIndex(snapshot, valueKey);
      return colorIndex === undefined ? undefined : OrderedChartColors[colorIndex];
    };
  }, [dimensionSetKey, dimensionSet, snapshot, store]);

  useEffect(() => {
    if (!dimensionSetKey || !recordSeriesOrder) {
      return;
    }

    const orderedValueKeys = seriesBreakdownValues
      .filter((bvs) => seriesMatchesDimensions(bvs, dimensionSet))
      .map((bvs) => getBreakdownValueKey([...bvs]));
    recordSeriesOrder(dimensionSetKey, orderedValueKeys);
  }, [dimensionSetKey, dimensionSet, seriesBreakdownValues, recordSeriesOrder]);

  return lookup;
};

export default useBreakdownColors;
