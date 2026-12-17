import { useCallback, useMemo } from 'react';
import CreateSearchClaimContainer from '../rights/components/matches/CreateSearchClaim/CreateSearchClaimContainer';
import CreateSearchRemovalRequestContainer from '../rights/components/matches/CreateSearchRemovalRequestContainer';
import type Match from '../rights/components/matches/Match';
import type useCart from '../rights/components/matches/useCart';
import { MAX_ENFORCEMENT_SELECTIONS, type UnifiedMatchesSelectionItem } from './selection/types';
import { useUnifiedMatchesSelection } from './selection/UnifiedMatchesSelectionProvider';
import { getUnifiedMatchesSearchResultId } from './utils/mapUnifiedMatchesSearchResultToSelectionItem';

const getMatchSelectionId = (match: Match): string =>
  getUnifiedMatchesSearchResultId(match.source, match.searchContent);

export const mapItemSelectionsToMatches = (
  selections: readonly UnifiedMatchesSelectionItem[],
): Match[] =>
  selections.flatMap(({ enforcementMatch }) => (enforcementMatch ? [enforcementMatch] : []));

interface MatchItemEnforcementBridgeProps {
  selectionsSnapshot: readonly UnifiedMatchesSelectionItem[];
  restoreSelectionsSnapshot?: readonly UnifiedMatchesSelectionItem[];
  isClaimsAndDisputesEnabled: boolean;
  onBack: () => void;
  onSuccess: () => void;
}

const MatchItemEnforcementBridge = ({
  selectionsSnapshot,
  restoreSelectionsSnapshot = selectionsSnapshot,
  isClaimsAndDisputesEnabled,
  onBack,
  onSuccess,
}: MatchItemEnforcementBridgeProps) => {
  const { selections, addSelections, clearSelections, removeSelection } =
    useUnifiedMatchesSelection();
  const items = useMemo(() => mapItemSelectionsToMatches(selections), [selections]);
  const selectionIds = useMemo(() => new Set(selections.map(({ id }) => id)), [selections]);
  const snapshotSelectionsById = useMemo(
    () => new Map(selectionsSnapshot.map((selection) => [selection.id, selection])),
    [selectionsSnapshot],
  );
  const add = useCallback(
    (item: Match) => {
      const selection = snapshotSelectionsById.get(getMatchSelectionId(item));
      if (selection) {
        addSelections([selection]);
      }
    },
    [addSelections, snapshotSelectionsById],
  );
  const remove = useCallback(
    (item: Match) => {
      removeSelection(getMatchSelectionId(item));
    },
    [removeSelection],
  );
  const hasItem = useCallback(
    (item: Match) => selectionIds.has(getMatchSelectionId(item)),
    [selectionIds],
  );
  const update = useCallback(
    (item: Match) => {
      if (hasItem(item)) {
        remove(item);
      } else {
        add(item);
      }
    },
    [add, hasItem, remove],
  );
  const cart = useMemo<ReturnType<typeof useCart>>(
    () => ({
      add,
      remove,
      update,
      clear: clearSelections,
      hasItem,
      items,
      size: items.length,
      isFull: items.length >= MAX_ENFORCEMENT_SELECTIONS,
    }),
    [add, clearSelections, hasItem, items, remove, update],
  );
  const handleBack = useCallback(() => {
    clearSelections();
    addSelections(restoreSelectionsSnapshot);
    onBack();
  }, [addSelections, clearSelections, onBack, restoreSelectionsSnapshot]);

  return isClaimsAndDisputesEnabled ? (
    <CreateSearchClaimContainer
      onBack={handleBack}
      onSuccess={onSuccess}
      cart={cart}
      originalContent={null}
      isExperienceSearch={false}
    />
  ) : (
    <CreateSearchRemovalRequestContainer
      onBack={handleBack}
      onSuccess={onSuccess}
      cart={cart}
      originalContent={null}
      isExperienceSearch={false}
    />
  );
};

export default MatchItemEnforcementBridge;
