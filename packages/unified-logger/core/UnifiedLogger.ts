import type { BaseEvent } from '../event';
import {
  PageLoadEvent,
  ClickEvent,
  HoverEvent,
  ImpressionEvent,
  WebVitalsEvent,
  ErrorEvent,
  SessionEvent,
} from '../event';
import ApiVitalsEvent from '../event/ApiVitalsEvent';
import FormVitalsEvent from '../event/FormVitalsEvent';
import type { TSessionEventName } from '../event/SessionEvent';
import type { WebVitalsPageContext } from '../event/WebVitalsEvent';
import {
  CreatorWebEventLogger,
  HostRoutedEventStreamLogger,
  PageSettledTracker,
} from '../eventLogger';
import ConsoleEventLogger from '../eventLogger/ConsoleEventLogger';
import type EventLogger from '../eventLogger/EventLogger';
import type { HostRoutedEventProperties } from '../eventLogger/HostRoutedEventStreamLogger';
import type { TPageSettledOutcome } from '../eventLogger/PageSettledTracker';
import emitter from '../utils/emitter';
import type { ISessionService } from '../utils/SessionService';
import SessionService from '../utils/SessionService';
import toEventUrl from '../utils/toEventUrl';
import type { TProduct, TTag } from './types';

function pushStateWithListener() {
  const orig = window.history.pushState;
  return function overridePushState(this: unknown, ...args: Parameters<typeof orig>) {
    // oxlint-disable-next-line typescript/no-confusing-void-expression
    const rv = orig.apply(this, args);
    const event = new Event('pushState');
    window.dispatchEvent(event);
    return rv;
  };
}

export type TUnifiedLoggerConfigs = {
  eventBaseUrl: string;
  product: TProduct;
  commonEventParameters?: Record<string, string>;
  debugMode?: boolean;
  eventLogger?: EventLogger;
  sessionProductGroup?: TProduct;
  disableSession?: boolean;
  /**
   * Strip query strings from logged URLs and referrers. Page loads that differ only by query
   * are deduplicated.
   */
  omitUrlQuery?: boolean;
};
export type TRawBaseEvent = {
  eventName: string;
  parameters?: Record<string, string>;
};
export type TRawTaggableEvent = TRawBaseEvent & { tags?: TTag[] };
export type TRawImpressionEvent = TRawTaggableEvent;
export type TRawClickEvent = TRawTaggableEvent;
export type TRawHoverEvent = TRawTaggableEvent;
export type TRawWebVitalsEvent = TRawTaggableEvent & { pageContext?: WebVitalsPageContext };
export type TRawPageSettledEvent = {
  navigationId: number;
  page: string;
  outcome: TPageSettledOutcome;
};
export type TRawAPIErrorEvent = TRawTaggableEvent;
export type TRawAPILoadEvent = TRawTaggableEvent;
export type TRawErrorEvent = TRawTaggableEvent;
export type TRawFormVitalsEvent = TRawTaggableEvent & {
  eventName: 'form_submission_started' | 'form_submission_succeeded' | 'form_submission_failed';
};
export type TRawSessionEvent = TRawTaggableEvent & {
  eventName: TSessionEventName;
  sessionId: string;
};
export type TRawHostRoutedEvent = {
  eventType: string;
  context: string;
  properties: HostRoutedEventProperties;
  hostProperties?: HostRoutedEventProperties;
};
export type TRawEvent =
  | { eventType: 'pageload' }
  | ({ eventType: 'click' } & TRawClickEvent)
  | ({ eventType: 'impression' } & TRawImpressionEvent)
  | ({ eventType: 'hover' } & TRawHoverEvent)
  | ({ eventType: 'webvitals' } & TRawWebVitalsEvent)
  | ({ eventType: 'apivitals' } & TRawWebVitalsEvent)
  | ({ eventType: 'formvitals' } & TRawFormVitalsEvent)
  | ({ eventType: 'error' } & TRawErrorEvent)
  | ({ eventType: 'session' } & TRawSessionEvent);

export type TPageLoadEventCallback = (event: PageLoadEvent) => void;
type EventsMap = {
  pageload: PageLoadEvent;
  click: ClickEvent;
  impression: ImpressionEvent;
  hover: HoverEvent;
  webvitals: WebVitalsEvent;
  apivitals: ApiVitalsEvent;
  formvitals: FormVitalsEvent;
  error: ErrorEvent;
  session: SessionEvent;
};

export default class UnifiedLogger {
  private eventLoggers: EventLogger[] = [];

  private debugMode = false;

  private product: TProduct;

  private commonEventParameters: Record<string, string> | undefined;

  // session scope: products with same sessionProductGroup will share the same session
  private sessionProductGroup: TProduct;

  private sessionService: ISessionService;

  // EventStream sender for host-routed, feature-owned event envelopes.
  private hostRoutedEventStreamLogger: HostRoutedEventStreamLogger;

  private disableSession: boolean;

  // used to skip accidental duplicated pageload event
  private lastPageLoadUrl: string | undefined;

  // used to track referrer of the pageload
  private referrer: string | undefined;

  private omitUrlQuery: boolean;

  private isAutoCollectEnabled = false;

  events = emitter<EventsMap>();

  // Navigation state belongs to this logger and survives page component remounts.
  readonly pageSettledTracker = new PageSettledTracker();

  // /**
  //  * Creates an instance of UnifiedLogger.
  //  * @param eventBaseUrl The base URL for event logging endpoints.
  //  * @param product The product identifier for which events will be logged.
  //  * @param debugMode Optional. If true, enables debug mode which may activate additional logging mechanisms.
  //  * @param eventLogger Optional. A specific EventLogger instance to use for logging events.
  //  * @param sessionProductGroup Optional. Defines a product group for session-based event tracking.
  //  *                             If not provided, the product parameter is used.
  //  * @param disableSession Optional. If true, disables session-based event tracking.
  //  */
  constructor({
    eventBaseUrl,
    product,
    commonEventParameters,
    debugMode,
    eventLogger,
    sessionProductGroup,
    disableSession = false,
    omitUrlQuery = false,
  }: TUnifiedLoggerConfigs) {
    this.eventLoggers.push(eventLogger ?? new CreatorWebEventLogger({ eventBaseUrl }));
    this.debugMode = !!debugMode;
    this.product = product;
    this.commonEventParameters = commonEventParameters;
    this.sessionProductGroup = sessionProductGroup ?? product;
    if (this.debugMode) {
      this.eventLoggers.push(new ConsoleEventLogger());
    }
    this.hostRoutedEventStreamLogger = new HostRoutedEventStreamLogger({
      eventBaseUrl,
    });
    this.disableSession = disableSession;
    this.omitUrlQuery = omitUrlQuery;
    this.sessionService = this.disableSession
      ? { getOrCreateSessionId: () => {} } // dummy session service if session is disabled
      : new SessionService({
          productName: this.sessionProductGroup,
          onSessionRefresh: this.onSessionRefresh,
        });
  }

  getEventLoggers(): EventLogger[] {
    return this.eventLoggers;
  }

  // auto collect pageload events
  trackPageLoad() {
    if (this.isAutoCollectEnabled) {
      return;
    }
    this.isAutoCollectEnabled = true;

    window.history.pushState = pushStateWithListener();
    // For URL changes
    window.addEventListener('pushState', () => {
      setTimeout(() => {
        this.logPageLoadEvent();
      });
    });

    // For backward/forward button clicks
    window.addEventListener('popstate', () => {
      setTimeout(() => {
        this.logPageLoadEvent();
      });
    });

    // initial pageload
    this.logPageLoadEvent();
  }

  private logEventToLogger(event: BaseEvent) {
    if (this.commonEventParameters) {
      event.parameters = { ...this.commonEventParameters, ...event.parameters };
    }
    this.eventLoggers.forEach((eventLogger) => {
      eventLogger.logEvent(event);
    });
  }

  logEvent(event: TRawEvent) {
    switch (event.eventType) {
      case 'pageload':
        this.logPageLoadEvent();
        break;
      case 'click':
        this.logClickEvent({
          eventName: event.eventName,
          parameters: event.parameters,
          tags: event.tags,
        });
        break;
      case 'impression':
        this.logImpressionEvent({
          eventName: event.eventName,
          parameters: event.parameters,
          tags: event.tags,
        });
        break;
      case 'hover':
        this.logHoverEvent({
          eventName: event.eventName,
          parameters: event.parameters,
          tags: event.tags,
        });
        break;
      case 'webvitals':
        this.logWebVitalsEvent({
          eventName: event.eventName,
          parameters: event.parameters,
          tags: event.tags,
          pageContext: event.pageContext,
        });
        break;
      case 'apivitals':
        this.logApiVitalsEvent({
          eventName: event.eventName,
          parameters: event.parameters,
          tags: event.tags,
        });
        break;
      case 'formvitals':
        this.logFormVitalsEvent({
          eventName: event.eventName,
          parameters: event.parameters,
          tags: event.tags,
        });
        break;
      case 'error':
        this.logErrorEvent({
          eventName: event.eventName,
          parameters: event.parameters,
          tags: event.tags,
        });
        break;
      case 'session':
        this.logSessionEvent({
          eventName: event.eventName,
          sessionId: event.sessionId,
          parameters: event.parameters,
          tags: event.tags,
        });
        break;
      default:
        break;
    }
  }

  private currentUrl() {
    return toEventUrl(window.location.href, this.omitUrlQuery);
  }

  logPageLoadEvent() {
    const currentUrl = this.currentUrl();
    // skip accidental duplicated pageload events or url hash change through pushState
    if (currentUrl === this.lastPageLoadUrl) {
      return;
    }
    const sessionId = this.sessionService.getOrCreateSessionId();
    const event = new PageLoadEvent({
      product: this.product,
      url: currentUrl,
      sessionId,
      referralUrl: this.referrer ?? toEventUrl(document.referrer, this.omitUrlQuery),
      parameters: {
        browserLocale: navigator.language,
        // Per logger instance: the document load only for a logger that tracks from app start.
        navigationType: this.lastPageLoadUrl === undefined ? 'initial' : 'client',
      },
    });

    this.events.emit('pageload', event);
    this.logEventToLogger(event);

    this.referrer = currentUrl;
    this.lastPageLoadUrl = currentUrl;
  }

  logClickEvent({ eventName, parameters, tags }: TRawClickEvent) {
    const currentUrl = this.currentUrl();
    const sessionId = this.sessionService.getOrCreateSessionId();
    const event = new ClickEvent({
      product: this.product,
      url: currentUrl,
      sessionId,
      eventName,
      parameters,
      tags,
    });

    this.events.emit('click', event);
    this.logEventToLogger(event);
  }

  logImpressionEvent({ eventName, parameters, tags }: TRawImpressionEvent) {
    const currentUrl = this.currentUrl();
    const sessionId = this.sessionService.getOrCreateSessionId();
    const event = new ImpressionEvent({
      product: this.product,
      url: currentUrl,
      sessionId,
      eventName,
      parameters,
      tags,
    });

    this.events.emit('impression', event);
    this.logEventToLogger(event);
  }

  logHoverEvent({ eventName, parameters, tags }: TRawHoverEvent) {
    const currentUrl = this.currentUrl();
    const sessionId = this.sessionService.getOrCreateSessionId();
    const event = new HoverEvent({
      product: this.product,
      url: currentUrl,
      sessionId,
      eventName,
      parameters,
      tags,
    });

    this.events.emit('hover', event);
    this.logEventToLogger(event);
  }

  logPageSettledEvent({ navigationId, page, outcome }: TRawPageSettledEvent) {
    if (!this.pageSettledTracker.claim(navigationId)) {
      return;
    }
    const navigation = this.pageSettledTracker.getSnapshot();
    this.logWebVitalsEvent({
      eventName: 'pageSettled',
      parameters: {
        page,
        durationMs: String(Math.round(performance.now() - navigation.startedAt)),
        outcome,
        navigationType: navigation.type,
        navigationId: String(navigationId),
      },
    });
  }

  logWebVitalsEvent({ eventName, parameters, tags, pageContext }: TRawWebVitalsEvent) {
    const currentUrl = this.currentUrl();
    const sessionId = this.sessionService.getOrCreateSessionId();
    const event = new WebVitalsEvent({
      product: this.product,
      url: currentUrl,
      sessionId,
      eventName,
      parameters,
      tags,
      pageContext,
    });

    this.events.emit('webvitals', event);
    this.logEventToLogger(event);
  }

  logApiVitalsEvent({ eventName, parameters, tags }: TRawWebVitalsEvent) {
    const currentUrl = this.currentUrl();
    const sessionId = this.sessionService.getOrCreateSessionId();
    const event = new ApiVitalsEvent({
      product: this.product,
      url: currentUrl,
      sessionId,
      eventName,
      parameters,
      tags,
    });

    this.events.emit('apivitals', event);
    this.logEventToLogger(event);
  }

  logFormVitalsEvent({ eventName, parameters, tags }: TRawFormVitalsEvent) {
    const currentUrl = this.currentUrl();
    const sessionId = this.sessionService.getOrCreateSessionId();
    const event = new FormVitalsEvent({
      product: this.product,
      url: currentUrl,
      sessionId,
      eventName,
      parameters,
      tags,
    });

    this.events.emit('formvitals', event);
    this.logEventToLogger(event);
  }

  logErrorEvent({ eventName, parameters, tags }: TRawErrorEvent) {
    const currentUrl = this.currentUrl();
    const sessionId = this.sessionService.getOrCreateSessionId();
    const event = new ErrorEvent({
      product: this.product,
      url: currentUrl,
      sessionId,
      eventName,
      parameters,
      tags,
    });

    this.events.emit('error', event);
    this.logEventToLogger(event);
  }

  /**
   * Dispatches a complete, feature-owned event envelope to any EventStream table with the CreatorDashboard
   * target. The emitting package owns event semantics (name, context, property schema); the host owns
   * ambient identity (`hostProperties`, e.g. `user_id`).
   */
  logHostRoutedEvent({
    eventType,
    context,
    properties,
    hostProperties = {},
  }: TRawHostRoutedEvent): void {
    const currentUrl = this.currentUrl();
    const sessionId = this.sessionService.getOrCreateSessionId();
    this.hostRoutedEventStreamLogger.log({
      eventType,
      context,
      properties: { ...hostProperties, ...this.commonEventParameters, ...properties },
      sessionId,
      currentUrl,
    });
  }

  onSessionRefresh = (sessionId: string) => {
    this.logSessionEvent({
      eventName: 'sessionStart',
      sessionId,
    });
  };

  logSessionEvent({ eventName, sessionId, parameters, tags }: TRawSessionEvent) {
    const currentUrl = this.currentUrl();
    const event = new SessionEvent({
      product: this.product,
      url: currentUrl,
      eventName,
      sessionId,
      parameters,
      tags,
    });

    this.events.emit('session', event);
    this.logEventToLogger(event);
  }

  /**
   * @deprecated use events.on('pageload', callback) instead
   */
  onPageLoadEvent(callback: TPageLoadEventCallback) {
    this.events.on('pageload', callback);
  }
}
