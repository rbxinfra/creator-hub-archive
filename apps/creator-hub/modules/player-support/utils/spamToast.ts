import { PlayerSupportSpamChange } from './spamTicketCache';

export const getSpamChangeMessage = (
  translate: (key: string, args?: Record<string, string>) => string,
  change: PlayerSupportSpamChange,
  count: number,
): string => {
  const args = { count: String(count) };
  if (change === PlayerSupportSpamChange.MarkedAsSpam) {
    return count === 1
      ? translate('Message.PlayerSupport.MarkedAsSpam')
      : translate('Message.PlayerSupport.MultipleMarkedAsSpam', args);
  }
  if (change === PlayerSupportSpamChange.MarkedAsNotSpam) {
    return count === 1
      ? translate('Message.PlayerSupport.MarkedAsNotSpam')
      : translate('Message.PlayerSupport.MultipleMarkedAsNotSpam', args);
  }
  return count === 1
    ? translate('Message.PlayerSupport.SupportRequestDeleted')
    : translate('Message.PlayerSupport.SupportRequestsDeleted', args);
};

let pendingSpamChange: PlayerSupportSpamChange | undefined;

/** Hands a spam change made on the ticket details page to the list page it navigates to. */
export const setPendingSpamChangeToast = (change: PlayerSupportSpamChange) => {
  pendingSpamChange = change;
};

export const getPendingSpamChangeToast = (): PlayerSupportSpamChange | undefined =>
  pendingSpamChange;

export const clearPendingSpamChangeToast = () => {
  pendingSpamChange = undefined;
};
