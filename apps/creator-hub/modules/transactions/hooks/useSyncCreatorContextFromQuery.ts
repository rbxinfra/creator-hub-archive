import { useEffect, useMemo, useRef, useState } from 'react';
import { useRouter } from 'next/router';
import { useGroups } from '@modules/providers/groups/GroupsProvider';

const parsePositiveInt = (raw: string | string[] | undefined): number | null => {
  const value = Array.isArray(raw) ? raw[0] : raw;
  if (!value) {
    return null;
  }
  const id = Number(value);
  return Number.isInteger(id) && id > 0 ? id : null;
};

const PersonalContext = 'personal';

const isPersonalContext = (raw: string | string[] | undefined): boolean =>
  (Array.isArray(raw) ? raw[0] : raw) === PersonalContext;

// The URL can deep-link to a group (`?groupId=<id>`) or back to the personal/user context
// (`?context=personal`, or `?userId=<id>`). `user` context is represented by a null current group.
type ContextTarget = { kind: 'group'; id: number } | { kind: 'user' } | null;

/**
 * When a page is opened via a deep link carrying `?groupId=<id>`, `?context=personal`, or
 * `?userId=<id>` (e.g. a redirect from roblox.com, the publish settings link from Studio, or a
 * wallet email), switch the active creator context to match: `?groupId` to a group the user belongs
 * to, `?context=personal` / `?userId` back to their own personal context. Without this the page
 * falls back to the last creator in localStorage and quietly shows the wrong one.
 *
 * Once the deep link has been consumed (or settled as a no-op) the `?groupId`/`?userId` param is
 * stripped from the URL, so a refresh doesn't re-apply it and a later manual workspace switch isn't
 * fought by the stale param. Only those two params are removed and the rest of the query is
 * preserved, so mounting this on another page cannot clobber params that page relies on.
 *
 * `?context=personal` is kept in the URL so the page stays shareable: anyone who opens the copied
 * link also lands in their own personal context. It is still applied only once per mount, so a
 * manual workspace switch on the page isn't snapped back.
 *
 * Returns `isResolving`: true while the router has not yet hydrated the query, or while a valid,
 * in-scope target from the URL has not yet been applied to the context. Callers gate rendering on it
 * so nothing renders against the previously selected creator first — see each call site for what
 * specifically goes wrong there. Once the router is ready it is never true for links with no
 * directive, malformed ids, or groups the user does not belong to — those are no-ops and the page
 * renders with the existing context.
 */
export default function useSyncCreatorContextFromQuery(): { isResolving: boolean } {
  const router = useRouter();
  const { groups, isFetched, currentGroup, setCurrentGroup } = useGroups();
  const appliedRef = useRef(false);
  const strippedRef = useRef(false);

  const target = useMemo<ContextTarget>(() => {
    if (!router.isReady) {
      return null;
    }
    const groupId = parsePositiveInt(router.query.groupId);
    const isPersonal =
      isPersonalContext(router.query.context) || parsePositiveInt(router.query.userId) !== null;
    // Group and personal directives are mutually exclusive; treat a link carrying both as malformed.
    if (groupId !== null && isPersonal) {
      return null;
    }
    if (isPersonal) {
      // A personal deep link just means "switch me to my personal context". Personal context always
      // shows the signed-in user's own data (the session decides whose data loads, never a
      // `?userId`), so any well-formed `?userId` routes to personal without matching the id.
      return { kind: 'user' };
    }
    return groupId !== null ? { kind: 'group', id: groupId } : null;
  }, [router.isReady, router.query.groupId, router.query.userId, router.query.context]);

  const isMember = target?.kind === 'group' && (groups ?? []).some(({ id }) => id === target.id);

  useEffect(() => {
    // Apply at most once per mount: after the first switch the user is free to change context
    // via the workspace selector without this snapping them back to the URL.
    if (appliedRef.current || target === null || !isFetched) {
      return;
    }
    appliedRef.current = true;
    if (target.kind === 'user') {
      // Write even when `currentGroup` already reads null: it is also null when the stored group id
      // just isn't in the loaded list (e.g. the groups fetch failed), and skipping the write would
      // leave that group selected on the next load.
      setCurrentGroup(null);
    } else if (isMember && currentGroup?.id !== target.id) {
      setCurrentGroup(target.id);
    }
  }, [target, isFetched, isMember, currentGroup, setCurrentGroup]);

  // Gate on router readiness first: before hydration `target` is forced to null, so without this
  // the page would render the previous context for one frame before the deep-linked target is
  // known, flickering isResolving false -> true -> false.
  let isPending = !router.isReady;
  if (!isPending && target !== null) {
    if (target.kind === 'group') {
      // Keep resolving until groups load (membership unknown), then only while an in-scope
      // switch is still pending. Non-members settle to the existing context.
      isPending = !isFetched || (isMember && currentGroup?.id !== target.id);
    } else {
      // Personal: keep resolving until groups have loaded. Before that, `currentGroup` is
      // spuriously null even in a group context (the stored id can't be found in an empty list),
      // which would read as "already personal" and let the strip effect delete the param before
      // the switch to personal ever applies. Once fetched, settle when the context is personal.
      isPending = !isFetched || currentGroup !== null;
    }
  }
  // Once a URL target has settled, stay settled for this mount. `?context=personal` stays in the
  // URL, so without this a later manual switch to a group would read as a pending switch and hold
  // the page loading.
  const [hasSettled, setHasSettled] = useState(false);
  if (!isPending && target !== null && !hasSettled) {
    setHasSettled(true);
  }
  const isResolving = isPending && !hasSettled;

  useEffect(() => {
    // Strip only after resolution settles (never mid-switch) and only when a param is actually
    // present. Runs once per mount; `replace` keeps the consumed link out of history so Back
    // doesn't re-trigger it.
    if (strippedRef.current || !router.isReady || isResolving) {
      return;
    }
    if (router.query.groupId === undefined && router.query.userId === undefined) {
      return;
    }
    strippedRef.current = true;
    const query = { ...router.query };
    delete query.groupId;
    delete query.userId;
    void router.replace({ query }, undefined, { shallow: true });
  }, [router, isResolving]);

  return { isResolving };
}
