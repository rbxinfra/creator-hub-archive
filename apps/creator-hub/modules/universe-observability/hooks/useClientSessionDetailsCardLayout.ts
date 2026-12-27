import { useCallback, useMemo, useState } from 'react';
import {
  getCardGridSlots,
  getDefaultCardGridLayout,
  normalizeCardGridLayout,
  setCardGridCardEnabled,
  type CardGridLayout,
  type CardGridLayoutInput,
} from '../card-grid/utils/cardGridLayout';
import type {
  ClientSessionDetailsCardDefinition,
  ClientSessionDetailsCardId,
} from '../components/ClientSessionDetailsCardCatalog';

export type ClientSessionDetailsCardLayout = CardGridLayout<ClientSessionDetailsCardId>;

type UseClientSessionDetailsCardLayoutParams = {
  readonly catalog: readonly ClientSessionDetailsCardDefinition[];
  /** A saved layout to show. Leave it out and the hook keeps its own. */
  readonly layout?: CardGridLayoutInput;
  readonly onLayoutChange?: (layout: ClientSessionDetailsCardLayout) => void;
};

/**
 * The arrangement of a client session details page's cards, reconciled with the card catalog so a
 * saved layout that predates a card, or outlives one, still describes exactly the cards the page
 * can show.
 */
const useClientSessionDetailsCardLayout = ({
  catalog,
  layout: controlledLayout,
  onLayoutChange,
}: UseClientSessionDetailsCardLayoutParams) => {
  const [uncontrolledLayout, setUncontrolledLayout] = useState<CardGridLayoutInput>(() =>
    getDefaultCardGridLayout(catalog),
  );
  const layout = useMemo(
    () => normalizeCardGridLayout(controlledLayout ?? uncontrolledLayout, catalog),
    [catalog, controlledLayout, uncontrolledLayout],
  );
  const visibleCards = useMemo(() => {
    const definitionsById = new Map(catalog.map((definition) => [definition.id, definition]));
    return getCardGridSlots(layout).flatMap(({ id }) => {
      const definition = definitionsById.get(id);
      return definition ? [definition] : [];
    });
  }, [catalog, layout]);

  /** Takes a layout from anywhere — the card grid, the source picker — as the page's arrangement. */
  const commitLayout = useCallback(
    (nextLayout: CardGridLayoutInput) => {
      const normalizedLayout = normalizeCardGridLayout(nextLayout, catalog);
      if (controlledLayout === undefined) {
        setUncontrolledLayout(normalizedLayout);
      }
      onLayoutChange?.(normalizedLayout);
    },
    [catalog, controlledLayout, onLayoutChange],
  );
  const setCardEnabled = useCallback(
    (cardId: ClientSessionDetailsCardId, isEnabled: boolean) => {
      commitLayout(setCardGridCardEnabled(layout, cardId, isEnabled));
    },
    [commitLayout, layout],
  );

  return { layout, visibleCards, commitLayout, setCardEnabled };
};

export default useClientSessionDetailsCardLayout;
