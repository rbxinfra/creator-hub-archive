import { useCallback, useMemo } from 'react';
import type { DataLabelsFormatterCallbackFunction, Point } from 'highcharts';
import { getTreemapLabelColor } from '../color';
import useChartTheme from '../theme/useChartTheme';
import type { ChartIconName } from '../types/ChartIcon';
import { escapeHtmlString } from '../utils/escape-html';
import { getTextStyleFromThemeInHTML } from '../utils/getTextStyleFromTheme';
import UnicodeTokensForChartFormatters from './unicodeTokensForChartFormatters';

const highchartsSkipDataLabelToken = '';

// Foundation icons are CSS-masked spans, so a label can draw one as plain markup.
const getLeadingIconHtml = (leadingIcon: ChartIconName): string =>
  `<span aria-hidden="true" class="icon ${escapeHtmlString(leadingIcon)} size-500 content-emphasis [vertical-align:bottom]"></span>`;

type PointMetadata = {
  category: string;
  percentage?: number;
};

export type DataLabelsFormatter = ({
  y,
  category,
  seriesName,
  percentage,
}: {
  y: number;
  category: string;
  seriesName: string;
  percentage?: number;
}) => string | number;

const useCommonDataLabelFormatter = ({
  formatDataLabel,
  leadingIcon,
  getPointMetadata,
}: {
  formatDataLabel?: DataLabelsFormatter;
  leadingIcon?: ChartIconName;
  getPointMetadata: (point: Point) => PointMetadata | null;
}): DataLabelsFormatterCallbackFunction => {
  const leadingIconHtml = useMemo(
    () => (leadingIcon ? getLeadingIconHtml(leadingIcon) : undefined),
    [leadingIcon],
  );

  return useCallback(
    function formatter(this: Point) {
      const { y, series } = this;
      if (y === null || y === undefined) {
        return highchartsSkipDataLabelToken;
      }

      const pointMetadata = getPointMetadata(this);
      if (pointMetadata === null) {
        return highchartsSkipDataLabelToken;
      }

      const rawFormattedValue = formatDataLabel
        ? formatDataLabel({ y, ...pointMetadata, seriesName: series.name })
        : `${y}`;
      // `formatDataLabel` receives `category` (from `point.name`) and
      // `seriesName`, both of which can originate from untrusted data. The
      // result is rendered via Highcharts' `useHTML: true` in plotOptions, so
      // HTML-escape before interpolation to prevent stored XSS. The leading icon
      // markup escapes its own icon name.
      const safeFormattedValue = escapeHtmlString(String(rawFormattedValue));

      return leadingIconHtml
        ? `${leadingIconHtml}${UnicodeTokensForChartFormatters.WhiteSpace}${safeFormattedValue}`
        : safeFormattedValue;
    },
    [formatDataLabel, leadingIconHtml, getPointMetadata],
  );
};

export const useBarChartDataLabelsFormatter = ({
  formatDataLabel,
  leadingIcon,
}: {
  formatDataLabel?: DataLabelsFormatter;
  leadingIcon?: ChartIconName;
}): DataLabelsFormatterCallbackFunction => {
  const getPointMetadata = useCallback((point: Point): PointMetadata | null => {
    const category = point.name;
    if (!category) {
      return null;
    }
    return { category };
  }, []);

  return useCommonDataLabelFormatter({
    formatDataLabel,
    leadingIcon,
    getPointMetadata,
  });
};

export const usePieChartDataLabelsFormatter = ({
  formatDataLabel,
  leadingIcon,
}: {
  formatDataLabel?: DataLabelsFormatter;
  leadingIcon?: ChartIconName;
}): DataLabelsFormatterCallbackFunction => {
  const getPointMetadata = useCallback((point: Point): PointMetadata | null => {
    const category = point.name;
    if (!category) {
      return null;
    }
    return {
      category,
      percentage: point.percentage,
    };
  }, []);

  return useCommonDataLabelFormatter({
    formatDataLabel,
    leadingIcon,
    getPointMetadata,
  });
};

// Treemap points have additional properties not in base Point type
type TreemapPointContext = Point & { node?: { children?: unknown[] }; colorValue?: number };

const DARK_TEXT_COLOR_VALUE_THRESHOLD = 0.05;

export const useTreemapDataLabelsFormatter = ({
  formatDataLabel,
}: {
  formatDataLabel?: DataLabelsFormatter;
}): DataLabelsFormatterCallbackFunction => {
  const theme = useChartTheme();
  return useCallback(
    function formatter(this: TreemapPointContext) {
      const { name, value, series, node, colorValue } = this;
      if (!name) {
        return highchartsSkipDataLabelToken;
      }
      const isLeaf = !node?.children || node.children.length === 0;

      const textColor =
        colorValue !== undefined && colorValue < DARK_TEXT_COLOR_VALUE_THRESHOLD
          ? getTreemapLabelColor(theme, 'inverse')
          : getTreemapLabelColor(theme, 'standard');
      const colorStyle = `color: ${textColor};`;

      // `name`, `value`, and `series.name` can all originate from untrusted
      // data (e.g. experience names surfaced as treemap categories), and the
      // output of this formatter is injected into the DOM via Highcharts'
      // `useHTML: true`. Escape every dynamic value interpolated into the
      // returned HTML to prevent stored XSS.
      const safeName = escapeHtmlString(name);

      // Leaf node - show name + value (treemap points use `value` instead of `y`)
      if (isLeaf && value !== undefined && value !== null) {
        const rawFormattedValue = formatDataLabel
          ? formatDataLabel({
              y: value,
              category: name,
              seriesName: series.name,
            })
          : `${value}`;
        const safeFormattedValue = escapeHtmlString(String(rawFormattedValue));

        const commonStyles = `${colorStyle} text-overflow: ellipsis; width: 100%; display: inline-block; overflow: hidden;`;

        const nameHtml =
          name !== 'Other'
            ? `<span style="${commonStyles} ${getTextStyleFromThemeInHTML(theme, 'labelMedium')}">${safeName}</span><br>`
            : '';
        return `${nameHtml}<span style="${commonStyles} ${getTextStyleFromThemeInHTML(theme, 'bodyMedium')} ">${safeFormattedValue}</span>`;
      }

      // Parent node - show name only as header
      return `<div style="padding-top: 4px; ${getTextStyleFromThemeInHTML(theme, 'labelMedium')}">${safeName}</div>`;
    },
    [formatDataLabel, theme],
  );
};
