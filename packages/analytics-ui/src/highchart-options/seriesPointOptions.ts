import { useCallback, useMemo } from 'react';
import type { PointEventsOptionsObject, SeriesBarOptions, SeriesColumnOptions } from 'highcharts';
import Highcharts from 'highcharts';

const DimmedColumnClassName = 'opacity-[0.3]';
const DimmableColumnClassName = 'transition-opacity duration-500';

// Highcharts builds a RegExp from a string passed to `removeClass` without escaping it.
const DimmedColumnClassPattern = new RegExp(
  `(^| )${DimmedColumnClassName.replaceAll(/[.*+?^${}()|[\]\\]/g, '\\$&')}( |$)`,
);

export const useColumnSeriesPointOptions = (): SeriesColumnOptions['point'] => {
  const mouseOver = useCallback<NonNullable<PointEventsOptionsObject['mouseOver']>>((event) => {
    const { target } = event;
    if (target instanceof Highcharts.Point) {
      target.series.chart.series.forEach((columnSeries) => {
        // NOTE(shumingxu, 05/07/2024): If the chart unmount while the mouse is over,
        // columnSeries will be undefined. Typescript doesn't capture this behavior unfortunately.
        columnSeries?.points?.forEach((point) => {
          point.graphic?.addClass(DimmableColumnClassName, true);
          if (point.x === target.x) {
            // do not dim current column
            point.graphic?.removeClass(DimmedColumnClassPattern);
          } else {
            point.graphic?.addClass(DimmedColumnClassName, false);
          }
        });
      });
    }
  }, []);

  const mouseOut = useCallback<NonNullable<PointEventsOptionsObject['mouseOut']>>((event) => {
    const { target } = event;
    if (target instanceof Highcharts.Point) {
      target.series.chart.series.forEach((columnSeries) => {
        // NOTE(shumingxu, 05/07/2024): See mouseOver.
        columnSeries?.points?.forEach((point) => {
          point.graphic?.removeClass(DimmedColumnClassPattern);
        });
      });
    }
  }, []);

  return useMemo(
    () => ({
      events: {
        mouseOver,
        mouseOut,
      },
    }),
    [mouseOut, mouseOver],
  );
};

export const useBarSeriesPointOptions: () => SeriesBarOptions['point'] =
  useColumnSeriesPointOptions;
