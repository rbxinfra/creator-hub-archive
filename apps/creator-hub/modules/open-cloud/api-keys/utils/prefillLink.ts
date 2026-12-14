import type { ScopeInfo } from '@modules/clients/cloudAuthentication';
import { WildcardTargetPart } from '../constants/openCloudConstants';
import TargetPartNames from '../enums/TargetPartNames';
import type useScopeSystem from '../hooks/useScopeSystem';
import { getCreatorTargetUniverseId } from './creatorTargetUtils';

/**
 * Setup links preselect API key permissions on the credentials page, for example
 * `?prefill=1&scope=universe.place:6123456789:read,write`. Each `scope` value is
 * `{scopeType}:{target}:{operations}`. The target is blank (choose in the form), `*`, or the catalog's target parts
 * separated by commas. A DataStore name is URL-encoded inside the target, then the whole value is encoded again.
 *
 * Parsing never widens a request. An entry that cannot be represented exactly is skipped and listed for the user.
 * The user still reviews the permissions and creates the key; the backend validates the request as usual.
 */

export const PrefillMaxEntries = 100;
export const PrefillMaxUrlBytes = 4096;

export interface PrefillRawEntry {
  raw: string;
  scopeType: string;
  target: string;
  operations: string[];
}

/**
 * - `malformed`: the entry or its target does not follow the link grammar
 * - `unavailable`: the scope type or operations are not in the catalog for this key
 * - `unsupported`: valid, but the form cannot represent it without changing its meaning
 * - `unowned`: the picker never offers the experience. For a universe target, neither the user nor one of the user's
 *   groups owns it. For an `E` creator target, the user can't edit it (owned, group-owned and collaborator universes
 *   are editable).
 * - `skippedByUser`: the user skipped choosing a target
 */
export type PrefillSkipReason =
  | 'malformed'
  | 'unavailable'
  | 'unsupported'
  | 'unowned'
  | 'skippedByUser';

export interface PrefillSkipped {
  raw: string;
  /** Present when only these operations were omitted, or when a skipped choice covered them. */
  operations?: string[];
  reason: PrefillSkipReason;
}

export type PrefillParse =
  | { kind: 'none' }
  | { kind: 'invalid' }
  | { kind: 'entries'; entries: PrefillRawEntry[]; skipped: PrefillSkipped[] };

export type PrefillChoice = 'universe' | 'creator';

export interface PrefillPending {
  raw: string;
  choose: PrefillChoice;
  scopeType: string;
  operations: string[];
}

export interface PrefillPlan {
  /** Complete entries with merged operations, ready to seed the form. */
  ready: ScopeInfo[];
  /** Entries with a blank target that wait for the user to choose one. */
  pending: PrefillPending[];
  skipped: PrefillSkipped[];
}

/** Picked targets for each product with blank targets, keyed by product name. */
export type PrefillPicks = Record<string, string[] | undefined>;

export type PrefillScopeSystem = Pick<
  ReturnType<typeof useScopeSystem>,
  | 'isScopeInfoValid'
  | 'formatTargetValue'
  | 'getScopeTypeProductName'
  | 'getScopeTypesByProduct'
  | 'getScopeTypeOperations'
  | 'getScopeTypeTargetParts'
>;

export interface PrefillOptions {
  /** Accept `E<universeId>` creator targets. */
  allowUniverseCreatorTargets?: boolean;
}

// Each entry has scopeType, target and operations, separated by colons.
const scopeEntrySegmentCount = 3;

const positiveIdRegex = /^[1-9][0-9]*$/;
const groupCreatorRegex = /^G([1-9][0-9]*)$/;

const isSafeId = (value: string) =>
  positiveIdRegex.test(value) && Number.isSafeInteger(Number(value));

const unique = (values: string[]) => Array.from(new Set(values));

/**
 * Stage 1: read the marker and entries from the query string. Does not need the scope catalog.
 * @param search the query string, with or without the leading `?`
 * @param fullUrlBytes UTF-8 length of the full URL
 */
export function parsePrefillSearch(search: string, fullUrlBytes: number): PrefillParse {
  const params = new URLSearchParams(search);
  const markers = params.getAll('prefill');
  if (markers.length === 0) {
    return { kind: 'none' };
  }

  const values = params.getAll('scope');
  if (
    markers.length !== 1 ||
    markers[0] !== '1' ||
    values.length === 0 ||
    values.length > PrefillMaxEntries ||
    fullUrlBytes > PrefillMaxUrlBytes
  ) {
    return { kind: 'invalid' };
  }

  const entries: PrefillRawEntry[] = [];
  const skipped: PrefillSkipped[] = [];
  values.forEach((raw) => {
    const segments = raw.split(':');
    if (segments.length !== scopeEntrySegmentCount) {
      skipped.push({ raw, reason: 'malformed' });
      return;
    }
    const [scopeType, target, operationList] = segments;
    const operations = operationList.split(',');
    if (scopeType === '' || operations.some((operation) => operation === '')) {
      skipped.push({ raw, reason: 'malformed' });
      return;
    }
    // CAS rejects duplicate operations
    entries.push({ raw, scopeType, target, operations: unique(operations) });
  });

  return { kind: 'entries', entries, skipped };
}

type TargetResult =
  | { kind: 'ready'; targetParts: string[]; isWildcard: boolean; isTargetless: boolean }
  | { kind: 'pending'; choose: PrefillChoice }
  | { kind: 'skip'; reason: PrefillSkipReason };

type PartResult = { value: string } | { reason: 'malformed' | 'unsupported' };

/**
 * Validates one target part value, returning its canonical form or a skip reason.
 */
function checkTargetPart(
  partName: string,
  value: string,
  universeId: string | undefined,
  scopeSystem: PrefillScopeSystem,
  options: PrefillOptions,
): PartResult {
  if (value === WildcardTargetPart) {
    return { reason: 'unsupported' };
  }
  switch (partName) {
    case TargetPartNames.Universe as string:
      return isSafeId(value) ? { value } : { reason: 'malformed' };
    case TargetPartNames.Creator as string: {
      const groupId = groupCreatorRegex.exec(value)?.[1];
      const isUniverseCreator =
        options.allowUniverseCreatorTargets === true &&
        getCreatorTargetUniverseId(value) !== undefined;
      return value === 'U' || (groupId !== undefined && isSafeId(groupId)) || isUniverseCreator
        ? { value }
        : { reason: 'malformed' };
    }
    case TargetPartNames.Datastore as string: {
      let name: string;
      try {
        name = decodeURIComponent(value);
      } catch {
        return { reason: 'malformed' };
      }
      if (name === '' || name === WildcardTargetPart) {
        return { reason: 'malformed' };
      }
      // The form's target tree finds parts by value, so a name equal to its universe ID collapses the tree
      if (name === universeId) {
        return { reason: 'unsupported' };
      }
      const formatted = scopeSystem.formatTargetValue(name, TargetPartNames.Datastore);
      // The tree keeps parts in plain objects, so a name like `constructor` resolves to an inherited property
      if (formatted in Object.prototype) {
        return { reason: 'unsupported' };
      }
      return { value: formatted };
    }
    default:
      return { reason: 'unsupported' };
  }
}

function checkTarget(
  scopeType: string,
  target: string,
  scopeSystem: PrefillScopeSystem,
  options: PrefillOptions,
): TargetResult {
  const parts = scopeSystem.getScopeTypeTargetParts(scopeType);
  if (!parts) {
    return { kind: 'skip', reason: 'unavailable' };
  }
  const partNames = [...parts.required, ...parts.optional];

  if (partNames.length === 0) {
    return target === '' || target === WildcardTargetPart
      ? { kind: 'ready', targetParts: [WildcardTargetPart], isWildcard: false, isTargetless: true }
      : { kind: 'skip', reason: 'malformed' };
  }

  if (target === '') {
    const [firstPart] = partNames;
    if (parts.required.length <= 1) {
      if (firstPart === (TargetPartNames.Universe as string)) {
        return { kind: 'pending', choose: 'universe' };
      }
      if (firstPart === (TargetPartNames.Creator as string)) {
        return { kind: 'pending', choose: 'creator' };
      }
    }
    return { kind: 'skip', reason: 'unsupported' };
  }

  if (target === WildcardTargetPart) {
    return {
      kind: 'ready',
      targetParts: [WildcardTargetPart],
      isWildcard: true,
      isTargetless: false,
    };
  }

  const values = target.split(',');
  if (values.length < parts.required.length || values.length > partNames.length) {
    return { kind: 'skip', reason: 'malformed' };
  }
  const universeIndex = partNames.indexOf(TargetPartNames.Universe);
  const universeId = universeIndex >= 0 ? values[universeIndex] : undefined;
  const targetParts: string[] = [];
  for (let i = 0; i < values.length; i += 1) {
    const result = checkTargetPart(partNames[i], values[i], universeId, scopeSystem, options);
    if ('reason' in result) {
      return { kind: 'skip', reason: result.reason };
    }
    targetParts.push(result.value);
  }
  return { kind: 'ready', targetParts, isWildcard: false, isTargetless: false };
}

interface ReadyEntry {
  raw: string;
  scopeInfo: ScopeInfo;
  isWildcard: boolean;
  isTargetless: boolean;
  unknownOperations: string[];
}

const targetKey = (scopeType: string, targetParts: string[]) =>
  `${scopeType}\n${targetParts.join(',')}`;

/** Merges identical scope type and target pairs by the union of their operations, in first-seen order. */
function mergeReady<T extends { scopeInfo: ScopeInfo }>(entries: T[]): T[] {
  const merged = new Map<string, T>();
  entries.forEach((entry) => {
    const { scopeType = '', targetParts = [], operations = [] } = entry.scopeInfo;
    const key = targetKey(scopeType, targetParts);
    const existing = merged.get(key);
    if (existing) {
      existing.scopeInfo = {
        ...existing.scopeInfo,
        operations: unique([...(existing.scopeInfo.operations ?? []), ...operations]),
      };
    } else {
      merged.set(key, { ...entry, scopeInfo: { scopeType, targetParts, operations } });
    }
  });
  return Array.from(merged.values());
}

function mergePending(entries: PrefillPending[]): PrefillPending[] {
  const merged = new Map<string, PrefillPending>();
  entries.forEach((entry) => {
    const key = `${entry.choose}\n${entry.scopeType}`;
    const existing = merged.get(key);
    if (existing) {
      existing.operations = unique([...existing.operations, ...entry.operations]);
    } else {
      merged.set(key, { ...entry, operations: [...entry.operations] });
    }
  });
  return Array.from(merged.values());
}

/**
 * Stage 2: check parsed entries against the loaded scope catalog for a personal key.
 * @param entries entries from {@link parsePrefillSearch}
 * @param scopeSystem catalog helpers from `useScopeSystem`
 * @param skipped stage 1 diagnostics, carried into the result
 * @param options target forms the form accepts
 */
export function checkPrefillEntries(
  entries: PrefillRawEntry[],
  scopeSystem: PrefillScopeSystem,
  skipped: PrefillSkipped[],
  options: PrefillOptions = {},
): PrefillPlan {
  const allSkipped = [...skipped];
  const ready: ReadyEntry[] = [];
  const pending: PrefillPending[] = [];

  entries.forEach(({ raw, scopeType, target, operations }) => {
    if (!scopeSystem.getScopeTypeTargetParts(scopeType)) {
      allSkipped.push({ raw, reason: 'unavailable' });
      return;
    }
    const available = scopeSystem.getScopeTypeOperations(scopeType);
    const knownOperations = operations.filter((operation) => available.includes(operation));
    const unknownOperations = operations.filter((operation) => !available.includes(operation));
    if (knownOperations.length === 0) {
      allSkipped.push({ raw, reason: 'unavailable' });
      return;
    }

    const result = checkTarget(scopeType, target, scopeSystem, options);
    if (result.kind === 'skip') {
      allSkipped.push({ raw, reason: result.reason });
      return;
    }
    if (result.kind === 'pending') {
      if (unknownOperations.length > 0) {
        allSkipped.push({ raw, operations: unknownOperations, reason: 'unavailable' });
      }
      pending.push({ raw, choose: result.choose, scopeType, operations: knownOperations });
      return;
    }

    const scopeInfo: ScopeInfo = {
      scopeType,
      targetParts: result.targetParts,
      operations: knownOperations,
    };
    if (!scopeSystem.isScopeInfoValid(scopeType, scopeInfo)) {
      allSkipped.push({ raw, reason: 'unsupported' });
      return;
    }
    ready.push({
      raw,
      scopeInfo,
      isWildcard: result.isWildcard,
      isTargetless: result.isTargetless,
      unknownOperations,
    });
  });

  const productOf = (scopeType?: string) => scopeSystem.getScopeTypeProductName(scopeType ?? '');
  const productsWithSpecificTargets = new Set([
    ...ready
      .filter((entry) => !entry.isWildcard && !entry.isTargetless)
      .map((entry) => productOf(entry.scopeInfo.scopeType)),
    ...pending.map((entry) => productOf(entry.scopeType)),
  ]);
  const hasTargetedScopeTypes = (product: string) =>
    scopeSystem.getScopeTypesByProduct(product).some((scopeType) => {
      const parts = scopeSystem.getScopeTypeTargetParts(scopeType);
      return !!parts && parts.required.length + parts.optional.length > 0;
    });

  // Filter before merging so every rejected entry keeps its own diagnostic
  const supportedReady = ready.filter((entry) => {
    const product = productOf(entry.scopeInfo.scopeType);
    // The form cannot combine "all experiences" with specific ones in one product (D-007)
    const isMixedWildcard = entry.isWildcard && productsWithSpecificTargets.has(product);
    // The shared editor cannot represent targetless scope types beside targeted ones
    const isMixedTargetless = entry.isTargetless && hasTargetedScopeTypes(product);
    if (isMixedWildcard || isMixedTargetless) {
      allSkipped.push({ raw: entry.raw, reason: 'unsupported' });
      return false;
    }
    if (entry.unknownOperations.length > 0) {
      allSkipped.push({
        raw: entry.raw,
        operations: entry.unknownOperations,
        reason: 'unavailable',
      });
    }
    return true;
  });

  return {
    ready: mergeReady(supportedReady).map((entry) => entry.scopeInfo),
    pending: mergePending(pending),
    skipped: allSkipped,
  };
}

/**
 * Fills each pending entry with the picks for its product, one entry per picked target. An empty list skips the
 * product's entries; an undefined list leaves them pending.
 */
export function completePrefill(
  plan: PrefillPlan,
  picks: PrefillPicks,
  scopeSystem: PrefillScopeSystem,
  options: PrefillOptions = {},
): PrefillPlan {
  const skipped = [...plan.skipped];
  const pending: PrefillPending[] = [];
  const ready = plan.ready.map((scopeInfo) => ({ scopeInfo }));

  plan.pending.forEach((entry) => {
    const targets = picks[scopeSystem.getScopeTypeProductName(entry.scopeType)];
    if (targets === undefined) {
      pending.push(entry);
      return;
    }
    if (targets.length === 0) {
      skipped.push({ raw: entry.raw, operations: entry.operations, reason: 'skippedByUser' });
      return;
    }
    let hasInvalidPick = false;
    targets.forEach((pick) => {
      const target = checkTargetPart(entry.choose, pick, undefined, scopeSystem, options);
      const scopeInfo: ScopeInfo = {
        scopeType: entry.scopeType,
        targetParts: 'value' in target ? [target.value] : [],
        operations: entry.operations,
      };
      if ('reason' in target || !scopeSystem.isScopeInfoValid(entry.scopeType, scopeInfo)) {
        hasInvalidPick = true;
        return;
      }
      ready.push({ scopeInfo });
    });
    // The entry is listed once, however many of its picks were rejected
    if (hasInvalidPick) {
      skipped.push({ raw: entry.raw, operations: entry.operations, reason: 'unsupported' });
    }
  });

  return {
    ready: mergeReady(ready).map((entry) => entry.scopeInfo),
    pending,
    skipped,
  };
}

const firstTargetOf = (scopeInfo: ScopeInfo, scopeSystem: PrefillScopeSystem, partName: string) => {
  const parts = scopeSystem.getScopeTypeTargetParts(scopeInfo.scopeType ?? '');
  const [firstPart] = parts ? [...parts.required, ...parts.optional] : [];
  const target = scopeInfo.targetParts?.[0];
  return firstPart === partName && target !== WildcardTargetPart ? target : undefined;
};

const universeOf = (scopeInfo: ScopeInfo, scopeSystem: PrefillScopeSystem) =>
  firstTargetOf(scopeInfo, scopeSystem, TargetPartNames.Universe);

const universeCreatorOf = (scopeInfo: ScopeInfo, scopeSystem: PrefillScopeSystem) => {
  const target = firstTargetOf(scopeInfo, scopeSystem, TargetPartNames.Creator);
  return target === undefined ? undefined : getCreatorTargetUniverseId(target);
};

const idsOf = (
  plan: PrefillPlan,
  scopeSystem: PrefillScopeSystem,
  targetOf: (scopeInfo: ScopeInfo, scopeSystem: PrefillScopeSystem) => string | undefined,
) =>
  unique(
    plan.ready
      .map((scopeInfo) => targetOf(scopeInfo, scopeSystem))
      .filter((id): id is string => id !== undefined),
  );

/** The specific experiences that ready entries target. Pending entries are picked from the user's own experiences. */
export const getPrefillUniverseIds = (plan: PrefillPlan, scopeSystem: PrefillScopeSystem) =>
  idsOf(plan, scopeSystem, universeOf);

/** The universes that ready entries target with `E` creator targets. Pending entries are picked from editable ones. */
export const getPrefillUniverseCreatorIds = (plan: PrefillPlan, scopeSystem: PrefillScopeSystem) =>
  idsOf(plan, scopeSystem, universeCreatorOf);

/**
 * Moves ready entries the picker would not offer to the skipped list as `unowned`.
 * @param universeIds universe targets that neither the user nor one of the user's groups owns
 * @param scopeSystem catalog helpers from `useScopeSystem`
 * @param universeCreatorIds universes of `E` creator targets that the user can't edit
 */
export function skipUnownedUniverses(
  plan: PrefillPlan,
  universeIds: Set<string>,
  scopeSystem: PrefillScopeSystem,
  universeCreatorIds: Set<string> = new Set(),
): PrefillPlan {
  const isUnowned = (scopeInfo: ScopeInfo) => {
    const universeId = universeOf(scopeInfo, scopeSystem);
    const creatorUniverseId = universeCreatorOf(scopeInfo, scopeSystem);
    return (
      (universeId !== undefined && universeIds.has(universeId)) ||
      (creatorUniverseId !== undefined && universeCreatorIds.has(creatorUniverseId))
    );
  };
  return {
    ...plan,
    ready: plan.ready.filter((scopeInfo) => !isUnowned(scopeInfo)),
    skipped: [
      ...plan.skipped,
      ...plan.ready
        .filter(isUnowned)
        .map(({ scopeType = '', targetParts = [], operations = [] }) => ({
          raw: `${scopeType}:${targetParts.join(',')}:${operations.join(',')}`,
          reason: 'unowned' as const,
        })),
    ],
  };
}

export const isPrefillPlanEmpty = (plan: PrefillPlan) =>
  plan.ready.length === 0 && plan.pending.length === 0;
