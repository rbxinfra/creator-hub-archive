import type { FC } from 'react';
import React, { memo, useMemo } from 'react';
import type { ChartCardProps } from './ChartCard';
import ChartCard from './ChartCard';
import ChartCardDragAndResizeContainer from './ChartCardDragAndResizeContainer';
import type { ChartCardDragDropOptions, ChartCardResizeOptions } from './ChartCardDragDropContext';
import type { ChartSummaryProps } from './ChartSummary';
import ChartSummary from './ChartSummary';

export type SingleChartCardContainerProps = Omit<ChartCardProps, 'subTitle'> & {
  chartSummarySpecs: Array<ChartSummaryProps & { key: string }>;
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
  chartControl,
  abnormalState,
  dragAndDropOptions,
  resizeOptions,
  chartBanner,
  slots,
}) => {
  const subTitle = useMemo(() => {
    if (chartSummarySpecs.length === 0 && !chartControl) {
      return null;
    }
    // Bottom-aligned so a control's field lines up with the summary value, whether or not
    // the control has a label above it.
    return (
      <div className='flex justify-between items-end padding-top-medium padding-bottom-small'>
        <div className='flex justify-start wrap gap-x-large gap-y-small'>
          {chartSummarySpecs.map((chartSummarySpec) => (
            <ChartSummary
              {...chartSummarySpec}
              key={chartSummarySpec.key}
              abnormalStatus={abnormalState?.status}
            />
          ))}
        </div>
        {chartControl && (
          <div className='flex max-small:flex-col gap-small padding-left-large'>{chartControl}</div>
        )}
      </div>
    );
  }, [abnormalState?.status, chartControl, chartSummarySpecs]);

  return (
    <ChartCardDragAndResizeContainer
      dragAndDropOptions={dragAndDropOptions}
      resizeOptions={resizeOptions}>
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
        abnormalState={abnormalState}
        chartBanner={chartBanner}
        slots={slots}>
        {children}
      </ChartCard>
    </ChartCardDragAndResizeContainer>
  );
};

export default memo(SingleChartCardContainer);
