import { useCallback } from 'react';
import { useLocalStorage } from '@rbx/react-utilities';
import { useAuthentication } from '@modules/authentication/providers';
import type { ViolationDetails } from '@modules/clients/creatorTransparency';

export const seenViolationsKey = (userId: number) => `gameAppeals.${userId}.seenViolations`;

type SeenViolations = Record<string, number>;

// The time of the violation's newest event: the violation itself, or an appeal being sent or decided.
export const getLatestActivityAt = (violation: ViolationDetails) =>
  Math.max(
    violation.createdAt?.getTime() ?? 0,
    ...violation.appeals.flatMap((appeal) => [
      appeal.createdAt.getTime(),
      appeal.decidedAt?.getTime() ?? 0,
    ]),
  );

const isSeenViolations = (value: unknown): value is SeenViolations =>
  typeof value === 'object' && value !== null && !Array.isArray(value);

const useSeenViolations = () => {
  const { user } = useAuthentication();
  const [stored, setStored] = useLocalStorage<unknown>(seenViolationsKey(user?.id ?? -1), {});
  // A malformed value counts as nothing seen, so issues show as new rather than break the list.
  const seenViolations = isSeenViolations(stored) ? stored : {};

  const hasUnseenActivity = (violationId: string, latestActivityAt: number | undefined) =>
    latestActivityAt !== undefined && latestActivityAt > (seenViolations[violationId] ?? -1);

  const markViolationSeen = useCallback(
    (violationId: string, latestActivityAt: number) => {
      setStored((previous: unknown) => ({
        ...(isSeenViolations(previous) ? previous : {}),
        [violationId]: latestActivityAt,
      }));
    },
    [setStored],
  );

  return { hasUnseenActivity, markViolationSeen };
};

export default useSeenViolations;
