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
  const isCompactView = useMediaQuery(breakpointDown('Medium'));
  const subTitle = useMemo(() => {
    if (chartSummarySpecs.length === 0 && (isCompactView || !chartControl)) {
      return null;
    }
    // Bottom-aligned so a control's field lines up with the summary value, whether or not
    // the control has a label above it.
    return (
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
  }, [abnormalState?.status, chartControl, chartSummarySpecs, isCompactView]);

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
        chartControl={isCompactView ? chartControl : undefined}
        abnormalState={abnormalState}
        chartBanner={chartBanner}
        slots={slots}>
        {children}
      </ChartCard>
    </ChartCardDragAndResizeContainer>
  );
};

export default memo(SingleChartCardContainer);
