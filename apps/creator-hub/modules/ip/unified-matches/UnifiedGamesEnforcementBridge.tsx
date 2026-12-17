import { useCallback, useMemo } from 'react';
import { ClaimItemDiscoveredFromEnum, SearchContentContentTypeEnum } from '@rbx/client-rights/v1';
import { EXTERNAL_EXPERIENCE_HREF } from '../license-manager/urls';
import CreateSearchClaimContainer from '../rights/components/matches/CreateSearchClaim/CreateSearchClaimContainer';
import CreateSearchRemovalRequestContainer from '../rights/components/matches/CreateSearchRemovalRequestContainer';
import type Match from '../rights/components/matches/Match';
import { SearchSource } from '../rights/components/matches/SearchEnums';
import type useCart from '../rights/components/matches/useCart';
import { MAX_ENFORCEMENT_SELECTIONS, type UnifiedMatchesSelectionItem } from './selection/types';
import { useUnifiedMatchesSelection } from './selection/UnifiedMatchesSelectionProvider';

export const mapUnifiedGamesSelectionToMatch = (
  selection: UnifiedMatchesSelectionItem,
): Match | undefined => {
  const { rootPlaceId } = selection;
  if (typeof rootPlaceId !== 'number' || !Number.isSafeInteger(rootPlaceId) || rootPlaceId <= 0) {
    return undefined;
  }

  return {
    searchContent: {
      contentId: String(rootPlaceId),
      contentName: selection.displayName,
      contentType: SearchContentContentTypeEnum.Asset,
      creator: {
        displayName: selection.creatorDisplayName?.replace(/^@/, '') ?? '',
      },
    },
    discoveredFrom: ClaimItemDiscoveredFromEnum.AgreementCandidate,
    source: SearchSource.Experience,
    originalLink: EXTERNAL_EXPERIENCE_HREF(rootPlaceId),
    id: selection.id,
  };
};

export const mapUnifiedGamesSelectionsToMatches = (
  selections: readonly UnifiedMatchesSelectionItem[],
): Match[] => {
  const seenRootPlaceIds = new Set<string>();
  return selections.flatMap((selection) => {
    const match = mapUnifiedGamesSelectionToMatch(selection);
    const rootPlaceId = match?.searchContent.contentId;
    if (!match || !rootPlaceId || seenRootPlaceIds.has(rootPlaceId)) {
      return [];
    }
    seenRootPlaceIds.add(rootPlaceId);
    return [match];
  });
};

interface UnifiedGamesEnforcementBridgeProps {
  selectionsSnapshot: readonly UnifiedMatchesSelectionItem[];
  restoreSelectionsSnapshot?: readonly UnifiedMatchesSelectionItem[];
  isClaimsAndDisputesEnabled: boolean;
  onBack: () => void;
  onSuccess: () => void;
}

const UnifiedGamesEnforcementBridge = ({
  selectionsSnapshot,
  restoreSelectionsSnapshot = selectionsSnapshot,
  isClaimsAndDisputesEnabled,
  onBack,
  onSuccess,
}: UnifiedGamesEnforcementBridgeProps) => {
  const { selections, addSelections, clearSelections, removeSelection } =
    useUnifiedMatchesSelection();
  const items = useMemo(() => mapUnifiedGamesSelectionsToMatches(selections), [selections]);
  const itemRootPlaceIds = useMemo(
    () => new Set(items.map(({ searchContent }) => searchContent.contentId)),
    [items],
  );
  const snapshotSelectionsByRootPlaceId = useMemo(() => {
    const selectionsByRootPlaceId = new Map<string, UnifiedMatchesSelectionItem[]>();
    selectionsSnapshot.forEach((selection) => {
      const { rootPlaceId } = selection;
      if (
        typeof rootPlaceId !== 'number' ||
        !Number.isSafeInteger(rootPlaceId) ||
        rootPlaceId <= 0
      ) {
        return;
      }
      const key = String(rootPlaceId);
      selectionsByRootPlaceId.set(key, [...(selectionsByRootPlaceId.get(key) ?? []), selection]);
    });
    return selectionsByRootPlaceId;
  }, [selectionsSnapshot]);
  const add = useCallback(
    (item: Match) => {
      addSelections(snapshotSelectionsByRootPlaceId.get(item.searchContent.contentId ?? '') ?? []);
    },
    [addSelections, snapshotSelectionsByRootPlaceId],
  );
  const remove = useCallback(
    (item: Match) => {
      const rootPlaceId = item.searchContent.contentId;
      selections.forEach((selection) => {
        if (String(selection.rootPlaceId) === rootPlaceId) {
          removeSelection(selection.id);
        }
      });
    },
    [removeSelection, selections],
  );
  const hasItem = useCallback(
    (item: Match) => itemRootPlaceIds.has(item.searchContent.contentId),
    [itemRootPlaceIds],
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
      isExperienceSearch
    />
  ) : (
    <CreateSearchRemovalRequestContainer
      onBack={handleBack}
      onSuccess={onSuccess}
      cart={cart}
      originalContent={null}
      isExperienceSearch
    />
  );
};

export default UnifiedGamesEnforcementBridge;
