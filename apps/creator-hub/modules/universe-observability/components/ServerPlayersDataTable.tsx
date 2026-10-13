/* oxlint-disable typescript/no-deprecated -- Client Sessions explicitly opts into evaluating the experimental AdaptiveDataTable. */

import type { FC } from 'react';
import { useMemo, useState } from 'react';
import type {
  AdaptiveDataTableNavigation,
  AdaptiveDataTableSort,
  AdaptiveDataTableValueCell,
  TableStyleMode,
} from '@rbx/analytics-ui';
import { AdaptiveDataTable } from '@rbx/analytics-ui';
import { Badge, Button } from '@rbx/foundation-ui';
import { useTranslation } from '@rbx/intl';
import { ReturnPolicy, ThumbnailTypes } from '@rbx/thumbnails';
import useTranslationWrapper from '@modules/analytics-translations/useTranslationWrapper';
import withNamespaceSwitchedTranslation from '@modules/analytics-translations/withNamespaceSwitchedTranslation';
import { translationKey } from '@modules/analytics-translations/wrapperFunctions';
import useCommonAdaptiveDataTableLabels from '@modules/charts-generic/constants/useCommonAdaptiveDataTableLabels';
import useThumbnailImage from '@modules/miscellaneous/components/ThumbnailImage/useThumbnailImage';
import { TranslationNamespace } from '@modules/miscellaneous/localization';
import { getUserUrl } from '@modules/miscellaneous/urls/www';
import type { ServerPlayer } from '../types/ServerSession';

// The table sizes columns from their values' text and hands any spare width to its rightmost text
// column. The ID and profile columns hold numbers so they keep just the width their text needs,
// leaving the spare width to the player column, whose avatar and two lines the text alone undersells.
type ServerPlayerRow = {
  readonly player: AdaptiveDataTableValueCell<string>;
  readonly userId: AdaptiveDataTableValueCell<number>;
  readonly profile: AdaptiveDataTableValueCell<number>;
};

type ServerPlayerSort = AdaptiveDataTableSort<keyof ServerPlayerRow>;

// Every player is loaded up front, so the table never has more to load.
const ALL_ROWS_LOADED_NAVIGATION: AdaptiveDataTableNavigation = {
  mode: 'infinite',
  nextCursor: null,
  onLoadMore: () => undefined,
};

const DEFAULT_SORT: ServerPlayerSort = { columnId: 'player', direction: 'ascending' };

const getRowId = (row: ServerPlayerRow): string => String(row.userId.value);

const getPlayerLabel = (player: ServerPlayer): string =>
  player.displayName ?? player.name ?? String(player.id);

const comparePlayers = (left: ServerPlayer, right: ServerPlayer, sort: ServerPlayerSort | null) => {
  if (sort === null) {
    return 0;
  }
  const order =
    sort.columnId === 'userId'
      ? left.id - right.id
      : getPlayerLabel(left).localeCompare(getPlayerLabel(right));
  return sort.direction === 'ascending' ? order : -order;
};

/** The player's avatar headshot, beside a name that already says who it is. */
const ServerPlayerHeadshot: FC<{ readonly userId: number }> = ({ userId }) => {
  const { thumbnailImage } = useThumbnailImage({
    alt: '',
    returnPolicy: ReturnPolicy.PlaceHolder,
    targetId: userId,
    targetType: ThumbnailTypes.avatarHeadshot,
  });
  return (
    <span className='shrink-0 clip bg-shift-200 size-800 radius-circle'>{thumbnailImage}</span>
  );
};

export type ServerPlayersDataTableProps = {
  readonly height?: number | string;
  readonly isError: boolean;
  readonly isLoading: boolean;
  readonly players: readonly ServerPlayer[];
  /** Marks the player whose client session the page describes. */
  readonly sessionPlayerId?: string | null;
  readonly tableStyleMode?: TableStyleMode;
};

const ServerPlayersDataTable: FC<ServerPlayersDataTableProps> = ({
  height,
  isError,
  isLoading,
  players,
  sessionPlayerId,
  tableStyleMode,
}) => {
  const { tPendingTranslation, translate } = useTranslationWrapper(useTranslation());
  const [sort, setSort] = useState<ServerPlayerSort | null>(DEFAULT_SORT);
  const labels = useMemo(
    () => ({
      player: tPendingTranslation(
        'Player',
        'Column heading for a player on the game server a client session ran on.',
        translationKey('Label.ServerPlayer', TranslationNamespace.ServerManagement),
      ),
      sortByPlayer: tPendingTranslation(
        'Sort by player',
        'Accessible label for sorting the game server players table by player name.',
        translationKey('Action.SortServerPlayersByPlayer', TranslationNamespace.ServerManagement),
      ),
      userId: tPendingTranslation(
        'User ID',
        'Column heading for the user ID of a player on the game server a client session ran on.',
        translationKey('Label.ServerPlayerUserId', TranslationNamespace.ServerManagement),
      ),
      sortByUserId: tPendingTranslation(
        'Sort by user ID',
        'Accessible label for sorting the game server players table by user ID.',
        translationKey('Action.SortServerPlayersByUserId', TranslationNamespace.ServerManagement),
      ),
      thisSession: tPendingTranslation(
        'This session',
        'Badge marking the player whose client session the page describes, among the players on its game server.',
        translationKey('Label.ServerPlayerThisSession', TranslationNamespace.ServerManagement),
      ),
      profile: tPendingTranslation(
        'Profile',
        "Column heading for the links to each game server player's Roblox profile.",
        translationKey('Label.ServerPlayerProfile', TranslationNamespace.ServerManagement),
      ),
      viewProfile: translate(
        translationKey('ServerDetailPage.PlayerViewProfile', TranslationNamespace.ServerManagement),
      ),
      // Every row's link reads "View profile", so each names its player for screen readers.
      viewProfileOf: (playerLabel: string) =>
        tPendingTranslation(
          'View profile for {player}',
          "Accessible label for the link to a game server player's Roblox profile; {player} is the player's name.",
          translationKey('Action.ViewServerPlayerProfile', TranslationNamespace.ServerManagement),
          { player: playerLabel },
        ),
    }),
    [tPendingTranslation, translate],
  );
  const rows = useMemo<ServerPlayerRow[]>(
    () =>
      [...players]
        .sort((left, right) => comparePlayers(left, right, sort))
        .map((player) => ({
          player: {
            type: 'value',
            header: labels.player,
            value: getPlayerLabel(player),
            sortAriaLabel: labels.sortByPlayer,
            renderContainer: ({ children }) => (
              <span className='flex items-center gap-small min-width-0'>
                <ServerPlayerHeadshot userId={player.id} />
                <span className='flex flex-col min-width-0'>
                  <span className='text-body-medium content-default text-truncate-end min-width-0'>
                    {children}
                  </span>
                  {player.name !== undefined && (
                    <span className='text-caption-medium content-muted text-truncate-end min-width-0'>
                      {`@${player.name}`}
                    </span>
                  )}
                </span>
                {String(player.id) === sessionPlayerId && (
                  <Badge label={labels.thisSession} size='Small' variant='Standard' />
                )}
              </span>
            ),
          },
          userId: {
            type: 'value',
            header: labels.userId,
            value: player.id,
            sortAriaLabel: labels.sortByUserId,
          },
          profile: {
            type: 'value',
            header: labels.profile,
            value: player.id,
            displayString: () => labels.viewProfile,
            sortable: false,
            renderContainer: ({ children }) => (
              <Button asChild size='Small' variant='Standard'>
                <a
                  href={getUserUrl(player.id)}
                  target='_blank'
                  rel='noopener noreferrer'
                  aria-label={labels.viewProfileOf(getPlayerLabel(player))}>
                  {children}
                </a>
              </Button>
            ),
          },
        })),
    [labels, players, sessionPlayerId, sort],
  );
  const tableLabels = useCommonAdaptiveDataTableLabels({
    error: translate(
      translationKey(
        'ServerDetailsPage.PlayersError.Generic',
        TranslationNamespace.ServerManagement,
      ),
    ),
    emptyState: translate(
      translationKey('ServerDetailsPage.NoPlayers', TranslationNamespace.ServerManagement),
    ),
  });

  return (
    <AdaptiveDataTable
      getRowId={getRowId}
      height={height}
      isError={isError}
      isLoading={isLoading}
      labels={tableLabels}
      navigation={ALL_ROWS_LOADED_NAVIGATION}
      onSortChange={setSort}
      rows={rows}
      size='Small'
      sort={sort}
      tableStyleMode={tableStyleMode}
    />
  );
};

export default withNamespaceSwitchedTranslation(ServerPlayersDataTable, [
  TranslationNamespace.ServerManagement,
  TranslationNamespace.Table,
]);
