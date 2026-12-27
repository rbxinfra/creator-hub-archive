import type { FC } from 'react';
import React from 'react';
import { type ChartColor, getChartColorHexString } from '../color';
import useChartTheme from '../theme/useChartTheme';

export type ChartLegendSwatchProps = {
  color: ChartColor;
};

/** A legend item's color square, for a legend drawn outside the chart. */
const ChartLegendSwatch: FC<ChartLegendSwatchProps> = ({ color }) => {
  const theme = useChartTheme();
  return (
    <span
      aria-hidden
      className='inline-block shrink-0 size-300'
      style={{ backgroundColor: getChartColorHexString(color, theme) }}
    />
  );
};

export default ChartLegendSwatch;
