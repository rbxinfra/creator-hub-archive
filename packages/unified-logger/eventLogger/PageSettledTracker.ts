export type TPageSettledOutcome = 'ready' | 'empty' | 'degraded' | 'error';

type TNavigation = {
  id: number;
  url: string;
  startedAt: number;
  type: 'initial' | 'client';
  isNavigating: boolean;
};

export default class PageSettledTracker {
  private navigation: TNavigation | undefined;
  private committedNavigation: TNavigation | undefined;
  private nextId = 0;
  private settledId: number | undefined;
  private listeners = new Set<() => void>();

  constructor(
    private now: () => number = () => performance.now(),
    private getInitialUrl: () => string = () =>
      `${window.location.pathname}${window.location.search}`,
  ) {}

  subscribe = (listener: () => void) => {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  };

  getSnapshot = (): TNavigation => {
    if (!this.navigation) {
      this.navigation = {
        id: this.nextId++,
        url: this.getInitialUrl(),
        // performance.now() is relative to the document's navigation time origin.
        startedAt: 0,
        type: 'initial',
        isNavigating: false,
      };
      this.committedNavigation = this.navigation;
    }
    return this.navigation;
  };

  start = (url: string) => {
    this.getSnapshot();
    this.navigation = {
      id: this.nextId++,
      url,
      startedAt: this.now(),
      type: 'client',
      isNavigating: true,
    };
    this.notify();
  };

  complete = (url: string) => {
    if (this.navigation?.url !== url) {
      return;
    }
    this.navigation = { ...this.navigation, isNavigating: false };
    this.committedNavigation = this.navigation;
    this.notify();
  };

  cancel = (_error: unknown, url: string) => {
    if (this.navigation?.url !== url) {
      return;
    }
    this.navigation = this.committedNavigation;
    this.notify();
  };

  // Shared across component remounts, React Strict Mode, refetches, and saves.
  claim = (id: number) => {
    if (this.navigation?.id !== id || this.navigation.isNavigating || this.settledId === id) {
      return false;
    }
    this.settledId = id;
    return true;
  };

  private notify() {
    this.listeners.forEach((listener) => listener());
  }
}
