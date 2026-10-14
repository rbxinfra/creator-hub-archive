import type { FC } from 'react';
import React from 'react';
import type { FormattedText } from '@modules/analytics-translations/types';
import { ChartTooltip } from './ChartHeader';

const GenericChartHeaderButton: FC<{ tooltip: FormattedText; children: React.ReactElement }> = ({
  tooltip,
  children,
}) => {
  return (
    <ChartTooltip title={tooltip} position='bottom-center' delayDurationMs={0}>
      {children}
    </ChartTooltip>
  );
};
export default GenericChartHeaderButton;
