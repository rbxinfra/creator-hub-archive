import { useMemo } from 'react';
import { z } from 'zod';
import { useLocalStorage } from '@rbx/react-utilities';
import { useAuthentication } from '@modules/authentication/providers';
import type { CardGridLayoutInput } from '../card-grid/utils/cardGridLayout';
import type { ClientSessionDetailsCardLayout } from './useClientSessionDetailsCardLayout';

const STORAGE_KEY_PREFIX = 'creator-hub:client-session-details-card-layout';

/**
 * How a reader arranged their cards is checked only as far as being three lists of names. Which
 * names mean anything is the layout's business, so a saved arrangement survives cards being added
 * to or dropped from the catalog.
 */
const StoredLayoutSchema = z.object({
  orderedCardIds: z.array(z.string()),
  enabledCardIds: z.array(z.string()),
  rowSplits: z.array(z.string()),
});

type UseClientSessionDetailsCardLayoutStorageResult = readonly [
  CardGridLayoutInput | undefined,
  (layout: ClientSessionDetailsCardLayout) => void,
];

/**
 * The arrangement of a reader's cards, remembered per experience.
 *
 * An arrangement is a reading preference rather than experience data, so it is kept on the device
 * that made it — there is no user-preference service to save it to. It is not scoped to a session:
 * someone who arranged these cards to answer a question wants the same arrangement for the next
 * session they look at. `undefined` means nothing usable is saved, which leaves the layout at its
 * defaults.
 */
const useClientSessionDetailsCardLayoutStorage = (
  universeId: number | undefined,
): UseClientSessionDetailsCardLayoutStorageResult => {
  const { user } = useAuthentication();
  const storageKey = `${STORAGE_KEY_PREFIX}-${universeId}-${user?.id}`;
  const [storedLayout, setStoredLayout] = useLocalStorage<ClientSessionDetailsCardLayout | null>(
    storageKey,
    null,
  );

  const layout = useMemo(() => {
    const parsedLayout = StoredLayoutSchema.safeParse(storedLayout);
    return parsedLayout.success ? parsedLayout.data : undefined;
  }, [storedLayout]);

  return [layout, setStoredLayout];
};

export default useClientSessionDetailsCardLayoutStorage;
