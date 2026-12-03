import type { FC } from 'react';
import { useRef } from 'react';
import type { SingleChartCardContainerProps } from '@rbx/analytics-ui';
import { SingleChartCardContainer, TableStyleMode } from '@rbx/analytics-ui';
import { useTranslation } from '@rbx/intl';
import useTranslationWrapper from '@modules/analytics-translations/useTranslationWrapper';
import withNamespaceSwitchedTranslation from '@modules/analytics-translations/withNamespaceSwitchedTranslation';
import { translationKey } from '@modules/analytics-translations/wrapperFunctions';
import useComponentSize from '@modules/charts-generic/components/useComponentSize';
import { TranslationNamespace } from '@modules/miscellaneous/localization';
import { CARD_GRID_CARD_CONTENT_HEIGHT_PX } from '../card-grid/utils/cardGridLayout';
import useClientSessionMetadata from '../hooks/useClientSessionMetadata';
import useClientSessionServerPlayers from '../hooks/useClientSessionServerPlayers';
import ServerPlayersDataTable from './ServerPlayersDataTable';

// The players card is one card in a grid, so it takes the grid's card height and scrolls its rows
// inside that. The card insets the table by its own bottom margin, which comes out of the height so
// every card ends level.
const CONTENT_HEIGHT = `calc(${CARD_GRID_CARD_CONTENT_HEIGHT_PX}px - var(--size-200))`;
// A table settles a little under the height it was handed, so the content area holds the height
// rather than leaving it to the table, keeping the card level with its neighbour.
const CONTENT_AREA_STYLE = { height: CONTENT_HEIGHT };

// The card renders a summary row only when specs are present, and the players card has no summaries.
const NO_CHART_SUMMARIES: SingleChartCardContainerProps['chartSummarySpecs'] = [];

type ClientSessionServerPlayersTableProps = {
  readonly universeId: number | undefined;
  readonly sessionId?: string | undefined;
  readonly jobId?: string;
  readonly titleLabel: string;
};

/**
 * The players on the game server a session ran on (or a dedicated server job). The server keeps
 * only who is on it now, or who was on it last once it shut down, so unlike the logs beside it
 * this list does not follow the timeline.
 */
const ClientSessionServerPlayersTable: FC<ClientSessionServerPlayersTableProps> = ({
  universeId,
  sessionId,
  jobId,
  titleLabel,
}) => {
  const { tPendingTranslation } = useTranslationWrapper(useTranslation());
  const isDirectServerJob = jobId !== undefined;
  const { server, players, isError, isLoading } = useClientSessionServerPlayers({
    universeId,
    sessionId,
    jobId,
  });
  const { data: sessionMetadata } = useClientSessionMetadata({
    universeId: isDirectServerJob ? undefined : universeId,
    sessionId: isDirectServerJob ? undefined : sessionId,
  });

  const runningCaption = tPendingTranslation(
    'Players on the server now.',
    'Caption under the players card when the game server a client session ran on is still running.',
    translationKey('Message.ServerPlayersRunning', TranslationNamespace.ServerManagement),
  );
  const shutDownCaption = tPendingTranslation(
    'Players on the server when it shut down.',
    'Caption under the players card when the game server a client session ran on has shut down.',
    translationKey('Message.ServerPlayersAtShutdown', TranslationNamespace.ServerManagement),
  );
  let caption: string | undefined;
  if (server !== undefined) {
    caption = server.terminationTime === null ? runningCaption : shutDownCaption;
  }

  // The table takes whatever height the caption leaves, so the card stays level with its
  // neighbours however tall the caption renders.
  const captionRef = useRef<HTMLDivElement>(null);
  const { height: captionHeight } = useComponentSize(captionRef);
  const tableHeight = `calc(${CONTENT_HEIGHT} - ${captionHeight}px - var(--gap-medium))`;

  return (
    <SingleChartCardContainer chartSummarySpecs={NO_CHART_SUMMARIES} titleLabel={titleLabel}>
      {/* The card insets its content for a chart's own internal spacing, which a table does not
          have, so the table is nudged in to line up with the card title. */}
      <div
        className='flex flex-col gap-medium margin-x-[var(--size-200)] margin-bottom-[var(--size-200)]'
        style={CONTENT_AREA_STYLE}>
        <div ref={captionRef} className='text-body-small content-muted'>
          {caption}
        </div>
        <ServerPlayersDataTable
          height={tableHeight}
          isError={isError}
          isLoading={isLoading}
          players={players}
          sessionPlayerId={sessionMetadata?.playerId}
          tableStyleMode={TableStyleMode.Minimal}
        />
      </div>
    </SingleChartCardContainer>
  );
};

export default withNamespaceSwitchedTranslation(ClientSessionServerPlayersTable, [
  TranslationNamespace.ServerManagement,
]);
