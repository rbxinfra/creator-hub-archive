import { queryOptions, useMutation, useQueryClient } from '@tanstack/react-query';
import { definePageQuery } from '@rbx/barista-pages';
import type { GenericCreatorSettingType } from '@rbx/client-creator-settings/v1';
import { genericCreatorSettingsClient } from '@modules/clients/creatorSettings';
import { getCreatorSettingsQueryKey } from '@modules/react-query/creatorSettings/creatorSettingsQueries';

// Contract added in creator-settings. Replace with the generated enum after client publication.
export const AGENTIC_ACCESS_SETTING =
  // oxlint-disable-next-line typescript/no-unsafe-type-assertion -- Wire value matches the companion proto; remove with the generated client upgrade before rollout.
  'GENERIC_CREATOR_SETTING_TYPE_AGENTIC_ACCESS_THIRD_PARTY_MODELS' as GenericCreatorSettingType;

export const agenticAccessQueryKey = (userId: number) =>
  ['creatorSettings', 'agenticAccess', userId] as const;

export const agenticAccessQueryOptions = (userId: number) =>
  queryOptions({
    queryKey: agenticAccessQueryKey(userId),
    queryFn: async () => {
      // The list endpoint succeeds for new users without an existing setting.
      const response = await genericCreatorSettingsClient.getGenericCreatorSettingsByUserId(userId);
      return (
        response.settings?.find((setting) => setting.settingType === AGENTIC_ACCESS_SETTING)
          ?.settingValue === 'true'
      );
    },
  });

export const useAgenticAccessRequest = definePageQuery({
  queryOptions: agenticAccessQueryOptions,
});

export function useSaveAgenticAccess(userId: number) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (enabled: boolean) =>
      genericCreatorSettingsClient.updateGenericCreatorSetting(
        userId,
        AGENTIC_ACCESS_SETTING,
        String(enabled),
      ),
    onSuccess: (response) => {
      queryClient.setQueryData(agenticAccessQueryKey(userId), response.settingValue === 'true');
      void queryClient.invalidateQueries({ queryKey: getCreatorSettingsQueryKey(userId) });
    },
    onError: () => {
      // A timed-out save may have reached the server. Reconcile before permitting another write.
      return queryClient.invalidateQueries({ queryKey: agenticAccessQueryKey(userId) });
    },
  });
}
