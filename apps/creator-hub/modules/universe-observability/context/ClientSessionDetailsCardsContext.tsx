import type { FC, PropsWithChildren } from 'react';
import { createContext, useContext, useMemo } from 'react';
import type { CardGridLayoutInput } from '../card-grid/utils/cardGridLayout';
import type {
  ClientSessionDetailsCardContext,
  ClientSessionDetailsCardDefinition,
  ClientSessionDetailsCardId,
} from '../components/ClientSessionDetailsCardCatalog';
import { useClientSessionDetailsCardCatalog } from '../components/ClientSessionDetailsCardCatalog';
import useClientSessionDetailsCardLayout, {
  type ClientSessionDetailsCardLayout,
} from '../hooks/useClientSessionDetailsCardLayout';
import useClientSessionDetailsCardLayoutStorage from '../hooks/useClientSessionDetailsCardLayoutStorage';
import { SessionDetailsSide } from '../types/SessionDetailsSide';

/** One side of the page's cards: what it can show, and how a reader arranged it. */
export type ClientSessionDetailsCardsContextValue = {
  /** Every card type this side can show, in the order they were added to the catalog. */
  readonly catalog: readonly ClientSessionDetailsCardDefinition[];
  /** What every card is rendered with, whichever card it is. */
  readonly cardContext: ClientSessionDetailsCardContext;
  /** Which cards appear, in what order, at what widths. */
  readonly layout: ClientSessionDetailsCardLayout;
  /** The cards a reader has turned on, in reading order. */
  readonly visibleCards: readonly ClientSessionDetailsCardDefinition[];
  readonly enabledCardIds: readonly ClientSessionDetailsCardId[];
  readonly setCardEnabled: (cardId: ClientSessionDetailsCardId, isEnabled: boolean) => void;
  readonly commitLayout: (layout: CardGridLayoutInput) => void;
};

type ClientSessionDetailsCardsBySide = Readonly<
  Record<SessionDetailsSide, ClientSessionDetailsCardsContextValue>
>;

const ClientSessionDetailsCardsContext = createContext<ClientSessionDetailsCardsBySide | null>(
  null,
);

type UseClientSessionDetailsSideCardsParams = {
  readonly side: SessionDetailsSide;
  readonly catalog: readonly ClientSessionDetailsCardDefinition[];
  readonly cardContext: ClientSessionDetailsCardContext;
};

const useClientSessionDetailsSideCards = ({
  side,
  catalog,
  cardContext,
}: UseClientSessionDetailsSideCardsParams): ClientSessionDetailsCardsContextValue => {
  const [storedLayout, setStoredLayout] = useClientSessionDetailsCardLayoutStorage(
    cardContext.universeId,
    side,
  );
  const { commitLayout, layout, setCardEnabled, visibleCards } = useClientSessionDetailsCardLayout({
    catalog,
    layout: storedLayout,
    onLayoutChange: setStoredLayout,
  });

  return useMemo(
    () => ({
      catalog,
      cardContext,
      layout,
      visibleCards,
      enabledCardIds: layout.enabledCardIds,
      setCardEnabled,
      commitLayout,
    }),
    [cardContext, catalog, commitLayout, layout, setCardEnabled, visibleCards],
  );
};

type ClientSessionDetailsCardsProviderProps = PropsWithChildren<ClientSessionDetailsCardContext>;

/**
 * Which cards a client session details page shows, in what order, at what widths — held above both
 * the cards and the control that picks them, because choosing sources and arranging them are two
 * views of one arrangement and neither sits inside the other.
 *
 * Each side of the page has its own cards and its own arrangement of them, both held here so the
 * source picker can offer every side's cards whichever side the page is showing. Arrangements are
 * remembered per experience, so a reader who has settled on a layout keeps it.
 */
export const ClientSessionDetailsCardsProvider: FC<ClientSessionDetailsCardsProviderProps> = ({
  children,
  sessionId,
  universeId,
}) => {
  const catalog = useClientSessionDetailsCardCatalog();
  const cardContext = useMemo(() => ({ sessionId, universeId }), [sessionId, universeId]);
  const clientCards = useClientSessionDetailsSideCards({
    side: SessionDetailsSide.Client,
    catalog: catalog[SessionDetailsSide.Client],
    cardContext,
  });
  const serverCards = useClientSessionDetailsSideCards({
    side: SessionDetailsSide.Server,
    catalog: catalog[SessionDetailsSide.Server],
    cardContext,
  });

  const value = useMemo(
    () => ({
      [SessionDetailsSide.Client]: clientCards,
      [SessionDetailsSide.Server]: serverCards,
    }),
    [clientCards, serverCards],
  );

  return (
    <ClientSessionDetailsCardsContext.Provider value={value}>
      {children}
    </ClientSessionDetailsCardsContext.Provider>
  );
};

export const useClientSessionDetailsCards = (
  side: SessionDetailsSide,
): ClientSessionDetailsCardsContextValue => {
  const value = useContext(ClientSessionDetailsCardsContext);
  if (!value) {
    throw new Error(
      'useClientSessionDetailsCards must be used within a ClientSessionDetailsCardsProvider',
    );
  }
  return value[side];
};
