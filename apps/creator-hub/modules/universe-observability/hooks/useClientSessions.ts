import { useQuery } from '@tanstack/react-query';
import type {
  PlaySession,
  PlaySessionQueryPlaySessionsRequest,
} from '@rbx/client-universe-session-metadata-service/v1';
import { playSessionApi } from '../clients/universeSessionMetadataApi';
import { ClientSessionSchema, type ClientSession } from '../types/ClientSession';
import type { SessionFilterOptions } from '../types/Filters';

export type UseClientSessionsParams = SessionFilterOptions & {
  readonly universeId: number | undefined;
};

const getClientSessionsQueryKey = ({ universeId, ...filterOptions }: UseClientSessionsParams) =>
  ['universe-observability', 'client-sessions', { universeId, ...filterOptions }] as const;

const parseClientSession = (session: PlaySession): ClientSession[] => {
  const parseResult = ClientSessionSchema.safeParse({
    ...session,
    id: session.playSessionId,
  });
  if (!parseResult.success) {
    console.error('Failed to parse client session response.', {
      error: parseResult.error,
      playSessionId: session.playSessionId,
    });
    return [];
  }

  return [parseResult.data];
};

// Module-level so React Query reruns it only when the response changes, not on every render;
// tables paginating these rows rely on the array keeping its identity between renders.
const selectClientSessions = (sessions: PlaySession[]): ClientSession[] =>
  sessions.flatMap(parseClientSession);

// The play-session-query endpoint has no cursor and caps its result set (currently 500 rows),
// so this hook fetches the full capped list once and the table paginates over it client-side.
const useClientSessions = ({ universeId, ...filterOptions }: UseClientSessionsParams) => {
  return useQuery({
    queryKey: getClientSessionsQueryKey({ universeId, ...filterOptions }),
    queryFn: async ({ signal }) => {
      if (universeId == null) {
        throw new Error('A universe ID is required to load client sessions.');
      }

      const response = await playSessionApi.playSessionQueryPlaySessions(
        {
          universeId,
          playSessionQueryPlaySessionsRequest:
            filterOptions satisfies PlaySessionQueryPlaySessionsRequest,
        },
        { signal },
      );

      return response.playSessions ?? [];
    },
    enabled: universeId != null && universeId > 0,
    select: selectClientSessions,
  });
};

export default useClientSessions;
