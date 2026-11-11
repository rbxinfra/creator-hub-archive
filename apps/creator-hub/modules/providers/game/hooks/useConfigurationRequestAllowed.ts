import { useCurrentGame } from '../GameProvider';
import useUniverseConfigurationAccessQuery from './useUniverseConfigurationAccessQuery';

/**
 * Whether the current game's universe configuration (develop
 * `/v1/universes/{universeId}/configuration`) should be requested.
 *
 * - While the game provider is still checking configure access, wait.
 * - Skip only when the check was explicitly denied (`canConfigure === false`, a 403).
 * - Request when access was confirmed, or when the check itself failed
 *   (`canConfigure === null` after loading, e.g. a 500 or network error), so a transient
 *   failure does not hide data the endpoint could still return.
 *
 * `canConfigure` is cached for the session, so a denial is re-checked once per page visit
 * (shared by every caller on the page) before the request is skipped: a user given configure
 * access since then gets the data without reloading. While the re-check runs, wait. If it fails
 * for another reason, request, the same as when the cached check failed.
 */
export default function useConfigurationRequestAllowed(): boolean {
  const { isLoadingGame, canConfigure, gameDetails } = useCurrentGame();
  const { data: hasConfigureAccess, isPending: isRecheckingAccess } =
    useUniverseConfigurationAccessQuery(gameDetails?.id, {
      enabled: !isLoadingGame && canConfigure === false,
    });

  if (isLoadingGame) {
    return false;
  }
  if (canConfigure !== false) {
    return true;
  }
  return !isRecheckingAccess && hasConfigureAccess !== false;
}
