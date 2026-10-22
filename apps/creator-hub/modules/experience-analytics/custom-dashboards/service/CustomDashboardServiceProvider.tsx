import React, { createContext, useContext, useEffect, useMemo, useState } from 'react';
import { useRouter } from 'next/router';
import { useQueryClient, type QueryClient } from '@tanstack/react-query';
import { useFlag } from '@rbx/flags';
import { isCustomDashboardsLocalStorageEnabled as isCustomDashboardsLocalStorageEnabledFlag } from '@generated/flags/creatorAnalytics';
import {
  type DashboardCapabilities,
  DENIED_DASHBOARD_CAPABILITIES,
} from '../capabilities/dashboardCapabilities';
import {
  type EffectiveDashboardLimits,
  resolveEffectiveDashboardLimits,
  resolveHybridDashboardLimits,
} from '../capabilities/dashboardLimits';
import { CustomDashboardNotAvailableError } from '../errors';
import { customDashboardQueryKeys } from '../hooks/customDashboardsQueryConfig';
import {
  type DashboardCapabilitiesState,
  useDashboardCapabilitiesQuery,
} from '../hooks/useDashboardCapabilitiesQuery';
import { parseExperienceUniverseIdFromRouter } from '../utils/parseExperienceUniverseIdFromRouter';
import ApiCustomDashboardService from './ApiCustomDashboardService';
import { createDefaultCustomDashboardsApiClient } from './customDashboardsApiClient';
import type { CustomDashboardService } from './CustomDashboardService';
import HybridCustomDashboardService from './HybridCustomDashboardService';
import InMemoryCustomDashboardService from './InMemoryCustomDashboardService';
import LocalStorageCustomDashboardService from './LocalStorageCustomDashboardService';

export type DashboardActionAvailability = {
  readonly canCreate: boolean;
  readonly canEdit: boolean;
  readonly canPublish: boolean;
  readonly canDelete: boolean;
};

type CapabilityState = {
  readonly actions: DashboardActionAvailability;
  readonly limits: EffectiveDashboardLimits;
  /** Distinguishes a denial from an answer that has not arrived. */
  readonly isResolved: boolean;
};

/** The provider supplies a fixed answer or a universe for hooks to observe. */
type CapabilitySource =
  /** The backend mode alone decides; there is no server answer to wait for. */
  | { readonly kind: 'fixed'; readonly state: CapabilityState }
  /** Hooks report pending until the backend is chosen. */
  | { readonly kind: 'server'; readonly universeId: number; readonly isBackendChosen: boolean }
  | { readonly kind: 'hybrid'; readonly universeId: number };

type CustomDashboardBackends = {
  readonly api: CustomDashboardService;
  /** Created on first call: only the internal local-storage flag reaches it. */
  readonly getHybrid: () => CustomDashboardService;
};

type CustomDashboardServiceContextValue = {
  readonly service: CustomDashboardService;
  /** False until feature flags select a backend. Reads only — writes gate on actions. */
  readonly isReady: boolean;
  readonly capabilitySource: CapabilitySource;
  /** The services the universe-scoped provider chooses between. */
  readonly backends: CustomDashboardBackends;
};

const DENIED_ACTIONS: DashboardActionAvailability = {
  canCreate: false,
  canEdit: false,
  canPublish: false,
  canDelete: false,
};

const GRANTED_ACTIONS: DashboardActionAvailability = {
  canCreate: true,
  canEdit: true,
  canPublish: true,
  canDelete: true,
};

const FAIL_CLOSED_LIMITS = resolveEffectiveDashboardLimits(DENIED_DASHBOARD_CAPABILITIES.limits);

const PENDING_STATE: CapabilityState = {
  actions: DENIED_ACTIONS,
  limits: FAIL_CLOSED_LIMITS,
  isResolved: false,
};

const DENIED_STATE: CapabilityState = { ...PENDING_STATE, isResolved: true };

const GRANTED_STATE: CapabilityState = { ...DENIED_STATE, actions: GRANTED_ACTIONS };

const PENDING_SOURCE: CapabilitySource = { kind: 'fixed', state: PENDING_STATE };

function resolveServerCapabilityState(
  { capabilities, isResolved, isError }: DashboardCapabilitiesState,
  isBackendChosen: boolean,
): CapabilityState {
  if (!isBackendChosen) {
    return PENDING_STATE;
  }
  if (isError) {
    return DENIED_STATE;
  }
  return {
    actions: {
      canCreate: capabilities.canCreate,
      canEdit: capabilities.canEdit,
      canPublish: capabilities.canPublish,
      canDelete: capabilities.canDelete,
    },
    limits: resolveEffectiveDashboardLimits(capabilities.limits),
    isResolved,
  };
}

const noopCustomDashboardService: CustomDashboardService = {
  async list() {
    return { items: [], migrationFailedCount: 0 };
  },
  async listPinned() {
    return [];
  },
  async get() {
    throw new CustomDashboardNotAvailableError();
  },
  async create() {
    throw new CustomDashboardNotAvailableError();
  },
  async createAndPublish() {
    throw new CustomDashboardNotAvailableError();
  },
  async update() {
    throw new CustomDashboardNotAvailableError();
  },
  async addChartTile() {
    throw new CustomDashboardNotAvailableError();
  },
  async delete() {
    throw new CustomDashboardNotAvailableError();
  },
  async duplicate() {
    throw new CustomDashboardNotAvailableError();
  },
  async publish() {
    throw new CustomDashboardNotAvailableError();
  },
  async unpublish() {
    throw new CustomDashboardNotAvailableError();
  },
  async pin() {
    throw new CustomDashboardNotAvailableError();
  },
  async unpin() {
    throw new CustomDashboardNotAvailableError();
  },
  async suggestDefaultName() {
    throw new CustomDashboardNotAvailableError();
  },
  async getVersion() {
    return null;
  },
  subscribe() {
    return () => undefined;
  },
};

function createLocalService(
  getLimits: (universeId: number) => EffectiveDashboardLimits,
): CustomDashboardService {
  if (typeof window !== 'undefined') {
    try {
      if (window.localStorage) {
        return new LocalStorageCustomDashboardService({ getLimits });
      }
    } catch {
      // Fall through to in-memory.
    }
  }
  return new InMemoryCustomDashboardService({ getLimits });
}

/** Hybrid wraps the same API instance so its cached head ETags survive. */
function createOwnedBackends(
  queryClient: QueryClient,
): CustomDashboardBackends & { readonly dispose: () => void } {
  const api = new ApiCustomDashboardService(createDefaultCustomDashboardsApiClient(), {
    repairLegacyDocumentsOnRead: true,
  });
  let hybrid: HybridCustomDashboardService | null = null;
  const getHybridLimits = (universeId: number) =>
    resolveHybridDashboardLimits(
      queryClient.getQueryData<DashboardCapabilities>(
        customDashboardQueryKeys.capabilities(universeId),
      ),
    );
  return {
    api,
    getHybrid: () => {
      hybrid ??= new HybridCustomDashboardService({
        apiService: api,
        localService: createLocalService(getHybridLimits),
      });
      return hybrid;
    },
    dispose: () => {
      hybrid?.dispose();
      api.dispose();
    },
  };
}

const CustomDashboardServiceContext = createContext<CustomDashboardServiceContextValue | null>(
  null,
);

type ProviderProps = React.PropsWithChildren<{
  readonly service?: CustomDashboardService;
  /** Override when injecting a test service; defaults to true for injected services. */
  readonly canMutateDashboards?: boolean;
}>;

export const CustomDashboardServiceProvider: React.FC<ProviderProps> = ({
  service,
  canMutateDashboards = true,
  children,
}) => {
  'use memo';

  const queryClient = useQueryClient();
  const [ownedBackends] = useState(() => createOwnedBackends(queryClient));
  useEffect(() => ownedBackends.dispose, [ownedBackends]);

  const value = useMemo((): CustomDashboardServiceContextValue => {
    if (!service) {
      return {
        service: noopCustomDashboardService,
        isReady: false,
        capabilitySource: PENDING_SOURCE,
        backends: ownedBackends,
      };
    }
    // No universe in scope at this level, so an injected service's actions
    // follow the prop; the universe-scoped provider below replaces this.
    return {
      service,
      isReady: true,
      capabilitySource: {
        kind: 'fixed',
        state: canMutateDashboards ? GRANTED_STATE : DENIED_STATE,
      },
      backends: { api: service, getHybrid: () => service },
    };
  }, [canMutateDashboards, ownedBackends, service]);

  return (
    <CustomDashboardServiceContext.Provider value={value}>
      {children}
    </CustomDashboardServiceContext.Provider>
  );
};

function useUniverseIdFromRouter(): number {
  'use memo';

  return parseExperienceUniverseIdFromRouter(useRouter());
}

type BackendMode = 'pending' | 'api' | 'hybrid';

/** Internal hybrid selection waits for capabilities to avoid losing local copies on a swap. */
function chooseBackendMode({
  isFlagReady,
  isHybridCandidate,
  hasUniverse,
  capabilitiesQuery: { capabilities, isResolved, isError },
}: {
  readonly isFlagReady: boolean;
  readonly isHybridCandidate: boolean;
  readonly hasUniverse: boolean;
  readonly capabilitiesQuery: DashboardCapabilitiesState;
}): BackendMode {
  if (!isFlagReady) {
    return 'pending';
  }
  if (!isHybridCandidate) {
    return 'api';
  }
  if (hasUniverse && !isResolved && !isError) {
    return 'pending';
  }
  const canWriteToServer =
    !isError && hasUniverse && (capabilities.canCreate || capabilities.canEdit);
  return canWriteToServer ? 'api' : 'hybrid';
}

export const UniverseFlaggedCustomDashboardProvider: React.FC<React.PropsWithChildren> = ({
  children,
}) => {
  'use memo';

  const parent = useContext(CustomDashboardServiceContext);
  if (!parent) {
    throw new Error(
      'UniverseFlaggedCustomDashboardProvider must be used within CustomDashboardServiceProvider.',
    );
  }

  const universeId = useUniverseIdFromRouter();
  const hasUniverse = Number.isFinite(universeId) && universeId > 0;

  const {
    ready: isCustomDashboardsLocalStorageReady,
    value: isCustomDashboardsLocalStorageEnabled,
  } = useFlag(isCustomDashboardsLocalStorageEnabledFlag);
  const isHybridCandidate =
    isCustomDashboardsLocalStorageReady && isCustomDashboardsLocalStorageEnabled;

  const { backends } = parent;
  // Only the hybrid-or-API choice needs the answer here; the capability hooks
  // hold their own observers for the write affordances.
  const capabilitiesQuery = useDashboardCapabilitiesQuery(universeId, backends.api, {
    enabled: isHybridCandidate,
  });
  const backendMode = chooseBackendMode({
    isFlagReady: isCustomDashboardsLocalStorageReady,
    isHybridCandidate,
    hasUniverse,
    capabilitiesQuery,
  });
  const [chosenBackend, setChosenBackend] = useState<{
    universeId: number;
    mode: BackendMode;
  } | null>(null);
  if (backendMode !== 'pending' && chosenBackend?.universeId !== universeId) {
    setChosenBackend({ universeId, mode: backendMode });
  }
  const stableBackendMode =
    chosenBackend?.universeId === universeId ? chosenBackend.mode : backendMode;

  const value = useMemo((): CustomDashboardServiceContextValue => {
    if (stableBackendMode === 'hybrid') {
      return {
        backends,
        service: backends.getHybrid(),
        isReady: true,
        capabilitySource: { kind: 'hybrid', universeId },
      };
    }
    if (stableBackendMode === 'api') {
      return {
        backends,
        service: backends.api,
        isReady: true,
        capabilitySource: hasUniverse
          ? { kind: 'server', universeId, isBackendChosen: true }
          : { kind: 'fixed', state: DENIED_STATE },
      };
    }
    return {
      backends,
      service: parent.service,
      isReady: false,
      capabilitySource: hasUniverse
        ? { kind: 'server', universeId, isBackendChosen: false }
        : PENDING_SOURCE,
    };
  }, [stableBackendMode, backends, hasUniverse, parent.service, universeId]);

  return (
    <CustomDashboardServiceContext.Provider value={value}>
      {children}
    </CustomDashboardServiceContext.Provider>
  );
};

const CapabilitiesFromListContext = createContext(false);

/** Wrap the list consumer itself so its capability hooks use the list response. */
export const CustomDashboardCapabilitiesFromList: React.FC<React.PropsWithChildren> = ({
  children,
}) => {
  'use memo';

  return (
    <CapabilitiesFromListContext.Provider value>{children}</CapabilitiesFromListContext.Provider>
  );
};

export function useCustomDashboardService(): CustomDashboardService {
  'use memo';

  const ctx = useContext(CustomDashboardServiceContext);
  if (!ctx) {
    throw new Error(
      'useCustomDashboardService() must be used within a CustomDashboardServiceProvider.',
    );
  }
  return ctx.service;
}

export function useOptionalCustomDashboardService(): CustomDashboardService | null {
  'use memo';

  return useContext(CustomDashboardServiceContext)?.service ?? null;
}

export function useCustomDashboardsBackendState(): { readonly isReady: boolean } {
  'use memo';

  const ctx = useContext(CustomDashboardServiceContext);
  if (!ctx) {
    throw new Error(
      'useCustomDashboardsBackendState() must be used within CustomDashboardServiceProvider.',
    );
  }
  return { isReady: ctx.isReady };
}

export function useOptionalCustomDashboardsBackendState(): { readonly isReady: boolean } {
  'use memo';

  const ctx = useContext(CustomDashboardServiceContext);
  return { isReady: ctx?.isReady ?? false };
}

/** A disabled observer still sees cached answers from fetches or lists. */
function useCapabilityState(
  ctx: CustomDashboardServiceContextValue | null,
  isRequested: boolean,
): CapabilityState {
  'use memo';

  const isSuppliedByList = useContext(CapabilitiesFromListContext);
  const source = ctx?.capabilitySource ?? PENDING_SOURCE;
  const serverSource = source.kind === 'fixed' ? null : source;
  const query = useDashboardCapabilitiesQuery(
    serverSource?.universeId ?? 0,
    ctx?.backends.api ?? noopCustomDashboardService,
    { enabled: source.kind === 'server' && isRequested && !isSuppliedByList },
  );
  const { capabilities, isResolved, isError } = query;
  return useMemo(
    () =>
      source.kind === 'fixed'
        ? source.state
        : source.kind === 'hybrid'
          ? {
              ...GRANTED_STATE,
              limits: resolveHybridDashboardLimits(isResolved ? capabilities : undefined),
            }
          : resolveServerCapabilityState(
              { capabilities, isResolved, isError },
              source.isBackendChosen,
            ),
    [capabilities, isError, isResolved, source],
  );
}

/** Per-action write availability; fetches unless a surrounding list supplies it. */
export function useCustomDashboardActions(): DashboardActionAvailability {
  'use memo';

  const ctx = useContext(CustomDashboardServiceContext);
  const { actions } = useCapabilityState(ctx, true);
  if (!ctx) {
    throw new Error(
      'useCustomDashboardActions() must be used within a CustomDashboardServiceProvider.',
    );
  }
  return actions;
}

/** Whether the write answer has arrived, for routes that show an access-denied state. */
export function useCustomDashboardActionsResolved(): boolean {
  'use memo';

  const ctx = useContext(CustomDashboardServiceContext);
  const { isResolved } = useCapabilityState(ctx, true);
  if (!ctx) {
    throw new Error(
      'useCustomDashboardActionsResolved() must be used within a CustomDashboardServiceProvider.',
    );
  }
  return isResolved;
}

export type DashboardActionState = {
  readonly actions: DashboardActionAvailability;
  readonly isResolved: boolean;
};

/** Reads cached actions without fetching until requested, for rarely opened menus. */
export function useOptionalCustomDashboardActionState({
  isRequested,
}: {
  readonly isRequested: boolean;
}): DashboardActionState {
  'use memo';

  const ctx = useContext(CustomDashboardServiceContext);
  const { actions, isResolved } = useCapabilityState(ctx, isRequested);
  return useMemo(
    () => (ctx ? { actions, isResolved } : { actions: DENIED_ACTIONS, isResolved: true }),
    [actions, ctx, isResolved],
  );
}

/** Effective write caps for the current universe; fetches unless a list supplies them. */
export function useCustomDashboardLimits(): EffectiveDashboardLimits {
  'use memo';

  const ctx = useContext(CustomDashboardServiceContext);
  const { limits } = useCapabilityState(ctx, true);
  if (!ctx) {
    throw new Error(
      'useCustomDashboardLimits() must be used within a CustomDashboardServiceProvider.',
    );
  }
  return limits;
}
