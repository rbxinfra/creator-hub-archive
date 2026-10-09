import { useQuery } from '@tanstack/react-query';
import { gameObservabilityApi } from '../clients/gameObservabilityApi';
import useClientSessionMetadata from './useClientSessionMetadata';

export type ClientSessionServer = {
  readonly jobId: string;
  readonly createTime: Date;
  /** `null` while the server is still running. */
  readonly terminationTime: Date | null;
};

type UseClientSessionServerParams = {
  readonly universeId: number | undefined;
  readonly sessionId: string | undefined;
  readonly isEnabled?: boolean;
};

/**
 * The game server a client session ran on, found the same way the server details page finds it:
 * the session's place and job, looked up through the server list. Shut-down servers stay listed,
 * so a session whose server has since closed still resolves to it.
 */
const useClientSessionServer = ({
  universeId,
  sessionId,
  isEnabled = true,
}: UseClientSessionServerParams) => {
  const { data: metadata } = useClientSessionMetadata({ universeId, sessionId });
  const placeId = metadata?.placeId;
  const jobId = metadata?.jobId;

  return useQuery({
    queryKey: ['universe-observability', 'client-session-server', { universeId, placeId, jobId }],
    queryFn: async ({ signal }): Promise<ClientSessionServer> => {
      if (universeId == null || placeId == null || jobId == null) {
        throw new Error('A universe, place, and job ID are required to load a session server.');
      }

      const response = await gameObservabilityApi.gameServersListGameServers(
        {
          universeId,
          placeId: Number(placeId),
          versionNumber: '*',
          filter: `job_id == "${jobId.replaceAll('"', '\\"')}"`,
        },
        { signal },
      );
      const server = (response.gameServers ?? []).find((candidate) => candidate.jobId === jobId);
      if (server?.createTime == null) {
        throw new Error('No game server was returned for the client session job.');
      }

      return {
        jobId,
        createTime: new Date(server.createTime),
        terminationTime: server.terminationTime == null ? null : new Date(server.terminationTime),
      };
    },
    enabled: isEnabled && universeId != null && universeId > 0 && !!placeId && !!jobId,
  });
};

export default useClientSessionServer;
