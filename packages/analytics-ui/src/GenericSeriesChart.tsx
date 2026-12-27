import type { FC } from 'react';
import React, {
  useCallback,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useSyncExternalStore,
} from 'react';
import type { ChartOptions, LangOptions, SeriesOptionsType } from 'highcharts';
import Highcharts from 'highcharts';
import type { HighchartsReactRefObject } from 'highcharts-react-official';
import HighchartsReact from 'highcharts-react-official';
import clone from 'just-clone';
import { useChartColors } from './color';
import type {
  ChartConstructorTypes,
  ChartDependencyStatus,
  ChartUpdatePolicy,
} from './types/BaseChart';

// Highcharts v12: modules self-register on import (client-side only)
const isTestEnvironment = typeof process !== 'undefined' && process.env?.NODE_ENV === 'test';

/** A Highcharts module that only its own chart type needs. */
export type HighchartsChartModule = 'map' | 'sankey' | 'treemap';
type HighchartsModuleGroup = 'base' | HighchartsChartModule;

const importHighchartsModuleGroup: Record<HighchartsModuleGroup, () => Promise<unknown>> = {
  // Any chart can use these, so they load with the package.
  base: () =>
    Promise.all([
      import('highcharts/modules/boost'),
      import('highcharts/highcharts-more'),
      import('highcharts/modules/annotations'),
      import('highcharts/modules/xrange'),
    ]),
  // These load when a chart that needs one first mounts, so other pages never download them.
  map: () => import('highcharts/modules/map'),
  sankey: () => import('highcharts/modules/sankey'),
  treemap: () => import('highcharts/modules/treemap'),
};

const moduleGroupPromises = new Map<HighchartsModuleGroup, Promise<void>>();
const loadedModuleGroups = new Set<HighchartsModuleGroup>();
const moduleLoadListeners = new Set<() => void>();
const subscribeToModuleLoad = (listener: () => void) => {
  moduleLoadListeners.add(listener);
  return () => {
    moduleLoadListeners.delete(listener);
  };
};
const getServerModuleLoadSnapshot = () => false;

const loadHighchartsModuleGroup = (group: HighchartsModuleGroup): Promise<void> => {
  let promise = moduleGroupPromises.get(group);
  if (!promise) {
    promise = importHighchartsModuleGroup[group]().then(
      () => {
        loadedModuleGroups.add(group);
        moduleLoadListeners.forEach((listener) => listener());
        return undefined;
      },
      (error: unknown) => {
        // Forget the failure so the next chart that needs the group tries again.
        moduleGroupPromises.delete(group);
        throw error;
      },
    );
    moduleGroupPromises.set(group, promise);
  }
  return promise;
};

const getRequiredModuleGroups = (
  chartModule: HighchartsChartModule | undefined,
): HighchartsModuleGroup[] => (chartModule ? ['base', chartModule] : ['base']);

const areModuleGroupsLoaded = (chartModule: HighchartsChartModule | undefined): boolean =>
  getRequiredModuleGroups(chartModule).every((group) => loadedModuleGroups.has(group));

/**
 * Starts loading a chart type's modules before its chart mounts, so they download alongside the
 * chart's other data. A failure is left for the chart to retry and report once it mounts.
 */
export const preloadHighchartsModules = (chartModule: HighchartsChartModule): void => {
  getRequiredModuleGroups(chartModule).forEach((group) => {
    void loadHighchartsModuleGroup(group).catch(() => undefined);
  });
};

// Kick off module loading once during module init (client-only, not in tests)
// Note: Jest's jsdom has window defined, so we also check NODE_ENV to avoid
// dynamic import issues with Jest (requires --experimental-vm-modules otherwise)
if (typeof window !== 'undefined' && !isTestEnvironment) {
  void loadHighchartsModuleGroup('base').catch(() => undefined);
}

export const langOptions: LangOptions = {
  thousandsSep: ',',
  // Override Highcharts' default SI metric prefixes (`['k', 'M', 'G', 'T', …]`)
  // so the built-in axis/data-label formatter abbreviates large numbers with
  // the same K/M/B/T suffixes used everywhere else in the app (Intl `compact`
  // axes, tooltips, and `formatAbbreviatedNumber`). Without this, billions
  // render as the unfamiliar `2.5G` (giga) instead of `2.5B`.
  numericSymbols: ['K', 'M', 'B', 'T'],
};
Highcharts.setOptions({ lang: langOptions });

type GenericSeriesChartProps = {
  options: Highcharts.Options;
  constructorType?: ChartConstructorTypes;
  /** The module the chart type needs beyond the ones every chart loads. */
  highchartsModule?: HighchartsChartModule;
  showLocalizedTime?: boolean;
  chartUpdatePolicy?: ChartUpdatePolicy;
  onChartDependencyStatus?: (status: ChartDependencyStatus) => void;
};

// Positional flags for `HighchartsReact`'s `updateArgs` prop, forwarded to
// `Chart.update(options, redraw, oneToOne, animation)`. The prop type is a
// mutable tuple, so this stays non-`readonly` to remain assignable.
type HighchartsReactUpdateArgs = [
  boolean /* redraw */,
  boolean /* oneToOne */,
  boolean /* animation */,
];
const nonAnimatedUpdateArgs: HighchartsReactUpdateArgs = [
  true /* redraw */,
  true /* oneToOne */,
  false /* animation */,
];
export const getHighchartsReactUpdateArgs = (
  chartUpdatePolicy: ChartUpdatePolicy,
): HighchartsReactUpdateArgs | undefined =>
  chartUpdatePolicy === 'non-animated' ? nonAnimatedUpdateArgs : undefined;

export const applyChartUpdatePolicyToOptions = (
  options: Highcharts.Options,
  chartUpdatePolicy: ChartUpdatePolicy,
): Highcharts.Options => {
  if (chartUpdatePolicy !== 'non-animated') {
    return options;
  }
  return {
    ...options,
    chart: {
      ...options.chart,
      animation: false,
    },
    plotOptions: {
      ...options.plotOptions,
      series: {
        ...options.plotOptions?.series,
        animation: false,
      },
    },
  };
};

const isPrimitive = (value: unknown): boolean => value === null || typeof value !== 'object';

/**
 * Highcharts writes updated point options back into a series' previous `data` array and assigns
 * into object points, so both are copied. It never writes into `[x, y]` tuples, which make up
 * most time series data, so those are shared rather than copied on every update.
 */
const copyPoint = (point: unknown): unknown => {
  if (typeof point !== 'object' || point === null) {
    return point;
  }
  return Array.isArray(point) && point.every(isPrimitive) ? point : clone(point);
};

function copySeries<T extends SeriesOptionsType>(series: T): T;
function copySeries(series: SeriesOptionsType): unknown {
  if (!('data' in series) || !Array.isArray(series.data)) {
    return clone(series);
  }
  const { data, ...otherSeriesOptions } = series;
  return { ...clone(otherSeriesOptions), data: data.map(copyPoint) };
}

/** Highcharts caches decoded map topology on the `map` object, so it is shared, not copied. */
const copyChartOptions = (chart: ChartOptions): ChartOptions => {
  const { map, ...otherChartOptions } = chart;
  return map === undefined ? clone(chart) : { ...clone(otherChartOptions), map };
};

export const createChartOptions = (
  options: Highcharts.Options,
  colors: NonNullable<Highcharts.Options['colors']>,
  showLocalizedTime: boolean | undefined,
  chartUpdatePolicy: ChartUpdatePolicy,
): Highcharts.Options => {
  const { series, chart, ...otherOptions } = options;
  const cloneBase: Highcharts.Options = {
    ...clone(otherOptions),
    ...(chart && { chart: copyChartOptions(chart) }),
    ...(series && { series: series.map(copySeries) }),
  };
  return applyChartUpdatePolicyToOptions(
    {
      ...cloneBase,
      lang: {
        ...langOptions,
        ...cloneBase.lang,
      },
      colors: cloneBase.colors ?? colors,
      time: {
        timezone: showLocalizedTime ? undefined : 'UTC',
        ...cloneBase.time,
      },
      boost: {
        useGPUTranslations: false,
        // Chart-level boost when there are more than 100 series in the chart
        seriesThreshold: 100,
      },
    },
    chartUpdatePolicy,
  );
};

export const subscribeToChartTooltipDismissal = (chart: Highcharts.Chart): (() => void) => {
  const hideTooltip = () => {
    chart.pointer?.reset(false, 0);
  };
  document.addEventListener('scroll', hideTooltip, { capture: true, passive: true });
  window.addEventListener('resize', hideTooltip);
  return () => {
    document.removeEventListener('scroll', hideTooltip, true);
    window.removeEventListener('resize', hideTooltip);
  };
};

// DO NOT DIRECTLY USE THIS CHART COMPONENT
// This component is a generic chart component that should be used as a base for other chart components
const GenericSeriesChart: FC<GenericSeriesChartProps> = ({
  constructorType,
  highchartsModule,
  options,
  showLocalizedTime,
  chartUpdatePolicy: givenChartUpdatePolicy,
  onChartDependencyStatus,
}) => {
  const chartUpdatePolicy: ChartUpdatePolicy = givenChartUpdatePolicy ?? 'default';
  const getModuleLoadSnapshot = useCallback(
    () => areModuleGroupsLoaded(highchartsModule),
    [highchartsModule],
  );
  const modulesReady = useSyncExternalStore(
    subscribeToModuleLoad,
    getModuleLoadSnapshot,
    getServerModuleLoadSnapshot,
  );
  const colors = useChartColors();
  const chartComponentRef = useRef<HighchartsReactRefObject>(null);
  const onChartDependencyStatusRef = useRef(onChartDependencyStatus);

  useLayoutEffect(() => {
    onChartDependencyStatusRef.current = onChartDependencyStatus;
  }, [onChartDependencyStatus]);

  // Load highcharts modules on mount
  useEffect(() => {
    if (areModuleGroupsLoaded(highchartsModule)) {
      onChartDependencyStatusRef.current?.({
        dependency: 'highchartsModules',
        status: 'ready',
      });
      return () => {};
    }

    let isMounted = true;
    onChartDependencyStatusRef.current?.({
      dependency: 'highchartsModules',
      status: 'pending',
    });
    void Promise.all(getRequiredModuleGroups(highchartsModule).map(loadHighchartsModuleGroup))
      .then(() => {
        if (isMounted) {
          onChartDependencyStatusRef.current?.({
            dependency: 'highchartsModules',
            status: 'ready',
          });
        }
        return undefined;
      })
      .catch((error: unknown) => {
        if (isMounted) {
          onChartDependencyStatusRef.current?.({
            dependency: 'highchartsModules',
            status: 'failed',
            error: error instanceof Error ? error : new Error('Highcharts module loading failed'),
          });
        }
      });

    return () => {
      isMounted = false;
    };
  }, [highchartsModule]);

  // INFO(yhe-cn@20240319): Copy the options to avoid the original data mutation
  const optionsCopy = useMemo(
    () => createChartOptions(options, colors, showLocalizedTime, chartUpdatePolicy),
    [chartUpdatePolicy, colors, options, showLocalizedTime],
  );
  const updateArgs = useMemo(
    () => getHighchartsReactUpdateArgs(chartUpdatePolicy),
    [chartUpdatePolicy],
  );

  // Touch tooltips can remain open after a tap. Outside/split tooltip labels are positioned
  // separately from the chart, so dismiss them as soon as the page or a nested scroller moves.
  useEffect(() => {
    const chart = chartComponentRef.current?.chart;
    if (!modulesReady || !chart) {
      return;
    }

    // oxlint-disable-next-line typescript/consistent-return -- React effect cleanup returns a function.
    return subscribeToChartTooltipDismissal(chart);
  }, [modulesReady]);

  if (!modulesReady) {
    return null;
  }

  return (
    <HighchartsReact
      ref={chartComponentRef}
      highcharts={Highcharts}
      options={optionsCopy}
      constructorType={constructorType}
      updateArgs={updateArgs}
    />
  );
};
export default React.memo(GenericSeriesChart);
