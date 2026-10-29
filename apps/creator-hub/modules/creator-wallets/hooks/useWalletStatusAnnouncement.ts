import { useCallback, useEffect, useMemo, useState } from 'react';
import { useLocalStorage } from '@rbx/react-utilities';
import { useAuthentication } from '@modules/authentication/providers';
import { isWalletAccountOpen, type OnboardingStatus } from '../types/creatorWalletsApi';

/** Statuses whose full-page screen is shown once per creator. */
export type AnnouncedOutcome = 'requestedForInformation' | 'walletOpen' | 'rejected';

const AnnouncedOutcomes: readonly AnnouncedOutcome[] = [
  'requestedForInformation',
  'walletOpen',
  'rejected',
];

export const announcedOutcomesKey = (userId: number) =>
  `creatorWallets.${userId}.announcedOutcomes`;

const isAnnouncedOutcome = (value: unknown): value is AnnouncedOutcome =>
  AnnouncedOutcomes.some((outcome) => outcome === value);

/** Malformed or foreign values count as nothing seen, so a screen is shown rather than lost. */
export const parseAnnouncedOutcomes = (value: unknown): AnnouncedOutcome[] =>
  Array.isArray(value) ? value.filter(isAnnouncedOutcome) : [];

// The hook's value can lag one render behind a changed key, so writes merge with a fresh read.
const readAnnouncedOutcomes = (key: string): AnnouncedOutcome[] => {
  try {
    const item = window.localStorage.getItem(key);
    return item ? parseAnnouncedOutcomes(JSON.parse(item)) : [];
  } catch {
    return [];
  }
};

export const getAnnouncedOutcome = (status: OnboardingStatus | null): AnnouncedOutcome | null => {
  if (status === 'requestedForInformation') {
    return 'requestedForInformation';
  }
  if (isWalletAccountOpen(status)) {
    return 'walletOpen';
  }
  if (status === 'rejected') {
    return 'rejected';
  }
  return null;
};

/**
 * Returns `outcome` while its screen should show: the first time this creator sees it, and for the
 * rest of that visit. It counts as seen as soon as it renders. Without a signed-in user nothing is
 * stored, so the screen shows on every visit rather than never.
 */
export const useWalletStatusAnnouncement = (
  outcome: AnnouncedOutcome | null,
): AnnouncedOutcome | null => {
  const { user } = useAuthentication();
  const userId = user?.id;
  const key = announcedOutcomesKey(userId ?? -1);
  const [stored, setStored] = useLocalStorage<unknown>(key, []);
  const seen = useMemo(
    () => (userId === undefined ? [] : parseAnnouncedOutcomes(stored)),
    [stored, userId],
  );
  const [shownOutcome, setShownOutcome] = useState<AnnouncedOutcome | null>(null);
  const announcement =
    outcome !== null && (shownOutcome === outcome || !seen.includes(outcome)) ? outcome : null;
  if (announcement !== null && announcement !== shownOutcome) {
    setShownOutcome(announcement);
  }

  useEffect(() => {
    if (announcement === null || userId === undefined) {
      return;
    }
    const persisted = readAnnouncedOutcomes(key);
    if (!persisted.includes(announcement)) {
      setStored([...persisted, announcement]);
    }
  }, [announcement, key, setStored, userId]);

  return announcement;
};

/** Forgets which screens this creator has seen, e.g. after their application is discarded. */
export const useResetWalletStatusAnnouncements = () => {
  const { user } = useAuthentication();
  const userId = user?.id;
  const [, setStored] = useLocalStorage<unknown>(announcedOutcomesKey(userId ?? -1), []);
  return useCallback(() => {
    if (userId !== undefined) {
      setStored([]);
    }
  }, [setStored, userId]);
};
