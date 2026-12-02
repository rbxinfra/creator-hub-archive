import { useEffect, useMemo, useRef, useState } from 'react';
import type { NextRouter } from 'next/router';
import { useRouter } from 'next/router';
import { useFlag } from '@rbx/flags';
import { isApiKeyPrefillEnabled } from '@generated/flags/openCloud';
import CredentialsTabsStates from '../../app-credentials/enums/CredentialsTabsStates';
import {
  clearPrefillHandoff,
  PrefillHandoffParam,
  readPrefillHandoff,
} from '../utils/prefillHandoff';
import type { PrefillRawEntry, PrefillSkipped } from '../utils/prefillLink';
import { parsePrefillSearch } from '../utils/prefillLink';

export type PrefillSource =
  /** No setup link, the feature is off, or the build target does not support it. */
  | { status: 'none' }
  | { status: 'loading' }
  | { status: 'notice'; notice: 'invalidLink' | 'restoreFailed' }
  | { status: 'ready'; entries: PrefillRawEntry[]; skipped: PrefillSkipped[] };

type InitialLink =
  | { kind: 'none' }
  | { kind: 'link'; search: string }
  | { kind: 'handoff'; id: string; record: { search: string } | null };

type Restore = { status: 'pending' } | { status: 'restored' } | { status: 'failed' };

const readInitialLink = (): InitialLink => {
  if (typeof window === 'undefined') {
    return { kind: 'none' };
  }
  const { search } = window.location;
  const params = new URLSearchParams(search);
  if (params.has('prefill')) {
    return { kind: 'link', search };
  }
  const id = params.get(PrefillHandoffParam);
  if (id !== null) {
    return { kind: 'handoff', id, record: readPrefillHandoff(id, Date.now()) };
  }
  return { kind: 'none' };
};

export const noPrefillSource: PrefillSource = { status: 'none' };
const loadingSource: PrefillSource = { status: 'loading' };
const restoreFailedSource: PrefillSource = { status: 'notice', notice: 'restoreFailed' };

const getUrlBytes = (search: string) =>
  new TextEncoder().encode(`${window.location.origin}${window.location.pathname}${search}`).length;

/** Removes setup-link parameters from the URL without remounting the page, keeping the API Keys tab. */
export const cleanPrefillUrl = (router: NextRouter) =>
  router
    .replace(
      { pathname: router.pathname, query: { activeTab: CredentialsTabsStates.ApiKeysTab } },
      undefined,
      { shallow: true },
    )
    .catch(() => false);

/** True while the URL still carries a setup link or a sign-in handoff. */
export const hasPrefillQuery = (query: NextRouter['query']) =>
  'prefill' in query || PrefillHandoffParam in query;

/**
 * Reads the setup link once when the credentials page mounts. The snapshot is latched, so later query changes,
 * including our own URL cleanup, never re-derive it. A sign-in handoff is restored independently of the flag;
 * applying the link waits for the flag.
 */
export default function usePrefillLinkSource(): PrefillSource {
  const router = useRouter();
  const [initial] = useState(readInitialLink);
  const isLinkPresent = initial.kind !== 'none' && process.env.buildTarget !== 'luobu';
  const { ready: isFlagReady, value: isFlagEnabled } = useFlag(isApiKeyPrefillEnabled);
  const [restore, setRestore] = useState<Restore>({ status: 'pending' });
  const restoreRequest = useRef<Promise<boolean>>(null);
  const noticeCleanupRequest = useRef<Promise<boolean>>(null);

  const linkSource = useMemo((): PrefillSource => {
    if (initial.kind === 'none') {
      return noPrefillSource;
    }
    const search = initial.kind === 'handoff' ? initial.record?.search : initial.search;
    if (search === undefined) {
      return restoreFailedSource;
    }
    const parsed = parsePrefillSearch(search, getUrlBytes(search));
    if (parsed.kind !== 'entries') {
      return { status: 'notice', notice: 'invalidLink' };
    }
    return { status: 'ready', entries: parsed.entries, skipped: parsed.skipped };
  }, [initial]);

  useEffect(() => {
    if (initial.kind !== 'handoff' || !router.isReady || process.env.buildTarget === 'luobu') {
      return undefined;
    }
    let didCancel = false;
    const { record } = initial;
    // Reuse the in-flight replacement on repeated effects rather than issuing competing navigation
    restoreRequest.current ??= record
      ? router.replace(`${router.pathname}${record.search}`, undefined, { shallow: true })
      : cleanPrefillUrl(router).then(() => false);
    restoreRequest.current.then(
      (isRestored) => {
        if (isRestored) {
          // Clear only after the URL holds the link again, so a failed navigation can still be retried
          clearPrefillHandoff(initial.id);
        }
        if (!didCancel) {
          setRestore({ status: isRestored ? 'restored' : 'failed' });
        }
      },
      () => {
        if (!didCancel) {
          setRestore({ status: 'failed' });
        }
      },
    );
    return () => {
      didCancel = true;
    };
  }, [initial, router]);

  useEffect(() => {
    if (
      (initial.kind === 'link' || (initial.kind === 'handoff' && restore.status === 'restored')) &&
      linkSource.status === 'notice' &&
      isLinkPresent &&
      isFlagReady &&
      isFlagEnabled &&
      router.isReady
    ) {
      // The notice comes from the initial snapshot, so cleaning the URL does not dismiss it. Attempt once,
      // including when navigation fails; a failed handoff restoration keeps its record and URL for a retry.
      noticeCleanupRequest.current ??= cleanPrefillUrl(router);
    }
  }, [
    initial,
    isFlagEnabled,
    isFlagReady,
    isLinkPresent,
    linkSource.status,
    restore.status,
    router,
  ]);

  if (!isLinkPresent || (isFlagReady && !isFlagEnabled)) {
    return noPrefillSource;
  }
  if (
    !router.isReady ||
    !isFlagReady ||
    (initial.kind === 'handoff' && restore.status === 'pending')
  ) {
    return loadingSource;
  }
  if (initial.kind === 'handoff' && restore.status === 'failed') {
    return restoreFailedSource;
  }
  return linkSource;
}
