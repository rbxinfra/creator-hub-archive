import { useMutation, useQueryClient } from '@tanstack/react-query';
import { GenericCreatorSettingType } from '@rbx/client-creator-settings/v1';
import { genericCreatorSettingsClient } from '@modules/clients/creatorSettings';
import { getGenericCreatorSettingQueryKey } from '@modules/react-query/creatorSettings/creatorSettingsQueries';

export const TRANSLATE_ALL_SETTING = GenericCreatorSettingType.PlayerSupportTranslateAll;
export const TRANSLATE_ALL_SAVE_KEY = ['playerSupport', 'saveTranslateAll'] as const;

const useTranslateAllPreferenceMutation = (userId: number | undefined) => {
  const queryClient = useQueryClient();
  const queryKey = getGenericCreatorSettingQueryKey(userId, TRANSLATE_ALL_SETTING);

  return useMutation({
    mutationKey: TRANSLATE_ALL_SAVE_KEY,
    // Saves run in order, so the last choice is the stored value.
    scope: { id: TRANSLATE_ALL_SAVE_KEY.join(':') },
    mutationFn: async (enabled: boolean) => {
      if (userId === undefined) {
        throw new TypeError('Invalid user id');
      }
      return genericCreatorSettingsClient.updateGenericCreatorSetting(
        userId,
        TRANSLATE_ALL_SETTING,
        String(enabled),
      );
    },
    onMutate: async (enabled) => {
      await queryClient.cancelQueries({ queryKey, exact: true });
      queryClient.setQueryData(queryKey, String(enabled));
    },
    onSettled: async () => {
      // Refetch after the last queued save so a read that ran during the saves is replaced.
      if (queryClient.isMutating({ mutationKey: TRANSLATE_ALL_SAVE_KEY }) === 1) {
        await queryClient.invalidateQueries({ queryKey, exact: true });
      }
    },
  });
};

export default useTranslateAllPreferenceMutation;
