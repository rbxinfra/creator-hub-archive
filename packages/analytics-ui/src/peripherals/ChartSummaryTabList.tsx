import type { KeyboardEvent, ReactNode, RefObject } from 'react';
import React, { useCallback, useLayoutEffect, useRef, useState } from 'react';
import { clsx } from '@rbx/foundation-ui';
import prefersReducedMotion from '../utils/prefersReducedMotion';
import useStableCallback from '../utils/useStableCallback';

export type ChartSummaryTab<TTabKey> = {
  key: TTabKey;
  label: ReactNode;
};

type ChartSummaryTabListProps<TTabKey> = {
  tabs: ReadonlyArray<ChartSummaryTab<TTabKey>>;
  activeTabKey: TTabKey;
  onActiveTabChanged: (tabKey: TTabKey) => void;
  ariaLabel: string;
  scrollerRef: RefObject<HTMLDivElement | null>;
};

type IndicatorPosition = {
  left: number;
  width: number;
};

const ScrollerClassName =
  'scroll-x [scrollbar-width:none] [-ms-overflow-style:none] [&::-webkit-scrollbar]:hidden';

const TabClassName =
  'relative flex flex-col items-center justify-center shrink-0 min-width-[90px] max-width-[360px] min-height-1200 padding-x-large padding-top-none padding-bottom-xsmall bg-none stroke-none cursor-pointer select-none [color:inherit] [font:inherit] focus-visible:outline-focus focus-visible:[outline-offset:calc(var(--stroke-thicker)*-1)]';

const IndicatorClassName =
  'absolute bottom-[0px] height-[var(--stroke-thick)] bg-system-contrast transition-all duration-200 ease-standard-out';

/** The scroll position that brings the tab fully into view, or null when it already is. */
const getScrollLeftToReveal = (scroller: HTMLElement, tab: HTMLElement): number | null => {
  const tabStart = tab.offsetLeft;
  const tabEnd = tabStart + tab.offsetWidth;
  if (tabStart < scroller.scrollLeft) {
    return tabStart;
  }
  if (tabEnd > scroller.scrollLeft + scroller.clientWidth) {
    return tabEnd - scroller.clientWidth;
  }
  return null;
};

const getFocusTargetIndex = (key: string, index: number, tabCount: number): number | null => {
  switch (key) {
    case 'ArrowRight':
      return (index + 1) % tabCount;
    case 'ArrowLeft':
      return (index - 1 + tabCount) % tabCount;
    case 'Home':
      return 0;
    case 'End':
      return tabCount - 1;
    default:
      return null;
  }
};

/**
 * Horizontally scrolling tabs whose labels are rich chart summaries, which do not fit the
 * single-line triggers of Foundation `Tabs`. Arrow keys move focus between tabs and Enter or
 * Space selects the focused one, like other tab lists without selection following focus.
 */
const ChartSummaryTabList = <TTabKey extends string | number>({
  tabs,
  activeTabKey,
  onActiveTabChanged,
  ariaLabel,
  scrollerRef,
}: ChartSummaryTabListProps<TTabKey>) => {
  const tabRowRef = useRef<HTMLDivElement>(null);
  const tabRefs = useRef<Array<HTMLButtonElement | null>>([]);
  const [indicatorPosition, setIndicatorPosition] = useState<IndicatorPosition>();
  const activeTabIndex = tabs.findIndex(({ key }) => key === activeTabKey);

  const updateIndicatorPosition = useCallback(() => {
    const activeTab = tabRefs.current[activeTabIndex];
    setIndicatorPosition((current) => {
      if (!activeTab) {
        return undefined;
      }
      const { offsetLeft: left, offsetWidth: width } = activeTab;
      return current?.left === left && current.width === width ? current : { left, width };
    });
  }, [activeTabIndex]);

  useLayoutEffect(() => {
    updateIndicatorPosition();
  }, [tabs, updateIndicatorPosition]);

  // Observes once, rather than again on every tab switch, and follows the active tab.
  const handleTabRowResize = useStableCallback(updateIndicatorPosition);
  useLayoutEffect(() => {
    const tabRow = tabRowRef.current;
    // ResizeObserver may be unavailable in test environments (JSDOM).
    if (!tabRow || typeof ResizeObserver === 'undefined') {
      return undefined;
    }
    const resizeObserver = new ResizeObserver(() => handleTabRowResize());
    resizeObserver.observe(tabRow);
    return () => {
      resizeObserver.disconnect();
    };
  }, [handleTabRowResize]);

  const hasRevealedActiveTabRef = useRef(false);
  useLayoutEffect(() => {
    const scroller = scrollerRef.current;
    const activeTab = tabRefs.current[activeTabIndex];
    if (!scroller || !activeTab) {
      return;
    }
    const isFirstReveal = !hasRevealedActiveTabRef.current;
    hasRevealedActiveTabRef.current = true;
    const scrollLeft = getScrollLeftToReveal(scroller, activeTab);
    if (scrollLeft === null) {
      return;
    }
    // Scrolls only the tab list: `scrollIntoView` would also scroll the page to the card.
    scroller.scrollTo({
      left: scrollLeft,
      behavior: isFirstReveal || prefersReducedMotion() ? 'instant' : 'smooth',
    });
  }, [activeTabIndex, scrollerRef]);

  const handleKeyDown = useCallback(
    (event: KeyboardEvent<HTMLButtonElement>, index: number) => {
      const targetIndex = getFocusTargetIndex(event.key, index, tabs.length);
      if (targetIndex === null) {
        return;
      }
      event.preventDefault();
      tabRefs.current[targetIndex]?.focus();
    },
    [tabs.length],
  );

  return (
    <div ref={scrollerRef} className={ScrollerClassName}>
      <div ref={tabRowRef} role='tablist' aria-label={ariaLabel} className='relative flex'>
        {tabs.map(({ key, label }, index) => {
          const isActive = index === activeTabIndex;
          // Keyboard users reach the list through its active tab, or the first tab without one.
          const isTabStop = activeTabIndex === -1 ? index === 0 : isActive;
          return (
            <button
              key={key}
              ref={(element) => {
                tabRefs.current[index] = element;
              }}
              type='button'
              role='tab'
              aria-selected={isActive}
              tabIndex={isTabStop ? 0 : -1}
              className={clsx(TabClassName, isActive ? 'content-emphasis' : 'content-default')}
              onClick={() => onActiveTabChanged(key)}
              onKeyDown={(event) => handleKeyDown(event, index)}>
              {label}
            </button>
          );
        })}
        {indicatorPosition ? (
          <span aria-hidden='true' className={IndicatorClassName} style={indicatorPosition} />
        ) : null}
      </div>
    </div>
  );
};

export default ChartSummaryTabList;
