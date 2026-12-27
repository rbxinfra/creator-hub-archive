import { useCallback, useMemo } from 'react';
import { useLocalStorage } from '@rbx/react-utilities';
import { useAuthentication } from '@modules/authentication/providers';
import type { CreatorAcknowledgment } from '@modules/clients/creatorTransparency';

export const OVERLAY_PREFIX = 'creatorTransparencyAcknowledgments.dismissed.overlay';
export const BANNER_PREFIX = 'creatorTransparencyAcknowledgments.dismissed.banner';

type AckHook = () => {
  dismissAcks: (acks: readonly CreatorAcknowledgment[]) => void;
  filterAcks: (acks: readonly CreatorAcknowledgment[]) => CreatorAcknowledgment[];
};

// Overlay and banner acks are dismissed separately and stored under separate prefixes.
// Logic is deduplicated.
const makeAckHook: (prefix: string) => AckHook = (prefix) => () => {
  const { user } = useAuthentication();
  const localStorageKey = `${prefix}.${user?.id ?? 'anonymous'}`;
  const [dismissed, setDismissed] = useLocalStorage<string[]>(localStorageKey, []);

  const dismissAcks = useCallback(
    (acks: readonly CreatorAcknowledgment[]) => {
      setDismissed((prev) => [...new Set([...prev, ...acks.map((ack) => ack.id ?? '')])]);
    },
    [setDismissed],
  );

  const filterAcks = useMemo(() => {
    const dismissedSet = new Set(dismissed);
    return (acks: readonly CreatorAcknowledgment[]) =>
      acks.filter((ack) => !dismissedSet.has(ack.id ?? ''));
  }, [dismissed]);

  return {
    dismissAcks,
    filterAcks,
  };
};

/**
 * Persists which creator acknowledgments the current user has dismissed so the
 * overlay / banner does not reappear after a reload or a full page navigation. The stored
 * shape is a list of acknowledgment IDs so later criteria (expiry, type, etc.)
 * can be layered on without changing the key.
 */

export const useOverlayAcknowledgmentsLocalStorage = makeAckHook(OVERLAY_PREFIX);
export const useBannerAcknowledgmentsLocalStorage = makeAckHook(BANNER_PREFIX);
