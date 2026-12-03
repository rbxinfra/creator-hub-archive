import { captureException } from '@sentry/nextjs';
import { v4 as uuidv4 } from 'uuid';
import {
  creatorKnowledge,
  type CreatorKnowledgeTelemetry,
  type SearchQueryEndedParams,
  type SearchSessionEndedParams,
} from '@rbx/barista-telemetry/creator-knowledge';
import type { UnifiedLogger } from '@rbx/unified-logger';
import { ESearchEventName } from '../../eventStream/enum/DocsSiteSearch';
import type { TSearchResult } from '../types/SearchResult';

// Search quality events, defined in barista-telemetry-definitions
// (namespaces/creator-knowledge/search-quality.yml) and sent with @rbx/barista-telemetry's emitters.
// The tracker listens to the existing DocsSearch_* events, which are unchanged, and derives
// per-query and per-session events from them; the dialog only reports the results it shows.

/** A result set counts as looked at (settled) after this long on screen, a pick, or being the last. */
export const SETTLE_MS = 1000;
/** A dialog session opened within this long of the last one ending continues its search task. */
export const TASK_GAP_MS = 120_000;
export const TASK_STORAGE_KEY = 'rbx.creatorHubSearch.task';

type Relation = SearchQueryEndedParams['relationToPrevious'];
type Change = Exclude<Relation, 'first' | 'sameQuery'>;
type EndReason = SearchQueryEndedParams['endReason'];
type Target = NonNullable<SearchQueryEndedParams['firstSelectionTarget']> | 'recentlyVisited';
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
  shownAt: number;
  /** Time on screen counts only while the tab is visible. */
  hiddenAt?: number;
  hiddenMs: number;
  relation: Relation;
  previousQueryId?: string;
  selections: number;
  /** A result (docs, Creator Hub or Store) was picked: what Query CTR counts. */
  resultPicked: boolean;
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
      }),
    // The Store shortcuts search the live input, which can be ahead of the results shown.
    [ESearchEventName.SearchInStoreClicked]: (p) =>
      this.select('searchInStore', { query: p.query }),
    [ESearchEventName.StoreCategoryTileClicked]: (p) =>
      this.select('storeCategoryTile', { position: position(p.positionIndex), query: p.query }),
    [ESearchEventName.AskAssistantClicked]: () => this.select('askAssistant'),
    [ESearchEventName.RecentlyVisitedClicked]: () => this.select('recentlyVisited'),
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
      });
    const onVisibilityChange = () => guarded(() => this.onVisibilityChange());
    this.logger.events.on('click', onClick);
    window.addEventListener('pagehide', onPageHide);
    window.addEventListener('pageshow', onPageShow);
    document.addEventListener('visibilitychange', onVisibilityChange);
    return () => {
      this.logger.events.off('click', onClick);
      window.removeEventListener('pagehide', onPageHide);
      window.removeEventListener('pageshow', onPageShow);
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

  private show({ isError, ...input }: Parameters<SearchQualityTracker['showResults']>[0]) {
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
      }
      return;
    }
    const next = { text, filter: input.typeFilter };
    if (session.active) {
      const { text: activeText, typeFilter } = session.active;
      this.endQuery(classifyChange({ text: activeText, filter: typeFilter }, next));
    }
    if (failed) {
      return;
    }
    const now = Date.now();
    session.active = {
      ...input,
      id: uuidv4(),
      key,
      query: input.query.trim(),
      text,
      shownAt: now,
      hiddenAt: document.hidden ? now : undefined,
      hiddenMs: 0,
      relation: classifyRelation(this.lastSettled, next),
      previousQueryId: this.lastSettled?.id,
      selections: 0,
      resultPicked: false,
    };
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

  private select(target: Target, where: { position?: number; url?: string; query?: string } = {}) {
    const session = this.session;
    if (!session) {
      return;
    }
    const now = Date.now();
    session.selections += 1;
    if (target === 'recentlyVisited') {
      session.nullState = true;
      return;
    }
    if (target === 'askAssistant') {
      session.assistant = true;
    }
    const query = session.active;
    // No query on screen to credit it to, or a Store shortcut for a query not shown yet.
    if (!query || (where.query !== undefined && normalizeQuery(where.query) !== query.text)) {
      return;
    }
    if (target !== 'askAssistant') {
      // A pick settles its query, so it's the next settled one.
      session.success ??= { at: now, queryIndex: session.settledCount + 1 };
    }
    const shown = where.url ? query.results.findIndex((result) => result.url === where.url) : -1;
    query.selections += 1;
    query.resultPicked ||= target === 'result' || target === 'storeResult';
    query.first ??= { target, position: shown === -1 ? where.position : shown + 1, at: now };
  }

  private endQuery(endReason: EndReason) {
    const session = this.session;
    const query = session?.active;
    if (!session || !query) {
      return;
    }
    session.active = undefined;
    const now = Date.now();
    const stillHidden = query.hiddenAt === undefined ? 0 : now - query.hiddenAt;
    const dwellMs = now - query.shownAt - query.hiddenMs - stillHidden;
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
    };
  }
}
