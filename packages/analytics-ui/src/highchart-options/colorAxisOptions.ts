import { useCallback, useMemo } from 'react';
import type { ColorAxisOptions, AxisLabelsFormatterContextObject } from 'highcharts';
import { getTreemapColorStops } from '../color';
import useChartTheme from '../theme/useChartTheme';
import { getTextStyleFromTheme } from '../utils/getTextStyleFromTheme';

const useMapChartColorAxisOptions = ({ splits }: { splits: number[] }): ColorAxisOptions => {
  return useMemo(() => {
    const dataClasses = [];
    for (let idx = 0; idx <= splits.length; idx += 1) {
      const from = idx === 0 ? undefined : splits[idx - 1];
      const to = idx === splits.length ? undefined : splits[idx];
      dataClasses.push({ from, to });
    }

    return {
      dataClasses,
    };
  }, [splits]);
};

export const useTreemapColorAxisOptions = (): ColorAxisOptions => {
  const theme = useChartTheme();

  const colorAxisLabelsFormatter = useCallback(function formatter(
    this: AxisLabelsFormatterContextObject,
  ) {
    const { value } = this;
    const numericValue = Number(value);
    if (Number.isNaN(numericValue)) {
      return '';
    }
    return `${Math.round(numericValue * 100)}%`;
  }, []);

  return useMemo(
    () => ({
      min: 0,
      max: 1,
      stops: getTreemapColorStops(theme),
      labels: {
        style: {
          color: theme.color.contentEmphasis,
          ...getTextStyleFromTheme(theme, 'bodyMedium'),
        },
        formatter: colorAxisLabelsFormatter,
      },
      width: 512,
      minPadding: 2,
      tickAmount: 5,
    }),
    [colorAxisLabelsFormatter, theme],
  );
};
export default useMapChartColorAxisOptions;
