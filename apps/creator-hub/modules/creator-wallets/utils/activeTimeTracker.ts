export const ACTIVE_IDLE_TIMEOUT_MS = 60_000;

/**
 * Counts time the creator is engaged: the tab is visible and there was input within the idle
 * timeout. Each gap between activity marks counts up to the timeout, so an idle tab stops
 * accruing a minute after the last input and a hidden tab accrues nothing.
 */
export class ActiveTimeTracker {
  private activeMs = 0;

  private lastActivityAt: number | null;

  private readonly startedAt: number;

  constructor(
    private readonly now: () => number = Date.now,
    private readonly idleTimeoutMs = ACTIVE_IDLE_TIMEOUT_MS,
    isVisible = true,
  ) {
    this.startedAt = now();
    this.lastActivityAt = isVisible ? this.startedAt : null;
  }

  markActivity(): void {
    const now = this.now();
    this.accrue(now);
    this.lastActivityAt = now;
  }

  markHidden(): void {
    this.accrue(this.now());
    this.lastActivityAt = null;
  }

  markVisible(): void {
    this.lastActivityAt = this.now();
  }

  getActiveMs(): number {
    if (this.lastActivityAt === null) {
      return this.activeMs;
    }
    return this.activeMs + Math.min(this.now() - this.lastActivityAt, this.idleTimeoutMs);
  }

  getWallMs(): number {
    return this.now() - this.startedAt;
  }

  private accrue(now: number): void {
    if (this.lastActivityAt !== null) {
      this.activeMs += Math.min(now - this.lastActivityAt, this.idleTimeoutMs);
    }
  }
}
