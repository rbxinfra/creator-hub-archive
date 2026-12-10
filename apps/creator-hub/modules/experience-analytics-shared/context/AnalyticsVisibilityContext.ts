import { createContext, useContext } from 'react';

/**
 * Whether analytics content could be seen right now: its box intersects the real viewport (no
 * preload margin) and the document is visible. `unknown` until the first observation, and for good
 * when the browser can't observe intersections.
 */
export type AnalyticsVisibilityState = 'unknown' | 'visible' | 'hidden';

export type AnalyticsVisibility = {
  getState: () => AnalyticsVisibilityState;
  /** Calls the listener after every state change. Returns an unsubscribe function. */
  subscribe: (listener: (state: AnalyticsVisibilityState) => void) => () => void;
};

type Listener = (state: AnalyticsVisibilityState) => void;

const notify = (listeners: ReadonlySet<Listener>, state: AnalyticsVisibilityState) => {
  [...listeners].forEach((listener) => listener(state));
};

export type AnalyticsVisibilityStore = AnalyticsVisibility & {
  setIntersecting: (isIntersecting: boolean) => void;
  setDocumentVisible: (isDocumentVisible: boolean) => void;
};

/** A visibility source fed by an IntersectionObserver and the document's visibility. */
export const createAnalyticsVisibilityStore = (
  isDocumentVisible: boolean,
): AnalyticsVisibilityStore => {
  const listeners = new Set<Listener>();
  let isIntersecting: boolean | undefined;
  let documentVisible = isDocumentVisible;
  let state: AnalyticsVisibilityState = 'unknown';

  const update = () => {
    const nextState: AnalyticsVisibilityState =
      isIntersecting === undefined
        ? 'unknown'
        : isIntersecting && documentVisible
          ? 'visible'
          : 'hidden';
    if (nextState === state) {
      return;
    }
    state = nextState;
    notify(listeners, state);
  };

  return {
    getState: () => state,
    subscribe: (listener) => {
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    },
    setIntersecting: (nextIsIntersecting) => {
      isIntersecting = nextIsIntersecting;
      update();
    },
    setDocumentVisible: (nextIsDocumentVisible) => {
      documentVisible = nextIsDocumentVisible;
      update();
    },
  };
};

/**
 * Visibility for content that is only shown while active, such as a chart tab hidden with
 * `display: none`: visible only while it's active and its parent is visible. `isActive` is fixed;
 * create a new source when it changes.
 */
export const createGatedAnalyticsVisibility = (
  parent: AnalyticsVisibility,
  isActive: boolean,
): AnalyticsVisibility => {
  const toGatedState = (parentState: AnalyticsVisibilityState): AnalyticsVisibilityState => {
    if (parentState === 'unknown') {
      return 'unknown';
    }
    return isActive && parentState === 'visible' ? 'visible' : 'hidden';
  };
  const listeners = new Set<Listener>();
  let state = toGatedState(parent.getState());
  let unsubscribeParent: (() => void) | undefined;

  const update = (parentState: AnalyticsVisibilityState) => {
    const nextState = toGatedState(parentState);
    if (nextState === state) {
      return;
    }
    state = nextState;
    notify(listeners, state);
  };

  return {
    getState: () => {
      state = toGatedState(parent.getState());
      return state;
    },
    subscribe: (listener) => {
      listeners.add(listener);
      unsubscribeParent ??= parent.subscribe(update);
      return () => {
        listeners.delete(listener);
        if (listeners.size === 0) {
          unsubscribeParent?.();
          unsubscribeParent = undefined;
        }
      };
    },
  };
};

/** `null` outside any deferred-request boundary: visibility isn't measured there. */
export const AnalyticsVisibilityContext = createContext<AnalyticsVisibility | null>(null);

export const useAnalyticsVisibility = (): AnalyticsVisibility | null =>
  useContext(AnalyticsVisibilityContext);
