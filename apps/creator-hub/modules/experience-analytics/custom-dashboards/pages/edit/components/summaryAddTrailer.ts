import { CONSERVATIVE_DASHBOARD_LIMITS } from '../../../capabilities/dashboardLimits';

export const SUMMARY_ROW_BASELINE_EMPTY_SKELETONS = 2;
export const SUMMARY_ROW_BASELINE_TRAILER_SLOTS = 3;

type SummaryTrailerCounts = {
  readonly addPlaceholderAllowed: boolean;
  readonly skeletonCount: number;
};

export function getSummaryTrailerCounts(
  configuredCount: number,
  columnCapacity: number,
  maxSummaryCards: number = CONSERVATIVE_DASHBOARD_LIMITS.maxSummaryCardsPerDashboard,
): SummaryTrailerCounts {
  const addPlaceholderAllowed = configuredCount < maxSummaryCards;
  const addSlots = addPlaceholderAllowed ? 1 : 0;
  const remainingVisualSlots = Math.max(0, maxSummaryCards - configuredCount - addSlots);
  const normalizedColumnCapacity = Math.max(0, Math.floor(columnCapacity));
  // Single-column (narrow/mobile) rows stack full-width cards — decorative
  // empty skeletons only pad multi-column desktop rows.
  if (normalizedColumnCapacity > 0 && normalizedColumnCapacity <= 1) {
    return {
      addPlaceholderAllowed,
      skeletonCount: 0,
    };
  }
  const occupiedSlots =
    normalizedColumnCapacity > 0 ? configuredCount % normalizedColumnCapacity : 0;
  const slotsOnCurrentRow =
    normalizedColumnCapacity === 0 || (occupiedSlots === 0 && configuredCount > 0)
      ? 0
      : normalizedColumnCapacity - occupiedSlots;
  const trailerSlots =
    slotsOnCurrentRow > 0 ? slotsOnCurrentRow : SUMMARY_ROW_BASELINE_TRAILER_SLOTS;
  const skeletonCount = Math.min(
    SUMMARY_ROW_BASELINE_EMPTY_SKELETONS,
    remainingVisualSlots,
    Math.max(0, trailerSlots - addSlots),
  );

  return {
    addPlaceholderAllowed,
    skeletonCount,
  };
}
