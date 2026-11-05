import { useEffect, useRef, useState } from 'react';
import { useAuthentication } from '@modules/authentication/providers';
import {
  AnnouncedOnboardingOutcome,
  isWalletAccountOpen,
  type OnboardingStatus,
} from '../types/creatorWalletsApi';
import { useAcknowledgeOnboardingStatus } from './useCreatorWalletsApi';

/** Statuses whose full-page screen is shown once per wallet. */
export type AnnouncedOutcome = 'requestedForInformation' | 'walletOpen' | 'rejected';

const AnnouncedOutcomes: readonly AnnouncedOutcome[] = [
  'requestedForInformation',
  'walletOpen',
  'rejected',
];

/**
 * Where this device records the screens it showed until the server confirms their
 * acknowledgement, so a failed acknowledgement does not show the screen again on every visit.
 */
export const announcedOutcomesKey = (userId: number) =>
  `creatorWallets.${userId}.announcedOutcomes`;

const ContractOutcomes: Record<AnnouncedOutcome, AnnouncedOnboardingOutcome> = {
  requestedForInformation: AnnouncedOnboardingOutcome.RequestedForInformation,
  walletOpen: AnnouncedOnboardingOutcome.WalletOpen,
  rejected: AnnouncedOnboardingOutcome.Rejected,
};

/** The contract's name for an outcome, as sent to and returned by the acknowledgement API. */
export const toAnnouncedOnboardingOutcome = (
  outcome: AnnouncedOutcome,
): AnnouncedOnboardingOutcome => ContractOutcomes[outcome];

const isAnnouncedOutcome = (value: unknown): value is AnnouncedOutcome =>
  AnnouncedOutcomes.some((outcome) => outcome === value);

/** Malformed or foreign values count as nothing seen, so a screen is shown rather than lost. */
export const parseAnnouncedOutcomes = (value: unknown): AnnouncedOutcome[] =>
  Array.isArray(value) ? value.filter(isAnnouncedOutcome) : [];

interface LocalAnnouncedOutcomes {
  key: string | null;
  /** `null` when nothing is stored under `key`. */
  outcomes: AnnouncedOutcome[] | null;
}

const readLocalAnnouncedOutcomes = (key: string | null): LocalAnnouncedOutcomes => {
  if (key === null) {
    return { key, outcomes: null };
  }
  try {
    const item = window.localStorage.getItem(key);
    return { key, outcomes: item === null ? null : parseAnnouncedOutcomes(JSON.parse(item)) };
  } catch {
    return { key, outcomes: [] };
  }
};

const writeLocalAnnouncedOutcomes = (key: string, outcomes: AnnouncedOutcome[]) => {
  try {
    window.localStorage.setItem(key, JSON.stringify(outcomes));
  } catch {
    // Without site storage, the screen shows again until an acknowledgement succeeds.
  }
};

const removeLocalAnnouncedOutcomes = (key: string) => {
  try {
    window.localStorage.removeItem(key);
  } catch {
    // Blocked site storage has nothing to remove.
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
 * Returns `outcome` while its screen should show: until the creator acknowledges it, and for the
 * rest of the visit in which it first shows. Showing it records it on this device and acknowledges
 * it on the server. An outcome this device already showed is acknowledged again without showing
 * it, and the device's record is removed once an acknowledgement succeeds.
 */
export const useWalletStatusAnnouncement = (
  outcome: AnnouncedOutcome | null,
  acknowledgedStatus: AnnouncedOnboardingOutcome | undefined,
): AnnouncedOutcome | null => {
  const { user } = useAuthentication();
  const localKey = user ? announcedOutcomesKey(user.id) : null;
  const [local, setLocal] = useState(() => readLocalAnnouncedOutcomes(localKey));
  if (local.key !== localKey) {
    setLocal(readLocalAnnouncedOutcomes(localKey));
  }
  const { mutate: acknowledge } = useAcknowledgeOnboardingStatus();
  const acknowledgementsSent = useRef(new Set<AnnouncedOutcome>());
  const [shownOutcome, setShownOutcome] = useState<AnnouncedOutcome | null>(null);
  const shownOnThisDevice = outcome !== null && local.outcomes?.includes(outcome) === true;
  const acknowledged =
    outcome !== null && toAnnouncedOnboardingOutcome(outcome) === acknowledgedStatus;
  const announcement =
    outcome !== null && (shownOutcome === outcome || (!acknowledged && !shownOnThisDevice))
      ? outcome
      : null;
  if (announcement !== null && announcement !== shownOutcome) {
    setShownOutcome(announcement);
  }

  useEffect(() => {
    if (outcome === null) {
      return;
    }
    const { key, outcomes } = local;
    const removeLocal = () => {
      if (key !== null) {
        removeLocalAnnouncedOutcomes(key);
      }
    };
    if (acknowledged) {
      if (outcomes !== null) {
        removeLocal();
      }
      return;
    }
    // A ref rather than state, so Strict Mode's repeated effects and later renders send it once.
    if (acknowledgementsSent.current.has(outcome)) {
      return;
    }
    acknowledgementsSent.current.add(outcome);
    if (key !== null && !shownOnThisDevice) {
      writeLocalAnnouncedOutcomes(key, [...(outcomes ?? []), outcome]);
    }
    acknowledge({ status: toAnnouncedOnboardingOutcome(outcome) }, { onSuccess: removeLocal });
  }, [acknowledge, acknowledged, local, outcome, shownOnThisDevice]);

  return announcement;
};
