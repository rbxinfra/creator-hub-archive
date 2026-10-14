import { useMutation, type UseMutationOptions, type QueryClient } from '@tanstack/react-query';
import type {
  GamePassBulkUpdateResponse,
  GamePassChangedProperties,
  GamePassConfigV2,
  GamePassProperty,
  GamePassUpdateError,
} from '@rbx/client-game-passes-http-service/v1';
import passesClient, { type BatchGetGamePassConfigsResponse } from '@modules/clients/passes';
import { executeBatchedUpdates } from '@modules/monetization-shared/batch-updates';
import {
  gamePassKeys,
  matchesGamePassBatchConfigsQuery,
  matchesGamePassListAllQuery,
} from './constants';

type BooleanConfigKey = {
  [K in keyof GamePassConfigV2]-?: NonNullable<GamePassConfigV2[K]> extends boolean ? K : never;
}[keyof GamePassConfigV2];

// Really unfortunate that we have to map it like this due to how game-passes-http-service is set up
const GAME_PASS_PROPERTY_FIELDS = {
  isManagedPricingEnabled: { name: 'ManagedPricing', request: 'managedPricing' },
  isTrialEnabled: { name: 'Trial', request: 'trial' },
  isArchived: { name: 'Archived', request: 'archived' },
} as const satisfies Partial<
  Record<BooleanConfigKey, { name: GamePassProperty; request: keyof GamePassChangedProperties }>
>;

export type GamePassBatchProperty = keyof typeof GAME_PASS_PROPERTY_FIELDS;

type MutationVariables = {
  passIds: number[];
  enabled: boolean;
  property: GamePassBatchProperty;
};

type Options = Omit<
  UseMutationOptions<GamePassBulkUpdateResponse, Error, MutationVariables>,
  'mutationFn'
> & {
  onPartialFailure?: (
    errors: NonNullable<GamePassBulkUpdateResponse['errors']>,
    variables: MutationVariables,
  ) => void;
};

const DEFAULT_BATCH_LIMIT = 30;

async function bulkUpdateGamePasses({
  universeId,
  passIds,
  enabled,
  property,
}: {
  universeId: number;
  passIds: number[];
  enabled: boolean;
  property: GamePassBatchProperty;
}): Promise<GamePassBulkUpdateResponse> {
  const { name, request } = GAME_PASS_PROPERTY_FIELDS[property];
  const updates = passIds.map((gamePassId) => ({
    gamePassId,
    changedPropertyNames: [name],
    changedProperties: {
      [request]: enabled,
    },
  }));

  return executeBatchedUpdates(
    updates,
    {
      executeBatch: (chunk) =>
        passesClient.batchUpdateGamePasses({
          universeId,
          gamePassBulkUpdateRequest: {
            gamePassUpdates: chunk,
          },
        }),
      getPartialErrors: (response) => response.errors ?? [],
      createBatchFailureError: (update, reason): GamePassUpdateError => ({
        gamePassId: update.gamePassId,
        error: {
          errorCode: 'InternalError',
          errorMessage: reason instanceof Error ? reason.message : 'Unknown error',
        },
      }),
    },
    { batchLimit: DEFAULT_BATCH_LIMIT },
  );
}

function setPassProperty(
  pass: Readonly<GamePassConfigV2>,
  property: GamePassBatchProperty,
  enabled: boolean,
): GamePassConfigV2 {
  if ((pass[property] ?? false) === enabled) {
    return pass;
  }
  return { ...pass, [property]: enabled };
}

export function updatePassesPropertyQueryData(params: {
  oldData: GamePassConfigV2[] | undefined;
  updatedPassIds: Set<number>;
  property: GamePassBatchProperty;
  enabled: boolean;
}): GamePassConfigV2[] | undefined {
  const { oldData, updatedPassIds, property, enabled } = params;
  if (!oldData) {
    return undefined;
  }
  if (updatedPassIds.size === 0) {
    return oldData;
  }

  let hasUpdates = false;
  const updatedData = oldData.map((pass) => {
    if (!updatedPassIds.has(pass.gamePassId)) {
      return pass;
    }
    const updated = setPassProperty(pass, property, enabled);
    if (updated !== pass) {
      hasUpdates = true;
    }
    return updated;
  });

  return hasUpdates ? updatedData : oldData;
}

export function updateBatchGetGamePassesPropertyQueryData(params: {
  oldData: BatchGetGamePassConfigsResponse | undefined;
  updatedPassIds: Set<number>;
  property: GamePassBatchProperty;
  enabled: boolean;
}): BatchGetGamePassConfigsResponse | undefined {
  const { oldData, updatedPassIds, property, enabled } = params;
  if (!oldData?.gamePasses) {
    return oldData;
  }
  if (updatedPassIds.size === 0) {
    return oldData;
  }

  let hasUpdates = false;
  const updatedPasses = oldData.gamePasses.map((pass) => {
    if (!updatedPassIds.has(pass.gamePassId)) {
      return pass;
    }
    const updated = setPassProperty(pass, property, enabled);
    if (updated !== pass) {
      hasUpdates = true;
    }
    return updated;
  });

  return hasUpdates ? { ...oldData, gamePasses: updatedPasses } : oldData;
}

export function updateGamePassConfigPropertyQueryData(params: {
  oldData: GamePassConfigV2 | undefined;
  property: GamePassBatchProperty;
  enabled: boolean;
}): GamePassConfigV2 | undefined {
  const { oldData, property, enabled } = params;
  if (!oldData) {
    return undefined;
  }
  return setPassProperty(oldData, property, enabled);
}

/**
 * High-level cache writer: updates all game pass cache layers
 * (list, batch-get, individual config) for the given pass IDs.
 */
export function setGamePassPropertyCaches(params: {
  queryClient: QueryClient;
  universeId: number;
  updatedPassIds: Set<number>;
  property: GamePassBatchProperty;
  enabled: boolean;
}): void {
  const { queryClient, universeId, updatedPassIds, property, enabled } = params;

  queryClient.setQueriesData<GamePassConfigV2[]>(
    { predicate: (query) => matchesGamePassListAllQuery(query, universeId) },
    (oldData) =>
      updatePassesPropertyQueryData({
        oldData,
        updatedPassIds,
        property,
        enabled,
      }),
  );

  queryClient.setQueriesData<BatchGetGamePassConfigsResponse>(
    { predicate: (query) => matchesGamePassBatchConfigsQuery(query, universeId) },
    (oldData) =>
      updateBatchGetGamePassesPropertyQueryData({
        oldData,
        updatedPassIds,
        property,
        enabled,
      }),
  );

  updatedPassIds.forEach((passId) => {
    queryClient.setQueryData<GamePassConfigV2>(gamePassKeys.config(universeId, passId), (oldData) =>
      updateGamePassConfigPropertyQueryData({
        oldData,
        property,
        enabled,
      }),
    );
  });
}

/**
 * Batch-updates a single boolean property (managed pricing, trial, or archived) for game passes.
 */
export function useBatchUpdateGamePasses(
  { universeId }: { universeId: number },
  { onSuccess, onPartialFailure, ...options }: Options = {},
) {
  return useMutation({
    mutationKey: gamePassKeys.batchUpdate(universeId),
    mutationFn: ({ passIds, enabled, property }): Promise<GamePassBulkUpdateResponse> =>
      bulkUpdateGamePasses({ universeId, passIds, enabled, property }),
    onSuccess: (response, variables, onSuccessResult, context) => {
      const updatedPassIds = new Set(variables.passIds);

      const errors = response.errors ?? [];
      if (errors.length > 0) {
        onPartialFailure?.(errors, variables);
        errors.forEach((error) => updatedPassIds.delete(error.gamePassId));
      }

      setGamePassPropertyCaches({
        queryClient: context.client,
        universeId,
        updatedPassIds,
        property: variables.property,
        enabled: variables.enabled,
      });

      // List queries are filtered by isArchived, so archived passes need to move between lists.
      if (variables.property === 'isArchived' && updatedPassIds.size > 0) {
        void context.client.invalidateQueries({
          predicate: (query) => matchesGamePassListAllQuery(query, universeId),
        });
      }

      onSuccess?.(response, variables, onSuccessResult, context);
    },
    ...options,
  });
}
