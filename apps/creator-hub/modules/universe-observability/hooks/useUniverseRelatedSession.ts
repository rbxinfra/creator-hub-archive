import { useRouter } from 'next/router';
import { uninitializedUniverseId } from '@modules/miscellaneous/common';
import { useCurrentGame } from '@modules/providers/game/GameProvider';

const SESSION_DETAILS_ROUTE = '/observability/client-sessions/[sessionId]';

const useUniverseRelatedSession = () => {
  const { pathname, query } = useRouter();
  const { gameDetails, isErrorLoadingGame, isLoadingGame } = useCurrentGame();
  const loadedUniverseId = gameDetails?.id;
  const hasUniverseId = loadedUniverseId != null;
  // Next.js copies a `?sessionId=` query param into `query` too. Only the path segment on the
  // details route is a session to open; the browser ignores that query param.
  const routeSessionId = typeof query.sessionId === 'string' ? query.sessionId : undefined;
  const sessionId = pathname.endsWith(SESSION_DETAILS_ROUTE) ? routeSessionId : undefined;
  const routeUniverseId = typeof query.id === 'string' ? Number(query.id) : undefined;
  // `GameProvider` stays mounted across experience pages, and while it fetches the experience a new
  // URL points at, it keeps serving the previous one's details without reporting a load. Pages built
  // on this hook would otherwise spend that moment querying the previous experience under the new
  // URL. That includes the session browser deciding which saved filters to restore, whose place,
  // version, and event filters only make sense for the experience they came from. Until the loaded
  // experience is the one in the URL, it reports no universe and a load in progress. The pages then
  // show their loading state, and mount fresh for the new experience once it arrives.
  const isLoadedUniverseForRoute = loadedUniverseId != null && loadedUniverseId === routeUniverseId;

  return {
    universeId: isLoadedUniverseForRoute ? loadedUniverseId : uninitializedUniverseId,
    sessionId,
    isErrorLoadingUniverse: isErrorLoadingGame ? true : !hasUniverseId,
    isLoadingUniverse: isLoadingGame || (hasUniverseId && !isLoadedUniverseForRoute),
  };
};

export default useUniverseRelatedSession;
