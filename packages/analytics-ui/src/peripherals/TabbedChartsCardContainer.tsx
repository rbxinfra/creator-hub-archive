import React, { memo, useMemo, useState } from 'react';
import type { TSystemBannerProps } from '@rbx/foundation-ui';
import { clsx, IconButton } from '@rbx/foundation-ui';
import type { ChartIconName } from '../types/ChartIcon';
import useMediaQuery, { breakpointDown } from '../utils/useMediaQuery';
import type { ChartCardProps } from './ChartCard';
import ChartCard from './ChartCard';
import ChartCardDragAndResizeContainer from './ChartCardDragAndResizeContainer';
import type { ChartCardDragDropOptions, ChartCardResizeOptions } from './ChartCardDragDropContext';
import type { ChartPlaceholderProps } from './ChartPlaceholder';
import ChartSummary from './ChartSummary';
import ChartSummaryTabList from './ChartSummaryTabList';
import type { ComparisonChipProps } from './ComparisonChip';
import useTabsScroller from './useTabsScroller';

type TabSpec<TTabKey> = {
  key: TTabKey;
  summaryValue: string;
  description: string;
  /** Shown before the summary value, such as the Robux icon for a Robux amount. */
  startSummaryIcon?: ChartIconName;
  comparisonChipSpec?: ComparisonChipProps;
  abnormalState?: ChartPlaceholderProps;
  tooltip?: string;
  chartBanner?: TSystemBannerProps;
};

type TabbedChartsCardContainerProps<TTabKey> = Omit<
  ChartCardProps,
  'subTitle' | 'abnormalState' | 'chartBanner'
> & {
  chartControl?: React.ReactNode;
  tabSpecs: Array<TabSpec<TTabKey>>;
  activeTabKey: TTabKey;
  onActiveTabChanged: (tabKey: TTabKey) => void;
  dragAndDropOptions?: ChartCardDragDropOptions;
  resizeOptions?: ChartCardResizeOptions;
};

const ScrollBumperClassName = 'absolute top-[0px] height-full flex items-center [z-index:1050]';
const HiddenScrollBumperClassName = 'opacity-[0] pointer-events-none';

const TabbedChartsCardContainer = <TTabKey extends string | number>({
  children,
  titleLabel,
  titleTooltipLabel,
  titleSuffix,
  footerContent,
  headerActionItems,
  headerActions,
  downloadAction,
  overflowMenuContent,
  secondaryAction,
  chartControl,
  tabSpecs,
  activeTabKey,
  onActiveTabChanged,
  dragAndDropOptions,
  resizeOptions,
  slots,
}: React.PropsWithChildren<TabbedChartsCardContainerProps<TTabKey>>) => {
  const isCompactView = useMediaQuery(breakpointDown('Medium'));

  // Scroll bumper (desktop only)
  const { scrollerRef, isStartOfScroll, isEndOfScroll, handleScroll, refreshScrollState } =
    useTabsScroller(!isCompactView);
  const [isHover, setIsHover] = useState(false);

  // Built from the specs alone, so switching tabs reuses the summaries instead of re-rendering them.
  const tabLabels = useMemo(
    () =>
      tabSpecs.map(
        ({
          key,
          comparisonChipSpec,
          description,
          summaryValue,
          startSummaryIcon,
          abnormalState,
          tooltip,
        }) => ({
          key,
          label: (
            <ChartSummary
              summaryValue={summaryValue}
              description={description}
              startSummaryIcon={startSummaryIcon}
              comparisonChipSpec={comparisonChipSpec}
              abnormalStatus={abnormalState?.status}
              tooltip={tooltip}
              centered
            />
          ),
        }),
      ),
    [tabSpecs],
  );

  // Memoize the tab list (the expensive part)
  const tabs = useMemo(
    () => (
      <ChartSummaryTabList
        tabs={tabLabels}
        activeTabKey={activeTabKey}
        onActiveTabChanged={onActiveTabChanged}
        ariaLabel='tabs'
        scrollerRef={scrollerRef}
      />
    ),
    [activeTabKey, onActiveTabChanged, scrollerRef, tabLabels],
  );

  const subTitle = (
    <div className='flex justify-between items-center padding-top-medium padding-bottom-xsmall'>
      <div
        className='relative grow-1 min-width-0'
        onMouseEnter={() => {
          setIsHover(true);
          refreshScrollState();
        }}
        onMouseLeave={() => setIsHover(false)}>
        {tabs}
        {!isCompactView && (
          <>
            <div
              className={clsx(
                ScrollBumperClassName,
                'left-[0px]',
                (!isHover || isStartOfScroll) && HiddenScrollBumperClassName,
              )}>
              <IconButton
                icon='icon-regular-chevron-large-left'
                ariaLabel='scroll left'
                onClick={() => handleScroll('left')}
                variant='OverMedia'
                size='Small'
                isCircular
              />
            </div>
            <div
              className={clsx(
                ScrollBumperClassName,
                'right-[0px]',
                (!isHover || isEndOfScroll) && HiddenScrollBumperClassName,
              )}>
              <IconButton
                icon='icon-regular-chevron-large-right'
                ariaLabel='scroll right'
                onClick={() => handleScroll('right')}
                variant='OverMedia'
                size='Small'
                isCircular
              />
            </div>
          </>
        )}
      </div>
      {!isCompactView && chartControl && <div className='padding-left-large'>{chartControl}</div>}
    </div>
  );

  const abnormalState = useMemo(() => {
    const activeTab = tabSpecs.find((tab) => tab.key === activeTabKey);
    return activeTab?.abnormalState;
  }, [activeTabKey, tabSpecs]);

  const chartBanner = useMemo(() => {
    const activeTab = tabSpecs.find((tab) => tab.key === activeTabKey);
    return activeTab?.chartBanner;
  }, [activeTabKey, tabSpecs]);

  return (
    <ChartCardDragAndResizeContainer
      dragAndDropOptions={dragAndDropOptions}
      resizeOptions={resizeOptions}>
      <ChartCard
        titleLabel={titleLabel}
        titleTooltipLabel={titleTooltipLabel}
        titleSuffix={titleSuffix}
        secondaryAction={secondaryAction}
        headerActionItems={headerActionItems}
        headerActions={headerActions}
        downloadAction={downloadAction}
        overflowMenuContent={overflowMenuContent}
        footerContent={footerContent}
        subTitle={subTitle}
        chartControl={isCompactView ? chartControl : undefined}
        abnormalState={abnormalState}
        chartBanner={chartBanner}
        slots={slots}>
        {children}
      </ChartCard>
    </ChartCardDragAndResizeContainer>
  );
};

// memo() erases generic type parameters; cast through unknown to restore them
// oxlint-disable-next-line typescript/no-unsafe-type-assertion -- restoring generic type params erased by memo()
export default memo(TabbedChartsCardContainer) as unknown as typeof TabbedChartsCardContainer;
