'use memo';

import type { FC } from 'react';
import React, { createContext, useContext, useMemo, useState, useCallback } from 'react';
import { AnalyticsHostEntityMapOverride } from '@rbx/creator-analytics/core';
import useBatchedNameMap from '../hooks/useBatchedNameMap';

const MAX_BATCH_SIZE = 100;

export type AvatarItemRef = {
  itemId: string;
  targetType: string;
};

type AvatarItemNamesMapContextType = {
  avatarItemNamesMap: ReadonlyMap<string, string>;
  setAvatarItemNamesMap: (map: ReadonlyMap<string, string>) => void;
  addAvatarItems: (items: AvatarItemRef[]) => void;
};

const emptyAvatarItemNamesMap = new Map<string, string>();

const AvatarItemNamesMapContext = createContext<AvatarItemNamesMapContextType>({
  avatarItemNamesMap: emptyAvatarItemNamesMap,
  setAvatarItemNamesMap: () => {},
  addAvatarItems: () => {},
});

export const useAvatarItemNamesMapFromContext = (): AvatarItemNamesMapContextType => {
  return useContext(AvatarItemNamesMapContext);
};

// Names are keyed by item id alone, the way the breakdown renderers look them up.
const toItemRefKey = ({ itemId, targetType }: AvatarItemRef) => `${itemId}:${targetType}`;
const itemRefKeyToItemId = (key: string) => key.slice(0, key.indexOf(':'));
const itemRefKeyToItemRef = (key: string): AvatarItemRef => ({
  itemId: itemRefKeyToItemId(key),
  targetType: key.slice(key.indexOf(':') + 1),
});

type AvatarItemNamesMapProviderProps = {
  children: React.ReactNode;
  initialMap?: ReadonlyMap<string, string>;
  /** Fetches names, keyed by item id, for items added with `addAvatarItems`. */
  fetchItemNames?: (items: AvatarItemRef[]) => Promise<Map<string, string>>;
};

export const AvatarItemNamesMapProvider: FC<AvatarItemNamesMapProviderProps> = ({
  children,
  initialMap,
  fetchItemNames,
}) => {
  const [mapState, setMapState] = useState(() => ({
    source: initialMap,
    value: initialMap ?? emptyAvatarItemNamesMap,
  }));
  const hasNewInitialMap = initialMap !== undefined && initialMap !== mapState.source;
  const avatarItemNamesMap = hasNewInitialMap ? initialMap : mapState.value;

  if (hasNewInitialMap) {
    setMapState({
      source: initialMap,
      value: initialMap,
    });
  }

  const setAvatarItemNamesMap = useCallback((map: ReadonlyMap<string, string>) => {
    setMapState((currentState) => ({
      ...currentState,
      value: map,
    }));
  }, []);

  const [itemRefKeys, setItemRefKeys] = useState<Set<string>>(() => new Set());

  const fetchBatch = useCallback(
    async (keys: string[]): Promise<Map<string, string>> => {
      if (!fetchItemNames) {
        return new Map();
      }
      try {
        return await fetchItemNames(keys.map(itemRefKeyToItemRef));
      } catch {
        return new Map();
      }
    },
    [fetchItemNames],
  );

  const fetchedNamesMap = useBatchedNameMap({
    ids: itemRefKeys,
    batchSize: MAX_BATCH_SIZE,
    fetchBatch,
    toKey: itemRefKeyToItemId,
    enabled: fetchItemNames !== undefined,
  });

  const addAvatarItems = useCallback((items: AvatarItemRef[]) => {
    setItemRefKeys((prev) => {
      let next = prev;
      for (const item of items) {
        const key = toItemRefKey(item);
        if (!next.has(key)) {
          if (next === prev) {
            next = new Set(prev);
          }
          next.add(key);
        }
      }
      return next;
    });
  }, []);

  const mergedNamesMap = useMemo(
    () =>
      fetchedNamesMap.size === 0
        ? avatarItemNamesMap
        : new Map([...fetchedNamesMap, ...avatarItemNamesMap]),
    [avatarItemNamesMap, fetchedNamesMap],
  );

  const value = useMemo(
    () => ({
      avatarItemNamesMap: mergedNamesMap,
      setAvatarItemNamesMap,
      addAvatarItems,
    }),
    [mergedNamesMap, setAvatarItemNamesMap, addAvatarItems],
  );

  const hostEntityMapOverride = useMemo(
    () => ({ avatarItemNamesMap: mergedNamesMap }),
    [mergedNamesMap],
  );

  return (
    <AvatarItemNamesMapContext.Provider value={value}>
      <AnalyticsHostEntityMapOverride entityMaps={hostEntityMapOverride}>
        {children}
      </AnalyticsHostEntityMapOverride>
    </AvatarItemNamesMapContext.Provider>
  );
};
