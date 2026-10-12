import { useQueries } from '@tanstack/react-query';
import { StatusCodes } from '@rbx/core';
import creatorTransparencyClient from '@modules/clients/creatorTransparency';
import getResponseFromError from '@modules/clients/utils/getResponseFromError';
import { getGameViolationsQueryKey } from './useGameViolations';

type Game = { id: number; name: string };

const useGamesViolations = (games: Game[]) =>
  useQueries({
    queries: games.map((game) => ({
      queryKey: getGameViolationsQueryKey(game.id),
      queryFn: () => creatorTransparencyClient.listUniverseViolations(game.id),
    })),
    combine: (results) => ({
      isPending: results.some(({ isPending }) => isPending),
      // CTS forbids the group's games the user can't edit; those games are left out of the list.
      isError: results.some(
        ({ error }) => error && getResponseFromError(error)?.status !== StatusCodes.FORBIDDEN,
      ),
      refetch: () => Promise.all(results.map(({ refetch }) => refetch())),
      violations: results
        .flatMap(({ data }, index) =>
          (data?.items ?? []).map((violation) => ({ ...violation, game: games[index] })),
        )
        .sort((a, b) => (b.createdAt?.getTime() ?? 0) - (a.createdAt?.getTime() ?? 0)),
    }),
  });

export default useGamesViolations;
