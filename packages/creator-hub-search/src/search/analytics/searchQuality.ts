import { captureException } from '@sentry/nextjs';
import { v4 as uuidv4 } from 'uuid';
import {
  creatorKnowledge,
  type CreatorKnowledgeTelemetry,
  type SearchQueryEndedParams,
  type SearchResultSelectedParams,
  type SearchSessionEndedParams,
} from '@rbx/barista-telemetry/creator-knowledge';
import type { UnifiedLogger } from '@rbx/unified-logger';
import { getDisplayCategory, SearchDisplayCategory } from '../../clients/docSiteSearchType';
import { ESearchEventName } from '../../eventStream/enum/DocsSiteSearch';
import type { TSearchResult } from '../types/SearchResult';

// Search quality events, defined in barista-telemetry-definitions
// (namespaces/creator-knowledge/search-quality.yml) and sent with @rbx/barista-telemetry's emitters.
// The tracker listens to the existing DocsSearch_* events, which are unchanged, and derives
// per-query and per-session events from them; the dialog only reports the results it shows.

/**
 * A search counts as looked at (settled) after its final results are on screen this long, a pick,
 * or being the last. 2s is the classic deliberate-pause threshold in typing research: longer than
 * most pauses mid-query, short enough to keep a zero-result query the creator quickly rewrites.
 */
export const SETTLE_MS = 2000;
/**
 * Results for a query that starts with the last one's, or that it starts with (typing on, or
 * backspacing), within this long, and before the last ones were looked at, continue the same
 * search, as Algolia's analytics aggregates as-you-type searches within 30s: dev → developer →
 * developer products, typed with short pauses, is one search.
 */
export const SEARCH_CONTINUES_MS = 30_000;
/** A dialog session opened within this long of the last one ending continues its search task. */
export const TASK_GAP_MS = 120_000;
export const TASK_STORAGE_KEY = 'rbx.creatorHubSearch.task';
/** Same-tab picks, by selectionId, until the creator comes back to where they searched, or a minute. */
export const PICK_STORAGE_KEY = 'rbx.creatorHubSearch.picks';
/** A pick's mark on the history entry it was made from: Back to that entry is a return. */
export const HISTORY_MARK = 'rbxSearchPick';
/** Back on the page searched from within this long of a pick is a return; under 10s, a bounce. */
export const RETURN_WINDOW_MS = 60_000;

type Relation = SearchQueryEndedParams['relationToPrevious'];
type Change = Exclude<Relation, 'first' | 'sameQuery'>;
type EndReason = SearchQueryEndedParams['endReason'];
type Target = SearchResultSelectedParams['target'];
type Section = SearchResultSelectedParams['section'];
type QuerySection = NonNullable<SearchQueryEndedParams['lastSelectionSection']>;
type Outcome = SearchSessionEndedParams['outcome'];
type Params = Record<string, string>;
type QueryText = { id?: string; text: string; filter: string };

const OUTCOMES = [
  'success',
  'assistantHandoff',
  'nullStateSelection',
  'dismissed',
  'pageHidden',
  'empty',
] as const satisfies readonly Outcome[];
/** Two queries sharing a word at least this long, or */
const MIN_SHARED_WORD_LENGTH = 2;
/** starting with the same this many characters, are an edit rather than a rewrite. */
const SHARED_PREFIX_LENGTH = 3;

/** A value's bucket: labels[i] for the first maxes[i] it's within, the last label above them. */
interface BucketSpec<T extends string> {
  readonly maxes: readonly number[];
  readonly labels: readonly [T, ...T[]];
}
/** Query length, in characters. */
const LENGTH_BUCKETS = {
  maxes: [3, 10, 25],
  labels: ['1to3', '4to10', '11to25', '26plus'],
} as const;
/** The first pick's position, 1-based. */
const POSITION_BUCKETS = {
  maxes: [1, 2, 3, 5, 10],
  labels: ['1', '2', '3', '4to5', '6to10', '11plus'],
} as const;
/** A session's settled queries. */
const NUM_QUERIES_BUCKETS = { maxes: [0, 1, 2, 3], labels: ['0', '1', '2', '3', '4plus'] } as const;
/** From a successful session ending to the next opening: soon is a short click. */
const GAP_BUCKETS = {
  maxes: [10_000, 30_000, 60_000],
  labels: ['under10s', '10to30s', '30to60s', '60to120s'],
} as const;
/** From a pick to being back on the page searched from: under 10s is a bounce. */
const RETURN_BUCKETS = {
  maxes: [10_000, 30_000],
  labels: ['under10s', '10to30s', '30to60s'],
} as const;
const OPEN_INTERACTIONS = ['landingSearchButton', 'shortcut', 'navSearchIcon'] as const;
const CLOSE_INTERACTIONS = ['kbEscape', 'modalClickOut', 'searchCompleted', 'shortcut'] as const;

/** The value, if it's one of these: for the existing events' interactions, and what's stored. */
const oneOf = <T extends string>(values: readonly T[], value: unknown): T | undefined =>
  values.find((v) => v === value);

export const normalizeQuery = (query: string): string =>
  query.trim().toLowerCase().replaceAll(/\s+/g, ' ');

/** How a query differs from another one: never the same, as it's a different result set. */
const classifyChange = (previous: QueryText, next: QueryText): Change => {
  if (previous.text === next.text) {
    return 'filterChanged';
  }
  if (next.text.startsWith(previous.text)) {
    return 'extended';
  }
  const words = new Set(
    previous.text.split(' ').filter((word) => word.length >= MIN_SHARED_WORD_LENGTH),
  );
  const sharesWord = next.text.split(' ').some((word) => words.has(word));
  const sharesPrefix =
    previous.text.length >= SHARED_PREFIX_LENGTH &&
    next.text.startsWith(previous.text.slice(0, SHARED_PREFIX_LENGTH));
  return sharesWord || sharesPrefix ? 'edited' : 'rewritten';
};

/** How a query relates to the one before it, if there was one. */
export const classifyRelation = (previous: QueryText | undefined, next: QueryText): Relation => {
  if (!previous) {
    return 'first';
  }
  if (previous.text === next.text && previous.filter === next.filter) {
    return 'sameQuery';
  }
  return classifyChange(previous, next);
};

/** A result's section, as the dialog groups its results: Creator Hub, Learn or the Store. */
const sectionOf = (result: TSearchResult): 'hub' | 'learn' | 'store' => {
  if (result.storeSearchCategory) {
    return 'store';
  }
  const category = getDisplayCategory(result.documentationContentType);
  if (category === SearchDisplayCategory.Hub) {
    return 'hub';
  }
  return category === SearchDisplayCategory.Store ? 'store' : 'learn';
};

/** The sections a query's results were in, as one value: hubLearn, all, none, … */
const sectionsShown = (results: TSearchResult[]): SearchQueryEndedParams['sectionsShown'] => {
  const shown = new Set(results.map(sectionOf));
  const [hub, learn, store] = [shown.has('hub'), shown.has('learn'), shown.has('store')];
  if (hub && learn && store) {
    return 'all';
  }
  if (hub) {
    return learn ? 'hubLearn' : store ? 'hubStore' : 'hub';
  }
  if (learn) {
    return store ? 'learnStore' : 'learn';
  }
  return store ? 'store' : 'none';
};

/** A same-origin URL's path, to tell where a pick goes; else undefined. */
const pathOf = (url: string | undefined): string | undefined => {
  if (!url) {
    return undefined; // Not a page: new URL('', origin) would be the site's root.
  }
  try {
    const parsed = new URL(url, window.location.origin);
    return parsed.origin === window.location.origin ? parsed.pathname : undefined;
  } catch {
    return undefined;
  }
};

/** The docs site's base path, which its links add (Next's basePath; DynamicallyRouted on Creator Hub). */
const DOCS_BASE_PATH = /^\/docs(?=\/|$)/;
/** A locale prefix, as the search client puts on docs results' URLs: /en-us/… */
const LOCALE_PREFIX = /^\/[a-z]{2}-[a-z0-9]{2}(?=\/|$)/;

/**
 * The page a path shows, whichever app links it: without the docs site's base path or a locale.
 * A docs result's URL is /en-us/a, its link /docs/en-us/a, and the docs site's own path the same.
 */
const pageOf = (path: string): string =>
  path.replace(DOCS_BASE_PATH, '').replace(LOCALE_PREFIX, '').replace(/\/$/, '') || '/';

interface PendingPick {
  selectionId: string;
  queryId?: string;
  section: Section;
  target: Target;
  resultUrl?: string;
  /** The page searched from, and when the pick was. */
  from: string;
  at: number;
  ids: { searchSessionId: string; searchTaskId: string; currentProduct: string; locale: string };
  searchVersion: number;
  hubQueryVersion?: number;
}

const isPendingPick = (value: unknown): value is PendingPick =>
  typeof value === 'object' &&
  value !== null &&
  'from' in value &&
  typeof value.from === 'string' &&
  'at' in value &&
  typeof value.at === 'number' &&
  'ids' in value &&
  typeof value.ids === 'object';

/** Pending picks, without those over a minute old (or unreadable). */
const readPicks = (now: number): Record<string, PendingPick> => {
  let stored: unknown;
  try {
    stored = JSON.parse(window.sessionStorage.getItem(PICK_STORAGE_KEY) ?? '{}');
  } catch {
    return {};
  }
  const picks: Record<string, PendingPick> = {};
  if (typeof stored === 'object' && stored !== null) {
    Object.entries(stored).forEach(([id, pick]: [string, unknown]) => {
      if (isPendingPick(pick) && now - pick.at <= RETURN_WINDOW_MS) {
        picks[id] = pick;
      }
    });
  }
  return picks;
};

const writePicks = (picks: Record<string, PendingPick>) => {
  try {
    if (Object.keys(picks).length > 0) {
      window.sessionStorage.setItem(PICK_STORAGE_KEY, JSON.stringify(picks));
    } else {
      window.sessionStorage.removeItem(PICK_STORAGE_KEY);
    }
  } catch {
    // Storage unavailable: returns can't be seen.
  }
};

/** The pick the current history entry was made from, if any. */
const markOf = (state: unknown): string | undefined => {
  if (typeof state === 'object' && state !== null && HISTORY_MARK in state) {
    const mark: unknown = state[HISTORY_MARK];
    return typeof mark === 'string' ? mark : undefined;
  }
  return undefined;
};

/**
 * The mark of the entry this document loaded into, as the browser restored it. Read as this
 * module loads, before Next's Pages Router replaces history.state with its own as it starts
 * (asynchronously, after the app's modules load), so a page loaded by Back knows its entry. If
 * the module loads later, the mark is missed: a return isn't seen, rather than a wrong one.
 */
const loadedMark = typeof window === 'undefined' ? undefined : markOf(window.history.state);

/** Marks the current history entry with a pick, or clears its mark, keeping the router's state. */
const markEntry = (selectionId?: string) => {
  const state: unknown = window.history.state;
  const rest = Object.fromEntries(
    Object.entries(typeof state === 'object' && state !== null ? state : {}).filter(
      ([key]) => key !== HISTORY_MARK,
    ),
  );
  try {
    window.history.replaceState(selectionId ? { ...rest, [HISTORY_MARK]: selectionId } : rest, '');
  } catch {
    // History unavailable: Back within the app can't be seen.
  }
};

/** Whether this document loaded by Back or Forward: only then is landing on a page a return. */
const loadedByHistory = (): boolean => {
  const [entry] = performance.getEntriesByType?.('navigation') ?? [];
  return entry !== undefined && 'type' in entry && entry.type === 'back_forward';
};
/** A document's load is checked once, by the first tracker to attach. */
let loadChecked = false;

const bucket = <T extends string>(value: number, { maxes, labels }: BucketSpec<T>): T => {
  const index = maxes.findIndex((max) => value <= max);
  return labels[index === -1 ? maxes.length : index] ?? labels[0];
};

interface ActiveQuery {
  id: string;
  key: string;
  query: string;
  text: string;
  typeFilter: string;
  isRecommended: boolean;
  results: TSearchResult[];
  isSemantic?: boolean;
  /** The creator's hub query version as its results were shown: sent with it when it ends. */
  hubQueryVersion?: number;
  shownAt: number;
  /** Time on screen counts only while the tab is visible. */
  hiddenAt?: number;
  hiddenMs: number;
  relation: Relation;
  previousQueryId?: string;
  selections: number;
  /** A result (docs, Creator Hub or Store) was picked: what Query CTR counts. */
  resultPicked: boolean;
  /** The last pick's section: a section's CTR counts it. */
  lastSection?: QuerySection;
  first?: {
    target: NonNullable<SearchQueryEndedParams['firstSelectionTarget']>;
    position?: number;
    at: number;
  };
}

interface Session {
  id: string;
  taskId: string;
  openedAt: number;
  context: { currentProduct: string; locale: string; refPageUrl: string };
  openInteraction?: SearchSessionEndedParams['openInteraction'];
  previous?: { id: string; endedAt: number; outcome?: Outcome };
  settledCount: number;
  selections: number;
  success?: { at: number; queryIndex: number };
  assistant: boolean;
  nullState: boolean;
  firstQuery?: string;
  finalQuery?: string;
  active?: ActiveQuery;
}

interface TaskRecord {
  taskId: string;
  sessionId: string;
  endedAt: number;
  outcome: unknown;
  lastQuery?: QueryText;
}

const isTaskRecord = (value: unknown): value is TaskRecord =>
  typeof value === 'object' &&
  value !== null &&
  'taskId' in value &&
  typeof value.taskId === 'string' &&
  'sessionId' in value &&
  typeof value.sessionId === 'string' &&
  'endedAt' in value &&
  typeof value.endedAt === 'number';

const position = (index: string | undefined) =>
  index === undefined ? undefined : Number(index) + 1;

/** Runs fn; the tracker mustn't break the existing events, or the dialog, if it fails. */
const guarded = (fn: () => void) => {
  try {
    fn();
  } catch (error) {
    captureException(error);
  }
};

export class SearchQualityTracker {
  private searchVersion = 1;

  /**
   * The Creator Hub pages query the backend used for this creator: the highest any response
   * said. A response that didn't query the Creator Hub pages (Learn only, or signed out) says 1
   * even in the experiment's Treatment, so 2, once seen, is the creator's variant.
   */
  private hubQueryVersion?: number;

  private session?: Session;

  private lastSettled?: QueryText;

  /** The session the page hid during, to resume if it comes back from the back-forward cache. */
  private restorable?: Params;

  private readonly telemetry: CreatorKnowledgeTelemetry;

  // What each existing DocsSearch_* click event means here.
  private readonly handlers: Record<string, (params: Params) => void> = {
    [ESearchEventName.DialogOpened]: (p) => this.openSession(p),
    [ESearchEventName.DialogClosed]: (p) =>
      this.endSession('closed', oneOf(CLOSE_INTERACTIONS, p.interaction)),
    // A result's position is where it's shown, by its URL; rank (its index among every result,
    // shown or not) is the fallback, e.g. for a result shown after the snapshot ("show more").
    [ESearchEventName.ResultClicked]: (p) =>
      this.select(p.storeSearchCategory ? 'storeResult' : 'result', {
        url: p.resultUrl,
        position: position(p.rank),
        interaction: p.interaction,
      }),
    // The Store shortcuts search the live input, which can be ahead of the results shown.
    [ESearchEventName.SearchInStoreClicked]: (p) =>
      this.select('searchInStore', {
        query: p.query,
        url: p.resultUrl,
        interaction: p.interaction,
      }),
    [ESearchEventName.StoreCategoryTileClicked]: (p) =>
      this.select('storeCategoryTile', {
        position: position(p.positionIndex),
        query: p.query,
        url: p.resultUrl,
        interaction: p.interaction,
      }),
    [ESearchEventName.AskAssistantClicked]: (p) =>
      this.select('askAssistant', { interaction: p.interaction }),
    [ESearchEventName.RecentlyVisitedClicked]: (p) =>
      this.select('recentlyVisited', {
        position: position(p.rank),
        url: p.visitedUrl,
        interaction: p.interaction,
      }),
  };

  constructor(private readonly logger: UnifiedLogger) {
    this.telemetry = creatorKnowledge(logger);
  }

  /** Starts listening to the logger's events and the page; returns a function that stops. */
  attach(): () => void {
    const onClick = ({ eventName, parameters }: { eventName?: string; parameters?: Params }) => {
      const handler = eventName ? this.handlers[eventName] : undefined;
      const sessionId = parameters?.searchSessionId;
      if (
        handler &&
        (eventName === ESearchEventName.DialogOpened || sessionId === this.session?.id)
      ) {
        guarded(() => handler(parameters ?? {}));
      }
    };
    const onPageHide = () => guarded(() => this.endSession('pageHidden'));
    const onPageShow = (event: PageTransitionEvent) =>
      guarded(() => {
        if (event.persisted && this.restorable && !this.session) {
          this.openSession(this.restorable);
        }
        if (event.persisted) {
          this.checkReturn();
        }
      });
    // Back within this document (client-side navigation), to the entry searched from.
    const onPopState = () => guarded(() => this.checkReturn());
    if (!loadChecked) {
      loadChecked = true;
      if (loadedByHistory()) {
        guarded(() => this.checkReturn(loadedMark));
      }
    }
    const onVisibilityChange = () => guarded(() => this.onVisibilityChange());
    this.logger.events.on('click', onClick);
    window.addEventListener('pagehide', onPageHide);
    window.addEventListener('pageshow', onPageShow);
    window.addEventListener('popstate', onPopState);
    document.addEventListener('visibilitychange', onVisibilityChange);
    return () => {
      this.logger.events.off('click', onClick);
      window.removeEventListener('pagehide', onPageHide);
      window.removeEventListener('pageshow', onPageShow);
      window.removeEventListener('popstate', onPopState);
      document.removeEventListener('visibilitychange', onVisibilityChange);
    };
  }

  /** The dialog is showing these results, in this order, for this query and filter. */
  showResults(input: {
    query: string;
    typeFilter: string;
    isRecommended: boolean;
    results: TSearchResult[];
    /** Whether the search was semantic, from its response; else, from its results. */
    isSemantic?: boolean;
    /** The search failed: with no results, there's nothing to look at, so it isn't a query. */
    isError?: boolean;
    /** The Creator Hub pages query its response says the backend used. */
    hubQueryVersion?: number;
  }): void {
    guarded(() => this.show(input));
  }

  setSearchVersion(searchVersion: number): void {
    this.searchVersion = searchVersion;
  }

  /** The query was emptied. */
  clearQuery(): void {
    guarded(() => this.endQuery('cleared'));
  }

  private show({
    isError,
    hubQueryVersion,
    ...input
  }: Parameters<SearchQualityTracker['showResults']>[0]) {
    if (hubQueryVersion !== undefined) {
      this.hubQueryVersion = Math.max(this.hubQueryVersion ?? hubQueryVersion, hubQueryVersion);
    }
    const session = this.session;
    const text = normalizeQuery(input.query);
    const key = `${text}|${input.typeFilter}`;
    if (!session || !text) {
      return;
    }
    const failed = isError === true && input.results.length === 0;
    if (session.active?.key === key) {
      if (!failed) {
        session.active.results = input.results;
        session.active.isSemantic = input.isSemantic ?? session.active.isSemantic;
        session.active.hubQueryVersion = this.hubQueryVersion;
      }
      return;
    }
    const now = Date.now();
    const { active } = session;
    const next = { text, filter: input.typeFilter };
    // A recommendation picked is a search of its own; a failed one ends the search below.
    if (
      active &&
      !failed &&
      !input.isRecommended &&
      this.continues(active, text, next.filter, now)
    ) {
      // Still being typed: the same search, with this query, and its results on screen from now.
      active.key = key;
      active.text = text;
      active.query = input.query.trim();
      active.results = input.results;
      active.isSemantic = input.isSemantic;
      active.hubQueryVersion = this.hubQueryVersion;
      active.isRecommended = input.isRecommended;
      active.shownAt = now;
      active.hiddenAt = document.hidden ? now : undefined;
      active.hiddenMs = 0;
      // Against the query before the search, not its first keystroke's.
      active.relation = classifyRelation(this.lastSettled, next);
      return;
    }
    if (active) {
      this.endQuery(classifyChange({ text: active.text, filter: active.typeFilter }, next));
    }
    if (failed) {
      return;
    }
    session.active = {
      ...input,
      id: uuidv4(),
      key,
      query: input.query.trim(),
      text,
      hubQueryVersion: this.hubQueryVersion,
      shownAt: now,
      hiddenAt: document.hidden ? now : undefined,
      hiddenMs: 0,
      relation: classifyRelation(this.lastSettled, next),
      previousQueryId: this.lastSettled?.id,
      selections: 0,
      resultPicked: false,
    };
  }

  /**
   * Whether results for this query continue the active search, as its creator types on: nothing
   * picked from it, the same filter, within 30s, and not yet looked at (on screen for SETTLE_MS:
   * results looked at, a zero-result query among them, are a query of their own). Typing on
   * continues it; backspacing does while SHARED_PREFIX_LENGTH characters are left, so `doors` →
   * `d` → `dragons` is two searches, not one.
   */
  private continues(active: ActiveQuery, text: string, typeFilter: string, now: number): boolean {
    const typingOn = text.startsWith(active.text);
    const backspacing = active.text.startsWith(text) && text.length >= SHARED_PREFIX_LENGTH;
    return (
      active.selections === 0 &&
      active.typeFilter === typeFilter &&
      now - active.shownAt <= SEARCH_CONTINUES_MS &&
      this.visibleDwell(active, now) < SETTLE_MS &&
      (typingOn || backspacing)
    );
  }

  /** How long a search's results have been on screen while the tab was visible. */
  private visibleDwell(query: ActiveQuery, now: number): number {
    const stillHidden = query.hiddenAt === undefined ? 0 : now - query.hiddenAt;
    return now - query.shownAt - query.hiddenMs - stillHidden;
  }

  private onVisibilityChange() {
    const query = this.session?.active;
    if (!query) {
      return;
    }
    const now = Date.now();
    if (document.hidden) {
      query.hiddenAt ??= now;
    } else if (query.hiddenAt !== undefined) {
      query.hiddenMs += now - query.hiddenAt;
      query.hiddenAt = undefined;
    }
  }

  private openSession(params: Params) {
    this.endSession('closed');
    this.restorable = undefined;
    const now = Date.now();
    const task = this.readTask(now);
    this.lastSettled = typeof task?.lastQuery?.text === 'string' ? task.lastQuery : undefined;
    this.session = {
      id: params.searchSessionId,
      taskId: task?.taskId ?? uuidv4(),
      openedAt: now,
      context: {
        currentProduct: params.currentProduct,
        locale: params.locale,
        refPageUrl: params.refPageUrl,
      },
      openInteraction: oneOf(OPEN_INTERACTIONS, params.interaction),
      previous: task && {
        id: task.sessionId,
        endedAt: task.endedAt,
        outcome: oneOf(OUTCOMES, task.outcome),
      },
      settledCount: 0,
      selections: 0,
      assistant: false,
      nullState: false,
    };
  }

  private select(
    target: Target,
    where: { position?: number; url?: string; query?: string; interaction?: string } = {},
  ) {
    const session = this.session;
    if (!session) {
      return;
    }
    const now = Date.now();
    session.selections += 1;
    if (target === 'recentlyVisited') {
      session.nullState = true;
    }
    if (target === 'askAssistant') {
      session.assistant = true;
    }
    const active = session.active;
    // No query on screen to credit it to, or a Store shortcut for a query not shown yet.
    const query =
      target === 'recentlyVisited' ||
      (where.query !== undefined && normalizeQuery(where.query) !== active?.text)
        ? undefined
        : active;
    const shownAt = where.url && query ? query.results.findIndex((r) => r.url === where.url) : -1;
    const shown = shownAt === -1 ? undefined : query?.results[shownAt];
    const at = shownAt === -1 ? where.position : shownAt + 1;
    const section = this.sectionOfPick(target, shown, where.url);
    if (query && target !== 'recentlyVisited') {
      if (target !== 'askAssistant') {
        // A pick settles its query, so it's the next settled one.
        session.success ??= { at: now, queryIndex: session.settledCount + 1 };
      }
      query.selections += 1;
      query.resultPicked ||= target === 'result' || target === 'storeResult';
      query.lastSection = section === 'recentlyVisited' ? undefined : section;
      query.first ??= { target, position: at, at: now };
    }
    // A modifier key opens a new tab; so does an external docs link (SearchListItemLink).
    const opensNewTab =
      /:(ctrl|cmd|shift|middle)$/.test(where.interaction ?? '') ||
      (target === 'result' && !!where.url?.startsWith('http'));
    const selectionId = uuidv4();
    this.telemetry.searchResultSelected({
      ...this.ids(session),
      selectionId,
      queryId: query?.id,
      section,
      target,
      position: at,
      resultUrl: where.url,
      opensNewTab,
    });
    // A same-tab pick to another page: watch for the creator coming back.
    const to = pathOf(where.url);
    const from = window.location.pathname;
    if (!opensNewTab && to !== undefined && pageOf(to) !== pageOf(from)) {
      const { searchSessionId, searchTaskId, currentProduct, locale } = this.ids(session);
      const pick: PendingPick = {
        selectionId,
        queryId: query?.id,
        section,
        target,
        resultUrl: where.url,
        from,
        at: now,
        ids: { searchSessionId, searchTaskId, currentProduct, locale },
        searchVersion: this.searchVersion,
        hubQueryVersion: this.hubQueryVersion,
      };
      // Several can be pending: a pick, then a pick from the page it went to, then Back twice.
      writePicks({ ...readPicks(now), [selectionId]: pick });
      markEntry(selectionId);
    }
  }

  /** Where a pick was in the dialog: its result's section, or the Store, Ask Assistant, … */
  private sectionOfPick(target: Target, shown: TSearchResult | undefined, url?: string): Section {
    if (target === 'recentlyVisited' || target === 'askAssistant') {
      return target;
    }
    if (target !== 'result') {
      return 'store';
    }
    if (shown) {
      return sectionOf(shown);
    }
    // Not in the snapshot (shown after it): by its URL, as the search client builds them. A docs
    // result's is locale-prefixed (/en-us/…), or on another site (videos, the DevForum); a Creator
    // Hub result's is neither.
    const path = pathOf(url);
    if (path === undefined) {
      return 'learn';
    }
    const inDocs = DOCS_BASE_PATH.test(path) || LOCALE_PREFIX.test(path);
    return inDocs ? 'learn' : 'hub';
  }

  /**
   * If the creator is back on the history entry they searched from, within a minute of a
   * same-tab pick, say so. The entry carries the pick's mark, so the same page reached another
   * way (a link: a new entry) isn't a return, and a pick from an entry that's still reachable
   * stays pending until it's a minute old. `mark` is the entry's: by default, the current
   * history.state's (Back within the app, a bfcache restore); for a page loaded by Back, as it
   * loaded.
   */
  private checkReturn(mark = markOf(window.history.state)) {
    const now = Date.now();
    const picks = readPicks(now);
    const found = mark === undefined ? undefined : picks[mark];
    const pick = found?.from === window.location.pathname ? found : undefined;
    if (pick) {
      const msToReturn = now - pick.at;
      this.telemetry.searchResultReturned({
        ...pick.ids,
        refPageUrl: pick.from,
        searchVersion: pick.searchVersion,
        hubQueryVersion: pick.hubQueryVersion,
        selectionId: pick.selectionId,
        queryId: pick.queryId,
        section: pick.section,
        target: pick.target,
        resultUrl: pick.resultUrl,
        msToReturn,
        returnBucket: bucket(msToReturn, RETURN_BUCKETS),
      });
      delete picks[pick.selectionId];
      markEntry();
    }
    writePicks(picks);
  }

  private endQuery(endReason: EndReason) {
    const session = this.session;
    const query = session?.active;
    if (!session || !query) {
      return;
    }
    session.active = undefined;
    const now = Date.now();
    const dwellMs = this.visibleDwell(query, now);
    const settled =
      dwellMs >= SETTLE_MS ||
      query.selections > 0 ||
      endReason === 'closed' ||
      endReason === 'pageHidden';
    let queryIndex: number | undefined;
    if (settled) {
      session.settledCount += 1;
      queryIndex = session.settledCount;
      session.firstQuery ??= query.query;
      session.finalQuery = query.query;
      this.lastSettled = { id: query.id, text: query.text, filter: query.typeFilter };
    }
    const { first } = query;
    this.telemetry.searchQueryEnded({
      ...this.ids(session),
      hubQueryVersion: query.hubQueryVersion,
      queryId: query.id,
      queryIndex,
      isFirstQuery: queryIndex === 1,
      previousQueryId: query.previousQueryId,
      relationToPrevious: query.relation,
      query: query.query,
      queryNormalized: query.text,
      queryLength: query.query.length,
      queryWordCount: query.text.split(' ').length,
      queryLengthBucket: bucket(query.query.length, LENGTH_BUCKETS),
      querySource: query.isRecommended ? 'recommendation' : 'typed',
      typeFilter: query.typeFilter,
      isSemantic: query.isSemantic ?? query.results.some((result) => result.isSemantic),
      numResults: query.results.length,
      numStoreResults: query.results.filter((result) => result.storeSearchCategory).length,
      resultState: query.results.length > 0 ? 'some' : 'none',
      resultUrls: query.results.map((result) => result.url),
      settled,
      dwellMs,
      selectionCount: query.selections,
      hasSelection: query.selections > 0,
      hasResultSelection: query.resultPicked,
      sectionsShown: sectionsShown(query.results),
      lastSelectionSection: query.lastSection,
      firstSelectionTarget: first?.target,
      firstSelectionPosition: first?.position,
      firstSelectionPositionBucket: first?.position
        ? bucket(first.position, POSITION_BUCKETS)
        : undefined,
      msToFirstSelection: first && first.at - query.shownAt,
      endReason,
    });
  }

  private endSession(
    endReason: 'closed' | 'pageHidden',
    closeInteraction?: SearchSessionEndedParams['closeInteraction'],
  ) {
    const session = this.session;
    if (!session) {
      return;
    }
    this.endQuery(endReason);
    this.session = undefined;
    // A dialog open when the page hid is still open if the page comes back from the bfcache.
    this.restorable =
      endReason === 'pageHidden'
        ? {
            searchSessionId: session.id,
            ...session.context,
            ...(session.openInteraction ? { interaction: session.openInteraction } : {}),
          }
        : undefined;
    const now = Date.now();
    const outcome = this.outcomeOf(session, endReason);
    const { success, previous } = session;
    const gap = previous && session.openedAt - previous.endedAt;
    let successAt: SearchSessionEndedParams['successAt'] = 'none';
    if (success) {
      successAt = success.queryIndex === 1 ? 'firstQuery' : 'laterQuery';
    }
    this.telemetry.searchSessionEnded({
      ...this.ids(session),
      openInteraction: session.openInteraction,
      closeInteraction,
      outcome,
      successAt,
      numQueries: session.settledCount,
      numQueriesBucket: bucket(session.settledCount, NUM_QUERIES_BUCKETS),
      numSelections: session.selections,
      successQueryIndex: success?.queryIndex,
      durationMs: now - session.openedAt,
      msToSuccess: success && success.at - session.openedAt,
      firstQuery: session.firstQuery,
      finalQuery: session.finalQuery,
      previousSessionId: previous?.id,
      msSincePreviousSession: gap,
      previousSessionOutcome: previous?.outcome,
      // Searching again soon after a success is a short click: what was picked didn't do.
      searchedAgainAfter:
        previous?.outcome === 'success' && gap !== undefined
          ? bucket(gap, GAP_BUCKETS)
          : 'notAfterSuccess',
    });
    const task: TaskRecord = {
      taskId: session.taskId,
      sessionId: session.id,
      endedAt: now,
      outcome,
      lastQuery: this.lastSettled,
    };
    try {
      window.sessionStorage.setItem(TASK_STORAGE_KEY, JSON.stringify(task));
    } catch {
      // Storage unavailable: each session is its own task.
    }
  }

  private outcomeOf(session: Session, endReason: string): Outcome {
    if (session.success) {
      return 'success';
    }
    if (session.assistant) {
      return 'assistantHandoff';
    }
    if (session.nullState) {
      return 'nullStateSelection';
    }
    if (endReason === 'pageHidden') {
      return 'pageHidden';
    }
    return session.settledCount > 0 ? 'dismissed' : 'empty';
  }

  /** The search task this tab's last session belongs to, if it ended recently enough to continue. */
  private readTask(now: number): TaskRecord | undefined {
    try {
      const task: unknown = JSON.parse(window.sessionStorage.getItem(TASK_STORAGE_KEY) ?? 'null');
      return isTaskRecord(task) && now - task.endedAt <= TASK_GAP_MS ? task : undefined;
    } catch {
      return undefined; // Storage unavailable or malformed: a new task.
    }
  }

  private ids(session: Session) {
    return {
      searchSessionId: session.id,
      searchTaskId: session.taskId,
      ...session.context,
      searchVersion: this.searchVersion,
      hubQueryVersion: this.hubQueryVersion,
    };
  }
}
