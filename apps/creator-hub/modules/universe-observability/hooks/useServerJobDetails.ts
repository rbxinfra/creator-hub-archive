import { useMemo } from 'react';
import { useRouter } from 'next/router';
import { useQuery } from '@tanstack/react-query';
import { useCurrentGame } from '@modules/providers/game/GameProvider';
import { gameObservabilityApi } from '../clients/gameObservabilityApi';
import { playSessionApi } from '../clients/universeSessionMetadataApi';
import { ServerSessionSchema, type ServerSession } from '../types/ServerSession';
import useClientSessionMetadata from './useClientSessionMetadata';
import useServerJobCaptures from './useServerJobCaptures';
import useSessionPlacesWithVersions from './useSessionPlacesWithVersions';

const ANY_PLACE_VERSION = '*';
const POSITIVE_INTEGER_PATTERN = /^[1-9]\d*$/;

const parsePlaceId = (rawPlaceId: string | string[] | undefined): number | undefined => {
  const value = (Array.isArray(rawPlaceId) ? rawPlaceId[0] : rawPlaceId)?.trim();
  if (!value || !POSITIVE_INTEGER_PATTERN.test(value)) {
    return undefined;
  }
  const parsed = Number(value);
  return Number.isSafeInteger(parsed) ? parsed : undefined;
};

const escapeFilterString = (value: string): string =>
  value.replaceAll('\\', '\\\\').replaceAll('"', '\\"');

type UseServerJobDetailsParams = {
  readonly universeId: number | undefined;
  readonly jobId?: string;
  /** On the client session route, the play session supplies the job and its place. */
  readonly sessionId?: string;
};

const fetchServerInPlace = async ({
  universeId,
  placeId,
  jobId,
  signal,
}: {
  readonly universeId: number;
  readonly placeId: number;
  readonly jobId: string;
  readonly signal: AbortSignal;
}): Promise<ServerSession | undefined> => {
  const response = await gameObservabilityApi.gameServersListGameServers(
    {
      universeId,
      placeId,
      versionNumber: ANY_PLACE_VERSION,
      filter: `job_id == "${escapeFilterString(jobId)}"`,
    },
    { signal },
  );
  const server = (response.gameServers ?? []).find((candidate) => candidate.jobId === jobId);
  if (server == null) {
    return undefined;
  }

  const parseResult = ServerSessionSchema.safeParse(server);
  if (!parseResult.success) {
    console.error('Failed to parse server job response.', {
      error: parseResult.error,
      jobId,
    });
    throw parseResult.error;
  }
  // The lookup itself was scoped to this place, even when the response omits its nullable placeId.
  return { ...parseResult.data, placeId: String(placeId) };
};

/**
 * Resolves a game server's metadata (`createTime`, `terminationTime`, `playerIds`, `placeId`) from
 * `(universeId, jobId)` or the associated play session. Use the play session's recorded job
 * and place when available. Otherwise `gameServersListGameServers` needs a place, resolved in order:
 * 1. An optional `?placeId=` query parameter is tried immediately as a fast-path hint, but falls
 *    through cleanly if stale or wrong.
 * 2. Any server capture returned by `useServerJobCaptures` (authoritative, 0 extra calls).
 * 3. A play session on `jobId` via `playSessionQueryPlaySessions`.
 * 4. Fallback across the universe's known places (`rootPlaceId` + `useSessionPlacesWithVersions`).
 */
const useServerJobDetails = ({
  universeId,
  jobId: explicitJobId,
  sessionId,
}: UseServerJobDetailsParams) => {
  const { data: session, isError: isSessionError } = useClientSessionMetadata({
    universeId,
    sessionId,
  });
  const jobId = explicitJobId ?? session?.jobId;
  const hasIdentity = universeId != null && universeId > 0 && Boolean(jobId);
  const router = useRouter();
  const knownPlaceId = parsePlaceId(session?.placeId);
  const queryPlaceId =
    knownPlaceId === undefined && router?.isReady ? parsePlaceId(router.query?.placeId) : undefined;
  const { gameDetails } = useCurrentGame();
  const captures = useServerJobCaptures({
    universeId: hasIdentity ? universeId : undefined,
    jobId: hasIdentity ? jobId : undefined,
  });

  // Fast-path hint: when `?placeId=` is present, check it immediately in parallel with captures.
  // Returns `null` on miss/error so a stale or hand-edited query param can recover via fallbacks.
  const hintServerQuery = useQuery({
    queryKey: ['universe-observability', 'server-job-hint', { universeId, jobId, queryPlaceId }],
    queryFn: async ({ signal }): Promise<ServerSession | null> => {
      if (universeId == null || !jobId || queryPlaceId === undefined) {
        return null;
      }
      try {
        return (
          (await fetchServerInPlace({ universeId, placeId: queryPlaceId, jobId, signal })) ?? null
        );
      } catch (error) {
        if (signal.aborted) {
          throw error;
        }
        return null;
      }
    },
    enabled: hasIdentity && queryPlaceId !== undefined,
  });

  const hasHintMatch = hintServerQuery.data != null;
  const isWaitingForHint = hasIdentity && queryPlaceId !== undefined && hintServerQuery.isPending;

  // Only look up a play session for `placeId` if the hint missed (or wasn't given) and captures
  // settled without providing a `placeId`.
  const needsPlaySessionPlaceLookup =
    hasIdentity &&
    knownPlaceId === undefined &&
    !hasHintMatch &&
    !isWaitingForHint &&
    !captures.isPending &&
    captures.placeId === undefined;
  const playSessionPlaceQuery = useQuery({
    queryKey: ['universe-observability', 'server-job-place-id', { universeId, jobId }] as const,
    queryFn: async ({ signal }): Promise<number | null> => {
      if (universeId == null || !jobId) {
        return null;
      }
      const response = await playSessionApi.playSessionQueryPlaySessions(
        {
          universeId,
          playSessionQueryPlaySessionsRequest: { jobIds: [jobId] },
        },
        { signal },
      );
      const rawPlaceId = response.playSessions?.[0]?.placeId;
      const parsedPlaceId = rawPlaceId === undefined ? Number.NaN : Number(rawPlaceId);
      return Number.isSafeInteger(parsedPlaceId) && parsedPlaceId > 0 ? parsedPlaceId : null;
    },
    enabled: needsPlaySessionPlaceLookup,
  });

  const authoritativePlaceId =
    knownPlaceId ?? captures.placeId ?? playSessionPlaceQuery.data ?? undefined;
  const needsPlaceListFallback =
    needsPlaySessionPlaceLookup &&
    !playSessionPlaceQuery.isPending &&
    authoritativePlaceId === undefined;
  const placesQuery = useSessionPlacesWithVersions(needsPlaceListFallback ? universeId : undefined);

  const rootPlaceId = gameDetails?.rootPlaceId;
  const candidatePlaceIds = useMemo<readonly number[]>(() => {
    if (hasHintMatch) {
      return [];
    }
    if (authoritativePlaceId !== undefined) {
      return [authoritativePlaceId];
    }
    if (!needsPlaceListFallback) {
      return [];
    }
    const candidates = new Set<number>();
    if (rootPlaceId != null && rootPlaceId > 0) {
      candidates.add(rootPlaceId);
    }
    if (placesQuery.data) {
      Object.keys(placesQuery.data).forEach((rawId) => {
        const parsed = Number(rawId);
        if (Number.isSafeInteger(parsed) && parsed > 0) {
          candidates.add(parsed);
        }
      });
    }
    // Skip a `?placeId=` we already checked in `hintServerQuery` and confirmed missed.
    if (queryPlaceId !== undefined) {
      candidates.delete(queryPlaceId);
    }
    return [...candidates];
  }, [
    authoritativePlaceId,
    hasHintMatch,
    needsPlaceListFallback,
    placesQuery.data,
    queryPlaceId,
    rootPlaceId,
  ]);

  const canQueryServer =
    hasIdentity &&
    !hasHintMatch &&
    !isWaitingForHint &&
    (authoritativePlaceId !== undefined ||
      (needsPlaceListFallback && !placesQuery.isPending && candidatePlaceIds.length > 0));

  const serverQuery = useQuery({
    queryKey: [
      'universe-observability',
      'server-job-details',
      { universeId, jobId, candidatePlaceIds },
    ] as const,
    queryFn: async ({ signal }): Promise<ServerSession> => {
      if (universeId == null || !jobId || candidatePlaceIds.length === 0) {
        throw new Error('A universe, place, and job ID are required to load server details.');
      }

      let lastError: Error | undefined;
      for (const placeId of candidatePlaceIds) {
        try {
          const server = await fetchServerInPlace({ universeId, placeId, jobId, signal });
          if (server !== undefined) {
            return server;
          }
        } catch (error) {
          if (signal.aborted) {
            throw error;
          }
          lastError = error instanceof Error ? error : new Error(String(error));
        }
      }
      if (lastError !== undefined) {
        throw lastError;
      }
      throw new Error('No game server was returned for the server job.');
    },
    enabled: canQueryServer,
  });

  const server = hintServerQuery.data ?? serverQuery.data;
  const dataUpdatedAt = hasHintMatch ? hintServerQuery.dataUpdatedAt : serverQuery.dataUpdatedAt;
  const hasNoCandidatePlaces =
    !hasHintMatch &&
    needsPlaceListFallback &&
    !placesQuery.isPending &&
    candidatePlaceIds.length === 0;
  const isResolvingPlace =
    hasIdentity &&
    !hasHintMatch &&
    (isWaitingForHint ||
      (authoritativePlaceId === undefined &&
        (captures.isPending ||
          (needsPlaySessionPlaceLookup && playSessionPlaceQuery.isPending) ||
          (needsPlaceListFallback && placesQuery.isPending))));
  const isIdentityError =
    sessionId !== undefined && !jobId && (isSessionError || session !== undefined);
  const isError =
    isIdentityError || (!hasHintMatch && (hasNoCandidatePlaces || serverQuery.isError));
  const isPending = !hasHintMatch && !isError && (isResolvingPlace || serverQuery.isPending);

  return {
    data: server,
    jobId,
    captureRanges: captures.data,
    areCapturesPending: hasIdentity && captures.isPending,
    placeId: parsePlaceId(server?.placeId ?? undefined) ?? authoritativePlaceId,
    dataUpdatedAt,
    isPending,
    isError,
  };
};

export default useServerJobDetails;
