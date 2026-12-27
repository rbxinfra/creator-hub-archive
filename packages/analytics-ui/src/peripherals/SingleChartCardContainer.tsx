import type { FC } from 'react';
import React, { memo, useMemo } from 'react';
import useMediaQuery, { breakpointDown } from '../utils/useMediaQuery';
import type { ChartCardProps } from './ChartCard';
import ChartCard from './ChartCard';
import ChartCardDragAndResizeContainer from './ChartCardDragAndResizeContainer';
import type { ChartCardDragDropOptions, ChartCardResizeOptions } from './ChartCardDragDropContext';
import type { ChartSummaryProps } from './ChartSummary';
import ChartSummary from './ChartSummary';

export type SingleChartCardContainerProps = Omit<ChartCardProps, 'subTitle'> & {
  chartSummarySpecs: Array<ChartSummaryProps & { key: string }>;
  /** A line under the title that says what the chart shows, above the summaries. */
  subtitleLabel?: string;
  chartControl?: React.ReactNode;
  dragAndDropOptions?: ChartCardDragDropOptions;
  resizeOptions?: ChartCardResizeOptions;
};

const SingleChartCardContainer: FC<React.PropsWithChildren<SingleChartCardContainerProps>> = ({
  children,
  titleLabel,
  titleTooltipLabel,
  footerContent,
  headerActionItems,
  headerActions,
  downloadAction,
  overflowMenuContent,
  secondaryAction,
  chartSummarySpecs,
  subtitleLabel,
  chartControl,
  abnormalState,
  dragAndDropOptions,
  resizeOptions,
  chartBanner,
  fillHeight,
  slots,
}) => {
  const isCompactView = useMediaQuery(breakpointDown('Medium'));
  const subTitle = useMemo(() => {
    const subtitle = subtitleLabel ? (
      <div className='text-body-medium content-default padding-top-xsmall'>{subtitleLabel}</div>
    ) : null;
    if (chartSummarySpecs.length === 0 && (isCompactView || !chartControl)) {
      return subtitle;
    }
    // Bottom-aligned so a control's field lines up with the summary value, whether or not
    // the control has a label above it.
    const summaries = (
      <div className='flex wrap justify-between items-end gap-small padding-top-medium padding-bottom-small'>
        <div className='flex min-width-0 max-width-full justify-start wrap gap-x-large gap-y-small'>
          {chartSummarySpecs.map((chartSummarySpec) => (
            <ChartSummary
              {...chartSummarySpec}
              key={chartSummarySpec.key}
              abnormalStatus={abnormalState?.status}
            />
          ))}
        </div>
        {!isCompactView && chartControl && (
          <div className='flex wrap min-width-0 max-width-full gap-small padding-left-large'>
            {chartControl}
          </div>
        )}
      </div>
    );
    return subtitle ? (
      <>
        {subtitle}
        {summaries}
      </>
    ) : (
      summaries
    );
  }, [abnormalState?.status, chartControl, chartSummarySpecs, isCompactView, subtitleLabel]);

  return (
    <ChartCardDragAndResizeContainer
      dragAndDropOptions={dragAndDropOptions}
      resizeOptions={resizeOptions}
      fillHeight={fillHeight}>
      <ChartCard
        titleLabel={titleLabel}
        titleTooltipLabel={titleTooltipLabel}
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
        fillHeight={fillHeight}
        slots={slots}>
        {children}
      </ChartCard>
    </ChartCardDragAndResizeContainer>
  );
};

export default memo(SingleChartCardContainer);
