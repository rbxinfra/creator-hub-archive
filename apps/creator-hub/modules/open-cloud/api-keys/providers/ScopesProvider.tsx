import { createContext, useCallback, useEffect, useMemo, useState } from 'react';
import type {
  Scope,
  ScopeType,
  TargetType,
  TargetPart,
  GetScopesResponse,
  Product,
} from '@modules/clients/cloudAuthentication';
import cloudAuthClient from '@modules/clients/cloudAuthentication';

/**
 * The /v1/scopes response is scope-centric: `scopes` is the primary list where each entry is a (scope type, operation)
 * pair carrying its own target type, description, risk level and group eligibility. Scope types, target types, target
 * parts and products are slim supporting collections referenced by name.
 *
 * The backend returns a list for each model, but all names have a uniqueness constraint (enforced by backend), meaning
 * we can key the supporting collections by name for faster look-ups. The scope list is exposed as-is so consumers can
 * derive per-(scope type, operation) data directly.
 */
export interface ScopeContextValue {
  scopes?: Scope[];
  scopeTypesMap?: { [name: string]: ScopeType };
  targetPartsMap?: { [name: string]: TargetPart };
  targetTypesMap?: { [name: string]: TargetType };
  productsMap?: { [name: string]: Product };
  /** Status of the request for the current `groupId`. The maps keep the last successful catalog while it loads. */
  status?: 'loading' | 'ready' | 'error';
  /** The `groupId` of the catalog in the maps. */
  loadedGroupId?: number;
  retry?: () => void;
}

type ScopeMaps = Omit<ScopeContextValue, 'status' | 'loadedGroupId' | 'retry'>;

export const ScopesContext = createContext<ScopeContextValue>({
  scopes: undefined,
  scopeTypesMap: undefined,
  targetPartsMap: undefined,
  targetTypesMap: undefined,
  productsMap: undefined,
});

interface ScopesProviderProps {
  groupId?: number;
}

function buildNameMap<T extends { name?: string }>(items?: T[]): { [name: string]: T } {
  return (items ?? []).reduce<{ [name: string]: T }>((map, item) => {
    return item.name ? Object.assign(map, { [item.name]: item }) : map;
  }, {});
}

export const buildScopeSystem = (config: GetScopesResponse): ScopeMaps => ({
  scopes: config.scopes ?? [],
  scopeTypesMap: buildNameMap(config.scopeTypes),
  targetTypesMap: buildNameMap(config.targetTypes),
  targetPartsMap: buildNameMap(config.targetParts),
  productsMap: buildNameMap(config.products),
});

const ScopesProvider = ({ groupId, children }: React.PropsWithChildren<ScopesProviderProps>) => {
  const [maps, setMaps] = useState<ScopeMaps>({});
  const [loadedGroupId, setLoadedGroupId] = useState<number>();
  const [attempt, setAttempt] = useState(0);
  // The last finished request. Status is derived from it so that a new request reads as loading immediately.
  const [finished, setFinished] = useState<{
    groupId?: number;
    attempt: number;
    result: 'ready' | 'error';
  }>();

  useEffect(() => {
    let didCancel = false;
    const getScopes = async () => {
      try {
        const config = await cloudAuthClient.getScopes(groupId);
        // Ignore a response for a group the user has since switched away from
        if (!didCancel) {
          setMaps(buildScopeSystem(config));
          setLoadedGroupId(groupId);
          setFinished({ groupId, attempt, result: 'ready' });
        }
      } catch {
        console.warn('There was an error fetching the scopes');
        if (!didCancel) {
          setFinished({ groupId, attempt, result: 'error' });
        }
      }
    };

    void getScopes();
    return () => {
      didCancel = true;
    };
  }, [groupId, attempt]);

  const retry = useCallback(() => setAttempt((previous) => previous + 1), []);
  const status =
    finished !== undefined && finished.groupId === groupId && finished.attempt === attempt
      ? finished.result
      : 'loading';

  const value = useMemo(
    (): ScopeContextValue => ({ ...maps, status, loadedGroupId, retry }),
    [maps, status, loadedGroupId, retry],
  );

  return <ScopesContext.Provider value={value}>{children}</ScopesContext.Provider>;
};

export default ScopesProvider;
