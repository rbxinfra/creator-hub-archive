import { useMutation, type UseMutationOptions } from '@tanstack/react-query';
import type {
  BatchUpdateShopItemsResponse,
  ListShopsByScopeResponse,
  NotificationSetting,
} from '@rbx/client-shops-api/v1';
import shopsApiClient from '@modules/clients/shops';
import { shopsKeys } from './constants';

type MutationVariables = { shopId: number; notificationSettings: NotificationSetting[] };
type MutateContext = { previousData: ListShopsByScopeResponse | undefined };

type Options = Omit<
  UseMutationOptions<BatchUpdateShopItemsResponse, Error, MutationVariables, MutateContext>,
  'mutationFn' | 'onMutate'
>;

export function useUpdateNotificationSettings(
  universeId: number,
  { onError, onSuccess, ...options }: Options = {},
) {
  const queryKey = shopsKeys.byUniverse(universeId);

  return useMutation({
    mutationFn: ({ shopId, notificationSettings }: MutationVariables) =>
      shopsApiClient.batchUpdateShopItems(shopId, {
        changedNotificationOverrides: notificationSettings,
      }),

    onMutate: async ({ shopId, notificationSettings: changedSettings }, context) => {
      await context.client.cancelQueries({ queryKey });

      const previousData = context.client.getQueryData<ListShopsByScopeResponse>(queryKey);

      // Optimistically update the notification settings for the shop in the cached list of shops
      if (previousData) {
        context.client.setQueryData<ListShopsByScopeResponse>(queryKey, {
          ...previousData,
          shops: previousData.shops.map((shop) => {
            if (shop.shopId !== shopId) {
              return shop;
            }

            return {
              ...shop,
              notificationSettings: shop.notificationSettings.map((setting) => {
                const changed = changedSettings.find((v) => v.name === setting.name);
                return changed ?? setting;
              }),
            };
          }),
        });
      }

      return { previousData };
    },

    onError: (error, variables, onMutateResult, context) => {
      if (onMutateResult?.previousData !== undefined) {
        context.client.setQueryData(queryKey, onMutateResult.previousData);
      }
      onError?.(error, variables, onMutateResult, context);
    },

    onSuccess: (data, variables, onMutateResult, context) => {
      void context.client.invalidateQueries({ queryKey });
      void context.client.invalidateQueries({ queryKey: shopsKeys.configByShop(variables.shopId) });
      onSuccess?.(data, variables, onMutateResult, context);
    },

    ...options,
  });
}
