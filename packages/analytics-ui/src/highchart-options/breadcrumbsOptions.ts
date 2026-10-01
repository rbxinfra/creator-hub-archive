import { useCallback, useMemo } from 'react';
import type {
  BreadcrumbOptions,
  BreadcrumbsFormatterCallbackFunction,
  PlotTreemapBreadcrumbsOptions,
} from 'highcharts';
import useChartTheme from '../theme/useChartTheme';
import { escapeHtmlString } from '../utils/escape-html';
import {
  getTextStyleFromTheme,
  getTextStyleWithoutWeightFromThemeInHTML,
} from '../utils/getTextStyleFromTheme';

export const useTreemapBreadcrumbOptions = (): PlotTreemapBreadcrumbsOptions => {
  const theme = useChartTheme();
  const breadcrumbFormatter: BreadcrumbsFormatterCallbackFunction = useCallback(
    function formatter(options: BreadcrumbOptions) {
      const { levelOptions } = options;
      const { name } = levelOptions;
      // `levelOptions.name` mirrors the treemap point name, which can
      // originate from untrusted data (e.g. experience names). The breadcrumb
      // is rendered via `useHTML: true`, so HTML-escape before interpolating
      // to prevent stored XSS.
      return `<span style="color: ${theme.color.contentEmphasis}; ${getTextStyleWithoutWeightFromThemeInHTML(theme, 'bodyMedium')}">${escapeHtmlString(name ?? '')}</span>`;
    },
    [theme],
  );
  return useMemo(
    () => ({
      useHTML: true,
      // NOTE(yukihe, 01/22/2026): breadcrumb item is composed of a button element and a text element,
      // need both formatter and buttonTheme to override the highcharts default styles
      formatter: breadcrumbFormatter,
      showFullPath: true,
      buttonTheme: {
        fill: 'transparent',
        stroke: theme.color.contentEmphasis,
        style: {
          color: theme.color.contentEmphasis,
          ...getTextStyleFromTheme(theme, 'bodyMedium'),
          textDecoration: 'none',
        },
        states: {
          hover: {
            fill: 'transparent',
            stroke: theme.color.contentEmphasis,
            style: {
              ...getTextStyleFromTheme(theme, 'bodyMedium'),
              textDecoration: 'underline',
            },
          },
        },
      },
    }),
    [breadcrumbFormatter, theme],
  );
};

export default useTreemapBreadcrumbOptions;
