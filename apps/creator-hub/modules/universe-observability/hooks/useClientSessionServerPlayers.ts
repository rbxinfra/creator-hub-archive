import { useQuery } from '@tanstack/react-query';
import usersClient from '@modules/clients/users';
import { ServerPlayerSchema, type ServerPlayer } from '../types/ServerSession';
import useClientSessionServer from './useClientSessionServer';
import useServerJobDetails from './useServerJobDetails';

const USER_LOOKUP_BATCH_SIZE = 50;
const NO_PLAYERS: readonly ServerPlayer[] = [];

const fetchServerPlayers = async (playerIds: readonly number[]): Promise<ServerPlayer[]> => {
  const requests: ReturnType<typeof usersClient.getUsersByIds>[] = [];
  for (let start = 0; start < playerIds.length; start += USER_LOOKUP_BATCH_SIZE) {
    requests.push(
      usersClient.getUsersByIds(playerIds.slice(start, start + USER_LOOKUP_BATCH_SIZE)),
    );
  }
  const responses = await Promise.all(requests);
  const playersById = new Map<number, ServerPlayer>();
  responses
    .flatMap((response) => response.data ?? [])
    .forEach((user) => {
      const parseResult = ServerPlayerSchema.safeParse(user);
      if (parseResult.success) {
        playersById.set(parseResult.data.id, parseResult.data);
      }
    });
  return playerIds.map((id) => playersById.get(id) ?? { id });
};

type UseClientSessionServerPlayersParams = {
  readonly universeId: number | undefined;
  readonly sessionId: string | undefined;
  readonly jobId?: string;
};

/**
 * The players on the game server a client session ran on (or a dedicated server job), with the
 * names the users service gives them. Like the server's own list, this is who is on the server now,
 * or who was on it last once it shut down, rather than everyone who played there.
 */
const useClientSessionServerPlayers = ({
  universeId,
  sessionId,
  jobId,
}: UseClientSessionServerPlayersParams) => {
  const isDirectServerJob = jobId !== undefined;
  const clientServerQuery = useClientSessionServer({
    universeId: isDirectServerJob ? undefined : universeId,
    sessionId: isDirectServerJob ? undefined : sessionId,
    isEnabled: !isDirectServerJob,
  });
  const directServerQuery = useServerJobDetails({
    universeId: isDirectServerJob ? universeId : undefined,
    jobId,
    isEnabled: isDirectServerJob,
  });
  const serverQuery = isDirectServerJob ? directServerQuery : clientServerQuery;
  const playerIds = serverQuery.data?.playerIds;
  const hasPlayers = playerIds !== undefined && playerIds.length > 0;
  const playersQuery = useQuery({
    queryKey: ['universe-observability', 'client-session-server-players', { playerIds }],
    queryFn: () => fetchServerPlayers(playerIds ?? []),
    enabled: hasPlayers,
  });
  const isError = serverQuery.isError || playersQuery.isError;

  return {
    server: serverQuery.data,
    players: (hasPlayers ? playersQuery.data : undefined) ?? NO_PLAYERS,
    isError,
    isLoading: !isError && (serverQuery.isPending || (hasPlayers && playersQuery.isPending)),
  };
};

export default useClientSessionServerPlayers;
