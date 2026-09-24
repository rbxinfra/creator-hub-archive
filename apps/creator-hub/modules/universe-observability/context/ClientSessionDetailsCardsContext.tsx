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

export type ClientSessionDetailsCardsContextValue = {
  /** Every card type this page can show, in the order they were added to the catalog. */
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

const ClientSessionDetailsCardsContext =
  createContext<ClientSessionDetailsCardsContextValue | null>(null);

type ClientSessionDetailsCardsProviderProps = PropsWithChildren<ClientSessionDetailsCardContext>;

/**
 * Which cards a client session details page shows, in what order, at what widths — held above both
 * the cards and the control that picks them, because choosing sources and arranging them are two
 * views of one arrangement and neither sits inside the other.
 *
 * The arrangement is remembered per experience, so a reader who has settled on a layout keeps it.
 */
export const ClientSessionDetailsCardsProvider: FC<ClientSessionDetailsCardsProviderProps> = ({
  children,
  sessionId,
  universeId,
}) => {
  const catalog = useClientSessionDetailsCardCatalog();
  const [storedLayout, setStoredLayout] = useClientSessionDetailsCardLayoutStorage(universeId);
  const { commitLayout, layout, setCardEnabled, visibleCards } = useClientSessionDetailsCardLayout({
    catalog,
    layout: storedLayout,
    onLayoutChange: setStoredLayout,
  });
  const cardContext = useMemo(() => ({ sessionId, universeId }), [sessionId, universeId]);

  const value = useMemo(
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

  return (
    <ClientSessionDetailsCardsContext.Provider value={value}>
      {children}
    </ClientSessionDetailsCardsContext.Provider>
  );
};

export const useClientSessionDetailsCards = (): ClientSessionDetailsCardsContextValue => {
  const value = useContext(ClientSessionDetailsCardsContext);
  if (!value) {
    throw new Error(
      'useClientSessionDetailsCards must be used within a ClientSessionDetailsCardsProvider',
    );
  }
  return value;
};

export default ClientSessionDetailsCardsContext;
