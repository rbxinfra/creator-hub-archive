import type { FC } from 'react';
import React, { useMemo } from 'react';
import { clsx, Icon } from '@rbx/foundation-ui';
import type { ChartIconName } from '../types/ChartIcon';
import type ChartAbnormalStatus from './ChartAbnormalStatus';
import type { ComparisonChipProps } from './ComparisonChip';
import ComparisonChip from './ComparisonChip';
import InfoTooltipIcon from './InfoTooltipIcon';

export type ChartSummaryProps = {
  summaryValue: string;
  description: string;
  tooltip?: string;
  startSummaryIcon?: ChartIconName;
  comparisonChipSpec?: ComparisonChipProps;
  abnormalStatus?: ChartAbnormalStatus;
  centered?: boolean;
};

// The looser line-height keeps summaries as tall as the card and tab layouts are spaced for.
const SummaryValueClassName = 'text-heading-medium [line-height:135%] content-emphasis';

const ChartSummary: FC<ChartSummaryProps> = ({
  summaryValue,
  description,
  tooltip,
  startSummaryIcon,
  comparisonChipSpec,
  abnormalStatus,
  centered,
}) => {
  const comparisonChip = useMemo(() => {
    return comparisonChipSpec ? <ComparisonChip {...comparisonChipSpec} /> : null;
  }, [comparisonChipSpec]);

  const stats = useMemo(() => {
    if (abnormalStatus) {
      return <span className={SummaryValueClassName}>--</span>;
    }
    return (
      <>
        {startSummaryIcon ? (
          <Icon name={startSummaryIcon} size='Medium' className='content-emphasis' />
        ) : null}
        <span
          className={clsx(
            SummaryValueClassName,
            comparisonChip && 'padding-right-small',
            startSummaryIcon && 'padding-left-xsmall',
          )}>
          {summaryValue}
        </span>
        {comparisonChip}
      </>
    );
  }, [startSummaryIcon, abnormalStatus, comparisonChip, summaryValue]);

  // Phrasing elements only, since the summary is also rendered inside tab buttons.
  return (
    <span className='block min-width-0 max-width-full'>
      <span
        className={clsx(
          'flex items-center gap-xsmall text-body-medium content-default',
          centered && 'justify-center',
        )}>
        <span className='min-width-0'>{description}</span>
        {tooltip && <InfoTooltipIcon tooltip={tooltip} size='Medium' />}
      </span>
      <span className={clsx('flex wrap items-center gap-y-xsmall', centered && 'justify-center')}>
        {stats}
      </span>
    </span>
  );
};

export default ChartSummary;
