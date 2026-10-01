import type { ChartTheme } from './chartTheme';
import { getChartTheme } from './chartTheme';
import useChartColorMode from './useChartColorMode';

const useChartTheme = (): ChartTheme => getChartTheme(useChartColorMode());

export default useChartTheme;
