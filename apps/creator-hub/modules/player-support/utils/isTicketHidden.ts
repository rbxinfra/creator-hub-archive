import type { CreatorTicketSummary } from '@modules/clients/creatorCommunication';

// The service sets `hidden` after creator-communication#362 deploys. Until then the two deprecated
// reason fields mark the same tickets.
const isTicketHidden = (summary: CreatorTicketSummary | null | undefined) =>
  summary?.hidden === true ||
  // oxlint-disable-next-line typescript/no-deprecated -- fallback until creator-communication#362 deploys
  summary?.reportedToRoblox === true ||
  // oxlint-disable-next-line typescript/no-deprecated -- fallback until creator-communication#362 deploys
  summary?.forwardedToRoblox === true;

export default isTicketHidden;
