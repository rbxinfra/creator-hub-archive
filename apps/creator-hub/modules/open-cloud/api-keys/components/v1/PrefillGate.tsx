import { useContext, useEffect, useRef } from 'react';
import { CircularProgress } from '@rbx/ui';
import { useAuthentication } from '@modules/authentication/providers';
import gamesClient from '@modules/clients/games';
import { EmptyGrid } from '@modules/miscellaneous/components';
import { useCurrentGroup, useGroups } from '@modules/providers/groups/GroupsProvider';
import useScopeSystem from '../../hooks/useScopeSystem';
import { ScopesContext } from '../../providers/ScopesProvider';
import type { PrefillPlan, PrefillRawEntry, PrefillSkipped } from '../../utils/prefillLink';
import {
  checkPrefillEntries,
  getPrefillUniverseIds,
  skipUnownedUniverses,
} from '../../utils/prefillLink';
import PrefillNotice from './PrefillNotice';

interface PrefillGateProps {
  entries: PrefillRawEntry[];
  skipped: PrefillSkipped[];
  onPlan: (plan: PrefillPlan) => void;
  /** Shown under an error notice, or instead of the spinner in a group workspace, so manual creation stays available. */
  children: React.ReactElement;
}

/**
 * Waits for the personal scope catalog, then checks the setup link against it once. Experiences that neither the user
 * nor one of the user's groups owns are skipped, since the experience picker never offers them. Lives inside
 * `ScopesProvider` because the container that renders the provider cannot read it.
 */
const PrefillGate = ({ entries, skipped, onPlan, children }: PrefillGateProps) => {
  const { status, loadedGroupId, retry } = useContext(ScopesContext);
  const currentGroup = useCurrentGroup();
  const { user } = useAuthentication();
  const { groups, isGroupListAuthoritative } = useGroups();
  const {
    isScopeInfoValid,
    formatTargetValue,
    getScopeTypeProductName,
    getScopeTypesByProduct,
    getScopeTypeOperations,
    getScopeTypeTargetParts,
  } = useScopeSystem();
  const hasChecked = useRef(false);
  const isPersonalCatalogReady = !currentGroup && status === 'ready' && loadedGroupId === undefined;
  const userId = user?.id;

  useEffect(() => {
    if (!isPersonalCatalogReady || userId === undefined || hasChecked.current) {
      return undefined;
    }
    hasChecked.current = true;
    const scopeSystem = {
      isScopeInfoValid,
      formatTargetValue,
      getScopeTypeProductName,
      getScopeTypesByProduct,
      getScopeTypeOperations,
      getScopeTypeTargetParts,
    };
    const plan = checkPrefillEntries(entries, scopeSystem, skipped);
    const universeIds = getPrefillUniverseIds(plan, scopeSystem);
    if (universeIds.length === 0) {
      onPlan(plan);
      return undefined;
    }

    let isCurrent = true;
    const deliver = (result: PrefillPlan) => {
      if (isCurrent) {
        isCurrent = false;
        onPlan(result);
      }
    };
    const groupIds = new Set((groups ?? []).map((group) => group.id));
    gamesClient
      .getDetails(universeIds.map(Number))
      .then((response) => {
        const unowned = (response.data ?? [])
          .filter(({ creator }) => {
            // An unknown owner is kept, and the backend decides
            if (creator?.id === undefined) {
              return false;
            }
            if (creator.type === 'User') {
              return creator.id !== userId;
            }
            // Without the user's groups, a group's experience is kept rather than wrongly skipped
            return (
              creator.type === 'Group' && isGroupListAuthoritative && !groupIds.has(creator.id)
            );
          })
          .map(({ id }) => String(id));
        deliver(skipUnownedUniverses(plan, new Set(unowned), scopeSystem));
      })
      .catch(() => {
        // Keep the link as is. The backend still rejects an experience the user cannot use.
        deliver(plan);
      });
    return () => {
      // An interrupted lookup runs again if the gate stays mounted, for example after a StrictMode remount or a
      // workspace switch. A delivered plan is never sent twice.
      if (isCurrent) {
        isCurrent = false;
        hasChecked.current = false;
      }
    };
  }, [
    entries,
    formatTargetValue,
    getScopeTypeOperations,
    getScopeTypeProductName,
    getScopeTypeTargetParts,
    getScopeTypesByProduct,
    groups,
    isGroupListAuthoritative,
    isPersonalCatalogReady,
    isScopeInfoValid,
    onPlan,
    skipped,
    userId,
  ]);

  if (status === 'error') {
    return (
      <>
        <PrefillNotice kind='catalogError' onRetry={retry} />
        {children}
      </>
    );
  }
  // The user chose a group workspace before the personal catalog arrived. Keep their table usable; the link opens
  // if they return to Personal.
  if (currentGroup) {
    return children;
  }
  return (
    <EmptyGrid>
      <CircularProgress />
    </EmptyGrid>
  );
};

export default PrefillGate;
