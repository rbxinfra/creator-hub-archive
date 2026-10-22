import { useCallback } from 'react';
import { skipToken, useQuery, useQueryClient } from '@tanstack/react-query';
import itemconfigurationClient from '@modules/clients/itemconfiguration';
import unifiedLoggerClient from '@modules/eventStream/unifiedLoggerClient';

const collectiblesMetadataQueryKey = ['itemConfiguration', 'collectiblesMetadata'] as const;

const itemQueryKeyPrefix = ['itemConfiguration', 'item'] as const;

const getItemQueryKey = (isBundle: boolean, id: string) =>
  [...itemQueryKeyPrefix, isBundle, id] as const;

const logLoadFailure = (failedCall: string, error: unknown) => {
  unifiedLoggerClient.logErrorEvent({
    eventName: 'itemConfigurationLoadFailure',
    parameters: {
      failedCall,
      error: error instanceof Error ? error.message : 'Unknown error',
    },
  });
};

export function useCollectiblesMetadataQuery(enabled: boolean) {
  return useQuery({
    queryKey: collectiblesMetadataQueryKey,
    queryFn: enabled
      ? async () => {
          try {
            return await itemconfigurationClient.getCollectiblesMetadata();
          } catch (error) {
            logLoadFailure('getCollectiblesMetadata', error);
            return null;
          }
        }
      : skipToken,
    gcTime: 0,
  });
}

export function useItemQuery(isBundle: boolean, id: string, enabled: boolean) {
  return useQuery({
    queryKey: getItemQueryKey(isBundle, id),
    queryFn: enabled
      ? async () => {
          try {
            return await itemconfigurationClient.getItem(isBundle, id);
          } catch (error) {
            logLoadFailure('getItem', error);
            return null;
          }
        }
      : skipToken,
    gcTime: 0,
  });
}

export function useRefreshItemDetails() {
  const queryClient = useQueryClient();
  return useCallback(() => {
    void queryClient.invalidateQueries({ queryKey: collectiblesMetadataQueryKey, exact: true });
    void queryClient.invalidateQueries({ queryKey: itemQueryKeyPrefix });
  }, [queryClient]);
}
