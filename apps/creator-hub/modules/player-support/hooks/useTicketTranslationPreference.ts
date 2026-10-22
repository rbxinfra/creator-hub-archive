import { useCallback } from 'react';
import { useLocalStorage, useSessionStorage } from '@rbx/react-utilities';

const EMPTY_SELECTIONS: Record<string, boolean> = {};

const useTicketTranslationPreference = (creatorId: string, universeId: number, locale: string) => {
  // A fixed storage key avoids using a previous creator's preference while a new key loads.
  const [preferences, setPreferences] = useLocalStorage<Record<string, boolean>>(
    'playerSupport:translateAll',
    {},
  );
  const preferenceKey = `${creatorId}:${universeId}`;
  const selectionKey = `${preferenceKey}:${locale}`;
  const [selections, setSelections] = useSessionStorage<Record<string, Record<string, boolean>>>(
    'playerSupport:ticketTranslationSelections',
    {},
  );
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
    (enabled: boolean) => {
      setPreferences((previous) => ({ ...previous, [preferenceKey]: enabled }));
    },
    [preferenceKey, setPreferences],
  );

  return {
    translateAll: preferences?.[preferenceKey] ?? false,
    setTranslateAll: setPreference,
    ticketSelections: selections?.[selectionKey] ?? EMPTY_SELECTIONS,
    setTicketSelections,
    clearTicketSelections,
  };
};

export default useTicketTranslationPreference;
