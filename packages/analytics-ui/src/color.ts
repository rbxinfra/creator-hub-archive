import type { ChartTheme } from './theme/chartTheme';
import useChartColorMode from './theme/useChartColorMode';

export enum ChartColor {
  Blue = 'Blue',
  Green = 'Green',
  Purple = 'Purple',
  Yellow = 'Yellow',
  Cyan = 'Cyan',
  Red = 'Red',
  Purple2 = 'Purple2',
  Orange = 'Orange',
  Blue2 = 'Blue2',
  Green2 = 'Green2',
  Purple3 = 'Purple3',
  Yellow2 = 'Yellow2',
  Yellow3 = 'Yellow3',
  Green3 = 'Green3',
  Cyan2 = 'Cyan2',
  Blue3 = 'Blue3',
  Purple4 = 'Purple4',
  White = 'White',
}

const DarkColorHexByChartColor: Record<ChartColor, string> = {
  [ChartColor.Blue]: '#3C64FA',
  [ChartColor.Green]: '#44DA87',
  [ChartColor.Purple]: '#DA40FC',
  [ChartColor.Yellow]: '#F7D469',
  [ChartColor.Cyan]: '#0CC3E4',
  [ChartColor.Red]: '#F45B52',
  [ChartColor.Purple2]: '#B384FB',
  [ChartColor.Orange]: '#FC9855',
  [ChartColor.Blue2]: '#73A0FA',
  [ChartColor.Green2]: '#8FEAB7',
  [ChartColor.Purple3]: '#EA91F8',
  [ChartColor.Yellow2]: '#FADE89',
  [ChartColor.Yellow3]: '#F0E59D',
  [ChartColor.Green3]: '#6AD79B',
  [ChartColor.Cyan2]: '#16A7A5',
  [ChartColor.Blue3]: '#596AAC',
  [ChartColor.Purple4]: '#4F2687',
  [ChartColor.White]: '#F7F7F8',
} as const;

const LightColorHexByChartColor: Record<ChartColor, string> = {
  [ChartColor.Blue]: '#3C64FA',
  [ChartColor.Green]: '#27C473',
  [ChartColor.Purple]: '#DA40FC',
  [ChartColor.Yellow]: '#F3BA2B',
  [ChartColor.Cyan]: '#0AB4D6',
  [ChartColor.Red]: '#F45B52',
  [ChartColor.Purple2]: '#9E58F3',
  [ChartColor.Orange]: '#FC9855',
  [ChartColor.Blue2]: '#284DE2',
  [ChartColor.Green2]: '#0F995B',
  [ChartColor.Purple3]: '#A61BC6',
  [ChartColor.Yellow2]: '#D4A121',
  [ChartColor.Yellow3]: '#F0E59D',
  [ChartColor.Green3]: '#6AD79B',
  [ChartColor.Cyan2]: '#16A7A5',
  [ChartColor.Blue3]: '#596AAC',
  [ChartColor.Purple4]: '#4F2687',
  [ChartColor.White]: '#F7F7F8',
} as const;

export const OrderedChartColors = [
  ChartColor.Blue,
  ChartColor.Green,
  ChartColor.Purple,
  ChartColor.Yellow,
  ChartColor.Cyan,
  ChartColor.Red,
  ChartColor.Purple2,
  ChartColor.Orange,
  ChartColor.Blue2,
  ChartColor.Green2,
  ChartColor.Purple3,
  ChartColor.Yellow2,
] as const;

/**
 * Extended categorical palette for charts that need many distinguishable
 * series in one view (e.g. dense Sankey stages). Colors are assigned uniquely
 * per node, advancing through the palette across stages without reusing earlier
 * stage colors.
 */
export const ExtendedCategoricalChartColors = [
  ...OrderedChartColors,
  ChartColor.Yellow3,
  ChartColor.Green3,
  ChartColor.Cyan2,
  ChartColor.Blue3,
  ChartColor.Purple4,
] as const;

const lightColors = OrderedChartColors.map((color) => LightColorHexByChartColor[color]);
const darkColors = OrderedChartColors.map((color) => DarkColorHexByChartColor[color]);

type TChartThemedColors = {
  axis: string;
  gridLine: string;
  axisValueText: string;
  legendText: string;
  dataLabelText: string;
  benchmarkLineColor: string;
  comparisonLineColor: string;
  tooltipBackground: string;
  tooltipText: string;
  columnTotalSeriesLineColor: string;
  zoneLegendSymbol: string;
  annotationVerticalLine: string;
  annotationVerticalRange: string;
};

export const getChartColorHexString = (color: ChartColor, theme: ChartTheme): string => {
  return theme.mode === 'light'
    ? LightColorHexByChartColor[color]
    : DarkColorHexByChartColor[color];
};

const createChartThemedColors = (theme: ChartTheme): TChartThemedColors => {
  const isDarkTheme = theme.mode === 'dark';
  return {
    axis: theme.color.contentMuted,
    gridLine: theme.color.strokeEmphasis,
    axisValueText: theme.color.contentDefault,
    legendText: theme.color.contentEmphasis,
    dataLabelText: theme.color.contentEmphasis,
    benchmarkLineColor: theme.color.contentEmphasis,
    comparisonLineColor: getChartColorHexString(ChartColor.Blue, theme),
    tooltipText: theme.color.contentInverseEmphasis,
    tooltipBackground: theme.color.contentEmphasis,
    columnTotalSeriesLineColor: theme.color.contentEmphasis,
    zoneLegendSymbol: '#BBBCBE',
    annotationVerticalLine: isDarkTheme ? theme.color.extendedWhite : theme.color.extendedBlack,
    annotationVerticalRange: getChartColorHexString(ChartColor.Red, theme),
  };
};

// Tooltip formatters read these colors for every hovered point, so each theme builds them once.
const chartThemedColorsByTheme = new WeakMap<ChartTheme, TChartThemedColors>();

export const getChartThemedColors = (theme: ChartTheme): TChartThemedColors => {
  let themedColors = chartThemedColorsByTheme.get(theme);
  if (!themedColors) {
    themedColors = createChartThemedColors(theme);
    chartThemedColorsByTheme.set(theme, themedColors);
  }
  return themedColors;
};

export const getTreemapColorStops = (theme: ChartTheme): Array<[number, string]> => {
  return [
    [0, getChartColorHexString(ChartColor.Yellow3, theme)],
    [0.25, getChartColorHexString(ChartColor.Green3, theme)],
    [0.5, getChartColorHexString(ChartColor.Cyan2, theme)],
    [0.75, getChartColorHexString(ChartColor.Blue3, theme)],
    [1, getChartColorHexString(ChartColor.Purple4, theme)],
  ];
};

// We have same colors for light and dark themes for treemap, so we need to keep label the same color as well.
export const getTreemapLabelColor = (theme: ChartTheme, contentColor: 'standard' | 'inverse') => {
  if (theme.mode === 'dark') {
    return contentColor === 'standard'
      ? theme.color.contentEmphasis
      : theme.color.contentInverseEmphasis;
  }
  return contentColor === 'standard'
    ? theme.color.contentInverseEmphasis
    : theme.color.contentEmphasis;
};

/**
 * This switches the chart line colors based on the theme mode.
 *
 * For colors that come from Foundation tokens, see getChartThemedColors.
 */
export const useChartColors = () => {
  return useChartColorMode() === 'light' ? lightColors : darkColors;
};

/**
 * Gives each series without its own color the palette slot it takes on first render, for styles
 * that need the color up front. Call it once per series, in series order.
 *
 * Highcharts takes a series' slot from a counter that keeps running across chart updates, so a
 * series added by a later update gets the next unused slot rather than the one its position
 * implies. Passing the returned `colorIndex` to the series pins it to that slot. Pin every series
 * without its own color in the chart, since pinned series no longer advance the counter.
 */
export const createSeriesColorAssigner = (palette: readonly string[]) => {
  let nextColorIndex = 0;
  return <C>(color: C | undefined): { color: C | string; colorIndex?: number } => {
    if (color) {
      return { color };
    }
    const colorIndex = nextColorIndex++ % palette.length;
    return { color: palette[colorIndex], colorIndex };
  };
};
