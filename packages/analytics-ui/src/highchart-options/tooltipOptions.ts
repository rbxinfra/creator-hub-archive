import { useCallback, useMemo } from 'react';
import type { TooltipOptions, Point } from 'highcharts';
import { chartTooltipZIndex } from '../annotations/z-index';
import { getChartThemedColors } from '../color';
import type {
  MapSeriesPointFormatter,
  PieSliceFormatter,
  PieSliceMetaTextFormatter,
  SharedTooltipRowFormatter,
  TooltipMetaTextFormatter,
} from '../formatters/tooltipFormatters';
import {
  pieSliceMetaTextHTML,
  useBarChartTooltipFormatter,
  useColumnChartTooltipFormatter,
  useLineChartTooltipFormatter,
  useMapChartTooltipFormatter,
  usePieChartTooltipPointFormatter,
  useSharedLineChartTooltipFormatter,
  useTooltipContainerStyle,
  highchartsSkipTooltipToken,
} from '../formatters/tooltipFormatters';
import type { ChartTheme } from '../theme/chartTheme';
import useChartTheme from '../theme/useChartTheme';
import type { SankeyTooltipFormatter } from '../types/SankeyChart';
import { escapeHtmlString } from '../utils/escape-html';
import useStableCallback from '../utils/useStableCallback';

const getBaseOptions = ({ theme }: { theme: ChartTheme }): TooltipOptions => {
  const { tooltipText } = getChartThemedColors(theme);
  return {
    snap: 0,

    /**
     * We need to set the background color to transparent to create an illusion that point tooltips,
     * when rendered separatly, to have some gap between them. This is done by making the background
     * transparent and with some padding. Then we assign the real 'tooltip background' when formatting
     * each point tooltip. (see ../formatters/tooltipFormatters.ts)
     */
    split: true,
    shared: false,
    backgroundColor: 'transparent',
    padding: 2,

    borderWidth: 0,
    distance: 26,
    style: {
      color: tooltipText,
      zIndex: chartTooltipZIndex,
    },
    useHTML: true,
    shape: 'rect',
    headerShape: 'rect',
    hideDelay: 0,
    outside: true,
  };
};

/**
 * A tooltip with meta text lists every series at the hovered x in one label,
 * which stays put while the pointer moves onto it, so its link can be clicked.
 * Highcharts only covers the gap to a tooltip that is not split.
 */
const metaTextOptions: TooltipOptions = {
  split: false,
  shared: true,
  stickOnContact: true,
};

/** One label listing every line at the hovered x. */
const sharedRowsOptions: TooltipOptions = {
  split: false,
  shared: true,
};

const formatNoSharedRow = () => null;

export const useLineChartTooltipOptions = <X extends string | number>({
  formatX,
  formatMetaText,
  formatSharedRow,
}: {
  formatX: (x: string | number) => string;
  formatMetaText?: TooltipMetaTextFormatter<X>;
  /** When given, the tooltip lists every line at the hovered x in one label, one row each. */
  formatSharedRow?: SharedTooltipRowFormatter;
}): TooltipOptions => {
  const theme = useChartTheme();
  const hasMetaText = formatMetaText !== undefined;
  const hasSharedRows = formatSharedRow !== undefined;

  const tooltipFormatter = useLineChartTooltipFormatter({
    formatX,
    formatMetaText,
  });
  const sharedTooltipFormatter = useSharedLineChartTooltipFormatter({
    formatX,
    formatRow: formatSharedRow ?? formatNoSharedRow,
  });

  return useMemo(() => {
    if (hasSharedRows) {
      return {
        ...getBaseOptions({ theme }),
        ...sharedRowsOptions,
        formatter: sharedTooltipFormatter,
      };
    }
    return {
      ...getBaseOptions({ theme }),
      ...(hasMetaText ? metaTextOptions : {}),
      formatter: tooltipFormatter,
    };
  }, [hasMetaText, hasSharedRows, sharedTooltipFormatter, theme, tooltipFormatter]);
};

export const useAreaChartTooltipOptions = useLineChartTooltipOptions;

export const useColumnChartTooltipOptions = <X extends string | number>({
  formatX,
  formatMetaText,
}: {
  formatX: (x: string | number) => string;
  formatMetaText?: TooltipMetaTextFormatter<X>;
}) => {
  const theme = useChartTheme();
  const hasMetaText = formatMetaText !== undefined;

  const tooltipFormatter = useColumnChartTooltipFormatter({
    formatX,
    formatMetaText,
  });

  return useMemo(
    () => ({
      ...getBaseOptions({ theme }),
      ...(hasMetaText ? metaTextOptions : {}),
      formatter: tooltipFormatter,
    }),
    [hasMetaText, theme, tooltipFormatter],
  );
};

export const useBarChartTooltipOptions = <Category extends string>({
  formatMetaText,
}: {
  formatMetaText?: TooltipMetaTextFormatter<Category>;
}): TooltipOptions => {
  const theme = useChartTheme();
  const hasMetaText = formatMetaText !== undefined;

  // bar chart doesn't show x for tooltip
  const formatX = useCallback(() => '', []);

  const formatter = useBarChartTooltipFormatter({
    formatX,
    formatMetaText,
  });

  return useMemo(
    () => ({
      ...getBaseOptions({ theme }),
      ...(hasMetaText ? metaTextOptions : {}),
      formatter,
    }),
    [formatter, hasMetaText, theme],
  );
};

export const useMapChartTooltipOptions = (formatPoint: MapSeriesPointFormatter): TooltipOptions => {
  const theme = useChartTheme();

  const formatter = useMapChartTooltipFormatter({ formatPoint });

  return useMemo(
    () => ({
      ...getBaseOptions({ theme }),
      formatter,
    }),
    [formatter, theme],
  );
};

const formatNoSliceMetaText = () => undefined;

export const usePieChartTooltipOptions = <SliceName extends string, Y extends number>({
  formatSeriesKeyForSlice,
  formatSeriesValueForSlice,
  formatMetaText: givenFormatMetaText,
}: {
  formatSeriesKeyForSlice: PieSliceFormatter<SliceName, Y>;
  formatSeriesValueForSlice: PieSliceFormatter<SliceName, Y>;
  formatMetaText?: PieSliceMetaTextFormatter<SliceName, Y>;
}): TooltipOptions => {
  const theme = useChartTheme();
  const tooltipBackgroundStyle = useTooltipContainerStyle();
  const hasMetaText = givenFormatMetaText !== undefined;
  const formatMetaText = useStableCallback(givenFormatMetaText ?? formatNoSliceMetaText);

  const pointFormatter = usePieChartTooltipPointFormatter({
    formatSeriesKeyForSlice,
    formatSeriesValueForSlice,
  });

  const formatter = useCallback(
    function tooltipFormatter(this: Point) {
      if (!this.name || this.y == null || this.percentage == null) {
        return highchartsSkipTooltipToken;
      }

      const formattedContent = pointFormatter.call(this);

      if (formattedContent === highchartsSkipTooltipToken) {
        return formattedContent;
      }

      if (!hasMetaText) {
        return `<div style="${tooltipBackgroundStyle}">${formattedContent}</div>`;
      }

      // The outside tooltip container turns pointer events off, and children inherit it.
      return `<div style="${tooltipBackgroundStyle}pointer-events:auto;">${formattedContent}${pieSliceMetaTextHTML(formatMetaText, this)}</div>`;
    },
    [formatMetaText, hasMetaText, pointFormatter, tooltipBackgroundStyle],
  );

  return useMemo(
    () => ({
      ...getBaseOptions({ theme }),
      split: false,
      stickOnContact: hasMetaText,
      formatter,
    }),
    [formatter, hasMetaText, theme],
  );
};

export type TreemapTooltipFormatter = (context: {
  name: string;
  value: number;
  percentage?: number;
  custom?: Record<string, unknown>;
}) => string;

export const useTreemapTooltipOptions = (
  givenFormatTooltip: TreemapTooltipFormatter,
): TooltipOptions => {
  const theme = useChartTheme();
  const tooltipBackgroundStyle = useTooltipContainerStyle();
  const formatTooltip = useStableCallback(givenFormatTooltip);

  const formatter = useCallback(
    function tooltipFormatter(this: Point & { series: { tree?: { val?: number } } }) {
      const { value: pointValue, series, name, options } = this;
      const rootTotal = series.tree?.val;
      const value = pointValue ?? 0;
      // Calculate percentage based on root total if available
      const percentage = rootTotal && rootTotal > 0 ? value / rootTotal : undefined;
      // `formatTooltip` is expected to return HTML, so its output cannot be
      // escaped here. Escape `name` on the way in instead: it mirrors the
      // treemap point name, which can originate from untrusted data (e.g.
      // Instance names from a creator's place), and consumers interpolate it
      // straight into their returned markup.
      const formattedContent = formatTooltip({
        name: escapeHtmlString(name ?? ''),
        value,
        percentage,
        custom: options?.custom as Record<string, unknown> | undefined,
      });

      return `<div style="${tooltipBackgroundStyle}">${formattedContent}</div>`;
    },
    [formatTooltip, tooltipBackgroundStyle],
  );

  return useMemo(
    () => ({
      ...getBaseOptions({ theme }),
      split: false,
      formatter,
    }),
    [theme, formatter],
  );
};

/**
 * Sankey points carry link weights and end-node references that Highcharts'
 * `Point` type omits; node points additionally expose their throughput `sum`.
 */
type SankeyTooltipPointContext = Point & {
  id?: string;
  fromNode?: { name?: string; sum?: number };
  toNode?: { name?: string };
  weight?: number;
  sum?: number;
  isNode?: boolean;
};

const getSankeyLinkSourceShare = (point: SankeyTooltipPointContext): number | undefined => {
  const sourceSum = point.fromNode?.sum;
  if (sourceSum === undefined || sourceSum <= 0) {
    return undefined;
  }
  return (point.weight ?? 0) / sourceSum;
};

export const useSankeyTooltipOptions = (
  givenFormatTooltip: SankeyTooltipFormatter,
): TooltipOptions => {
  const theme = useChartTheme();
  const tooltipBackgroundStyle = useTooltipContainerStyle();
  const formatTooltip = useStableCallback(givenFormatTooltip);

  const formatter = useCallback(
    function sankeyTooltipFormatter(this: SankeyTooltipPointContext) {
      // `formatTooltip` returns HTML, so its output cannot be escaped here.
      // Names are escaped on the way in instead: they carry untrusted data such
      // as creator-authored stage names that consumers interpolate directly.
      const formattedContent = this.isNode
        ? formatTooltip({
            kind: 'node',
            id: this.id,
            name: escapeHtmlString(this.name ?? ''),
            value: this.sum ?? this.weight ?? 0,
          })
        : formatTooltip({
            kind: 'link',
            fromName: escapeHtmlString(this.fromNode?.name ?? ''),
            toName: escapeHtmlString(this.toNode?.name ?? ''),
            value: this.weight ?? 0,
            sourceShare: getSankeyLinkSourceShare(this),
          });

      return `<div style="${tooltipBackgroundStyle}">${formattedContent}</div>`;
    },
    [formatTooltip, tooltipBackgroundStyle],
  );

  return useMemo(
    () => ({
      ...getBaseOptions({ theme }),
      split: false,
      formatter,
    }),
    [theme, formatter],
  );
};
