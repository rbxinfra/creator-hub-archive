import { useQuery } from '@tanstack/react-query';
import type { PlaySession } from '@rbx/client-universe-session-metadata-service/v1';
import { playSessionApi } from '../clients/universeSessionMetadataApi';
import { ClientSessionSchema, type ClientSession } from '../types/ClientSession';

export type UseClientSessionMetadataParams = {
  readonly universeId: number | undefined;
  readonly sessionId: string | undefined;
};

export const getClientSessionMetadataQueryKey = ({
  universeId,
  sessionId,
}: UseClientSessionMetadataParams) =>
  ['universe-observability', 'client-session-metadata', { universeId, sessionId }] as const;

const parseClientSession = (session: PlaySession): ClientSession => {
  const parseResult = ClientSessionSchema.safeParse({
    ...session,
    id: session.playSessionId,
  });
  if (!parseResult.success) {
    console.error('Failed to parse client session metadata response.', {
      error: parseResult.error,
      playSessionId: session.playSessionId,
    });
    throw parseResult.error;
  }

  return parseResult.data;
};

const useClientSessionMetadata = ({ universeId, sessionId }: UseClientSessionMetadataParams) => {
  return useQuery({
    queryKey: getClientSessionMetadataQueryKey({ universeId, sessionId }),
    queryFn: async ({ signal }) => {
      if (universeId == null) {
        throw new Error('A universe ID is required to load client session metadata.');
      }
      if (sessionId == null) {
        throw new Error('A session ID is required to load client session metadata.');
      }

      const response = await playSessionApi.playSessionQueryPlaySessions(
        {
          universeId,
          playSessionQueryPlaySessionsRequest: { playSessionIds: [sessionId] },
        },
        { signal },
      );
      const session = (response.playSessions ?? [])[0];
      if (session == null) {
        throw new Error('No client session metadata was returned for the requested session.');
      }

      return session;
    },
    enabled: universeId != null && universeId > 0 && sessionId != null && sessionId.length > 0,
    select: parseClientSession,
  });
};

export default useClientSessionMetadata;
