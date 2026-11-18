import { useEffect, useState } from 'react';
import { useAuthentication } from '@modules/authentication/providers';

/**
 * Where this device records that it showed the legal name information request screen. The
 * acknowledgement API has no outcome for this request, so only the device remembers it.
 */
export const identityRfiAnnouncedKey = (userId: number) =>
  `creatorWallets.${userId}.identityRfiAnnounced`;

const readAnnounced = (key: string | null): boolean => {
  if (key === null) {
    return false;
  }
  try {
    return window.localStorage.getItem(key) !== null;
  } catch {
    return false;
  }
};

const writeAnnounced = (key: string) => {
  try {
    window.localStorage.setItem(key, 'true');
  } catch {
    // Without site storage, the screen shows again on every visit while the request is open.
  }
};

const removeAnnounced = (key: string) => {
  try {
    window.localStorage.removeItem(key);
  } catch {
    // Blocked site storage has nothing to remove.
  }
};

/**
 * Returns whether the full-page legal name information request screen should show: once on this
 * device while the request is open, and for the rest of the visit in which it first shows.
 * `hasIdentityRfi` is `null` while unknown. A request that is no longer open is forgotten, so a
 * later one shows its screen again.
 */
export const useIdentityRfiAnnouncement = (hasIdentityRfi: boolean | null): boolean => {
  const { user } = useAuthentication();
  const key = user ? identityRfiAnnouncedKey(user.id) : null;
  const [stored, setStored] = useState(() => ({ key, announced: readAnnounced(key) }));
  if (stored.key !== key) {
    setStored({ key, announced: readAnnounced(key) });
  }
  const [isShownThisVisit, setIsShownThisVisit] = useState(false);
  // Once shown, the screen stays up while a refetch leaves the request unknown.
  const isShown = isShownThisVisit
    ? hasIdentityRfi !== false
    : hasIdentityRfi === true && !stored.announced;
  if (isShown && !isShownThisVisit) {
    setIsShownThisVisit(true);
  }

  useEffect(() => {
    if (key === null) {
      return;
    }
    if (isShown) {
      writeAnnounced(key);
    } else if (hasIdentityRfi === false) {
      removeAnnounced(key);
    }
  }, [hasIdentityRfi, isShown, key]);

  return isShown;
};
