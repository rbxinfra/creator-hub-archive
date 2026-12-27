import { useCallback } from 'react';
import { useIsMutating, useQueryClient } from '@tanstack/react-query';
import { useFlag } from '@rbx/flags';
import { useLocalStorage, useSessionStorage } from '@rbx/react-utilities';
import { enablePlayerSupportAccountTranslationPreference } from '@generated/flags/creatorGameops';
import {
  getGenericCreatorSettingQueryKey,
  useGetGenericCreatorSetting,
} from '@modules/react-query/creatorSettings/creatorSettingsQueries';
import useTranslateAllPreferenceMutation, {
  TRANSLATE_ALL_SAVE_KEY,
  TRANSLATE_ALL_SETTING,
} from './useTranslateAllPreferenceMutation';

const EMPTY_SELECTIONS: Partial<Record<string, boolean>> = {};

const useTicketTranslationPreference = (creatorId: string, universeId: number, locale: string) => {
  const queryClient = useQueryClient();
  // A fixed storage key avoids using a previous creator's preference while a new key loads.
  const [preferences, setPreferences] = useLocalStorage<Record<string, boolean>>(
    'playerSupport:translateAll',
    {},
  );
  const { ready, value: isAccountPreferenceEnabled } = useFlag(
    enablePlayerSupportAccountTranslationPreference,
  );
  const userId = ready && isAccountPreferenceEnabled && creatorId ? Number(creatorId) : undefined;
  const accountPreference = useGetGenericCreatorSetting(userId, TRANSLATE_ALL_SETTING);
  const { mutate } = useTranslateAllPreferenceMutation(userId);
  const isSaving = useIsMutating({ mutationKey: TRANSLATE_ALL_SAVE_KEY }) > 0;
  const preferenceKey = `${creatorId}:${universeId}`;
  const selectionKey = `${preferenceKey}:${locale}`;
  const [selections, setSelections] = useSessionStorage<
    Record<string, Partial<Record<string, boolean>>>
  >('playerSupport:ticketTranslationSelections', {});
  const setTicketSelections = useCallback(
    (updates: Record<string, boolean>) => {
      setSelections((previous) => ({
        ...previous,
        [selectionKey]: { ...previous[selectionKey], ...updates },
      }));
    },
    [selectionKey, setSelections],
  );
  const clearTicketSelections = useCallback(() => {
    setSelections((previous) => ({ ...previous, [selectionKey]: {} }));
  }, [selectionKey, setSelections]);
  const setPreference = useCallback(
    (enabled: boolean, onError?: (saved: boolean) => void) => {
      if (!ready || !creatorId) {
        return;
      }
      if (isAccountPreferenceEnabled) {
        mutate(enabled, {
          // Runs after the failed save refetches, so this reads the stored value.
          onError: () => {
            const key = getGenericCreatorSettingQueryKey(userId, TRANSLATE_ALL_SETTING);
            const state = queryClient.getQueryState<string>(key);
            onError?.(state?.status === 'success' && state.data === 'true');
          },
        });
      } else {
        setPreferences((previous) => ({ ...previous, [preferenceKey]: enabled }));
      }
    },
    [
      ready,
      creatorId,
      isAccountPreferenceEnabled,
      mutate,
      userId,
      preferenceKey,
      setPreferences,
      queryClient,
    ],
  );

  return {
    translateAll:
      ready &&
      (isAccountPreferenceEnabled
        ? accountPreference.isSuccess && accountPreference.data === 'true'
        : (preferences?.[preferenceKey] ?? false)),
    setTranslateAll: setPreference,
    isAccountPreference: ready && isAccountPreferenceEnabled,
    // Includes refetches because another device may have changed the cached value.
    isLoading:
      !ready ||
      (isAccountPreferenceEnabled &&
        (accountPreference.isLoading || accountPreference.isFetching || isSaving)),
    ticketSelections: selections?.[selectionKey] ?? EMPTY_SELECTIONS,
    setTicketSelections,
    clearTicketSelections,
  };
};

export default useTicketTranslationPreference;
