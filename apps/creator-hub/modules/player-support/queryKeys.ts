import type {
  CreatorTicketReadFilter,
  CreatorTicketSpamFilter,
  CreatorTicketUpdateTimeSortOrder,
  TicketCategory,
  TicketStatus,
} from '@modules/clients/creatorCommunication';

export interface PlayerSupportTicketsQueryKeyParams {
  universeId: number;
  status: TicketStatus;
  query?: string;
  readFilter?: CreatorTicketReadFilter;
  category?: TicketCategory;
  /** Inclusive bounds on the ticket's updated time, as RFC 3339 strings. */
  startTime?: string;
  endTime?: string;
  pageToken?: string;
  pageSize: number;
  updateTimeSortOrder: CreatorTicketUpdateTimeSortOrder;
  spamFilter?: CreatorTicketSpamFilter;
}

/** Position of `spamFilter` in the tickets query key, for cache updates that read it back. */
export const PLAYER_SUPPORT_QUERY_SPAM_FILTER_INDEX = 11;

const getPlayerSupportTicketsQueryKey = ({
  universeId,
  status,
  query,
  readFilter,
  category,
  startTime,
  endTime,
  pageToken,
  pageSize,
  updateTimeSortOrder,
  spamFilter,
}: PlayerSupportTicketsQueryKeyParams) =>
  [
    'playerSupportTickets',
    universeId,
    status,
    query,
    readFilter,
    category,
    startTime,
    endTime,
    pageToken,
    pageSize,
    updateTimeSortOrder,
    spamFilter,
  ] as const;

export const getPlayerSupportTicketDetailQueryKey = (creatorTicketId: string) =>
  ['playerSupportTicketDetail', creatorTicketId] as const;

export const getPlayerSupportTicketTranslationQueryKey = (
  ticketId: string,
  creatorId: string,
  locale: string,
  sourceSnapshot: string,
  sessionId: number,
) =>
  [
    'playerSupportTicketTranslation',
    ticketId,
    creatorId,
    locale,
    sourceSnapshot,
    sessionId,
  ] as const;

export const getPlayerSupportTicketTitleTranslationsQueryKey = (scope: string, sessionId: number) =>
  ['playerSupportTitleTranslations', scope, sessionId] as const;

export const getPlayerSupportTicketUsernamesQueryKey = (userIds: readonly number[]) =>
  ['playerSupportTicketUsernames', [...userIds].toSorted((a, b) => a - b)] as const;

export const getPlayerSupportCaptureUrlsQueryKey = (assetIds: readonly number[]) =>
  ['playerSupportCaptureUrls', assetIds] as const;

export const getPlayerSupportCaptureTimesQueryKey = (assetIds: readonly number[]) =>
  ['playerSupportCaptureTimes', assetIds] as const;

export default getPlayerSupportTicketsQueryKey;
