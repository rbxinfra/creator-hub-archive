import { useContext, useEffect, useRef } from 'react';
import { useFlag } from '@rbx/flags';
import { CircularProgress } from '@rbx/ui';
import { isUniverseCreatorTargetsEnabled } from '@generated/flags/openCloud';
import { useAuthentication } from '@modules/authentication/providers';
import developApi from '@modules/clients/develop';
import gamesClient from '@modules/clients/games';
import { EmptyGrid } from '@modules/miscellaneous/components';
import { useCurrentGroup, useGroups } from '@modules/providers/groups/GroupsProvider';
import useScopeSystem from '../../hooks/useScopeSystem';
import { ScopesContext } from '../../providers/ScopesProvider';
import type { PrefillPlan, PrefillRawEntry, PrefillSkipped } from '../../utils/prefillLink';
import {
  checkPrefillEntries,
  getPrefillUniverseCreatorIds,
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

// Develop rejects more than `MultiGetUniversesMaxAllowed` (100 by default) ids per request
const universePermissionsBatchSize = 50;

/**
 * Finds which of `universeIds` the user can't edit, one request per batch. A batch whose request fails keeps its ids,
 * because asset requests still check edit permission.
 */
const findUneditableUniverses = async (universeIds: string[]): Promise<Set<string>> => {
  const batches: string[][] = [];
  for (let start = 0; start < universeIds.length; start += universePermissionsBatchSize) {
    batches.push(universeIds.slice(start, start + universePermissionsBatchSize));
  }
  const results = await Promise.all(
    batches.map((batch) =>
      developApi
        .getUserUniversePermissions(batch.map(Number))
        .then((response) => {
          // Collaborators who can edit in Team Create have `canCloudEdit` without `canManage`
          const editable = new Set(
            (response.data ?? [])
              .filter(({ canManage, canCloudEdit }) => canManage === true || canCloudEdit === true)
              .map(({ universeId }) => String(universeId)),
          );
          // The response omits only universes that don't exist, which the picker wouldn't offer either
          return batch.filter((id) => !editable.has(id));
        })
        .catch(() => []),
    ),
  );
  return new Set(results.flat());
};

/**
 * Waits for the personal scope catalog, then checks the setup link against it once. Experiences the pickers never offer
 * are skipped: universe targets that neither the user nor one of the user's groups owns, and `E` creator targets on
 * universes the user can't edit. Lives inside `ScopesProvider` because the container that renders the provider cannot
 * read it.
 */
const PrefillGate = ({ entries, skipped, onPlan, children }: PrefillGateProps) => {
  const { status, loadedGroupId, retry } = useContext(ScopesContext);
  const currentGroup = useCurrentGroup();
  const { user } = useAuthentication();
  const { groups, isGroupListAuthoritative } = useGroups();
  const { ready: isUniverseCreatorFlagReady, value: isUniverseCreatorTargetsOn } = useFlag(
    isUniverseCreatorTargetsEnabled,
  );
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
    if (
      !isPersonalCatalogReady ||
      !isUniverseCreatorFlagReady ||
      userId === undefined ||
      hasChecked.current
    ) {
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
    const plan = checkPrefillEntries(entries, scopeSystem, skipped, {
      allowUniverseCreatorTargets: isUniverseCreatorTargetsOn,
    });
    const universeIds = getPrefillUniverseIds(plan, scopeSystem);
    const universeCreatorIds = getPrefillUniverseCreatorIds(plan, scopeSystem);
    if (universeIds.length === 0 && universeCreatorIds.length === 0) {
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
    const noIds = Promise.resolve(new Set<string>());
    const unownedLookup =
      universeIds.length === 0
        ? noIds
        : gamesClient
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
                    creator.type === 'Group' &&
                    isGroupListAuthoritative &&
                    !groupIds.has(creator.id)
                  );
                })
                .map(({ id }) => String(id));
              return new Set(unowned);
            })
            // Keep the link as is. The backend still rejects an experience the user cannot use.
            .catch(() => new Set<string>());
    const uneditableLookup =
      universeCreatorIds.length === 0 ? noIds : findUneditableUniverses(universeCreatorIds);
    void Promise.all([unownedLookup, uneditableLookup]).then(([unowned, uneditable]) => {
      deliver(skipUnownedUniverses(plan, unowned, scopeSystem, uneditable));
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
    isUniverseCreatorFlagReady,
    isUniverseCreatorTargetsOn,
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
