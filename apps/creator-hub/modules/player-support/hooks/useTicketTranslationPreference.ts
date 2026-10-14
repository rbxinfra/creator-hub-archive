import { useCallback } from 'react';
import { useLocalStorage } from '@rbx/react-utilities';

const useTicketTranslationPreference = (creatorId: string, universeId: number) => {
  // A fixed storage key avoids using a previous creator's preference while a new key loads.
  const [preferences, setPreferences] = useLocalStorage<Record<string, boolean>>(
    'playerSupport:translateAll',
    {},
  );
  const preferenceKey = `${creatorId}:${universeId}`;
  const setPreference = useCallback(
    (enabled: boolean) => {
      setPreferences((previous) => ({ ...previous, [preferenceKey]: enabled }));
    },
    [preferenceKey, setPreferences],
  );

  return [preferences?.[preferenceKey] ?? false, setPreference] as const;
};

export default useTicketTranslationPreference;
