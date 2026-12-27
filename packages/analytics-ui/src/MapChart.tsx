import React, { useEffect, useMemo, memo } from 'react';
import type { Options, SeriesMapOptions, TopoJSON } from 'highcharts';
import { useChartIsInAbnormalState } from './context/ChartIsInAbnormalStateContext';
import type { MapSeriesPointFormatter } from './formatters/tooltipFormatters';
import GenericSeriesChart, { preloadHighchartsModules } from './GenericSeriesChart';
import { useMapChartChartOptions } from './highchart-options/chartOptions';
import useMapChartColorAxisOptions from './highchart-options/colorAxisOptions';
import type { MapChartLegendLabelFormatter } from './highchart-options/legendCreditAndTitleOptions';
import { useMapChartLegendTitleAndCreditOptions } from './highchart-options/legendCreditAndTitleOptions';
import useMapNavigationOptions from './highchart-options/mapNavigationOptions';
import { useMapChartPlotOptions } from './highchart-options/plotOptions';
import { useMapChartTooltipOptions } from './highchart-options/tooltipOptions';
import type { ChartPlaceholderProps } from './peripherals/ChartPlaceholder';
import ChartPlaceholder from './peripherals/ChartPlaceholder';
import type { ChartDependencyStatus } from './types/BaseChart';
import { ChartStyleMode, ChartType } from './types/BaseChart';
import type { SingleMapSeries } from './types/MapChart';

/**
 * MapChart only accepts a restricted set of properties: https://www.highcharts.com/docs/maps/map-collection#map-properties
 * To comply with this restriction, we define data points as an array of [HCKey, Value] tuples along with TopoJSON map data.
 */
type MapChartProps<HCKey extends string, Value extends number> = {
  data: {
    // Unlike other chart types, we allow only a single series for MapChart (at least for now)
    singleSeries: SingleMapSeries<HCKey, Value>;
    /** Until this loads, the chart reserves its height and shows `topologyPlaceholder`. */
    topoJSON?: TopoJSON;
    colorAxisSplit: Value[];
  };

  tooltipFormatter: MapSeriesPointFormatter;

  legendLabelFormatter: MapChartLegendLabelFormatter;

  /**
   * Shown while `data.topoJSON` is missing, for example its loading or error state. The card's
   * own abnormal state takes its place when there is one.
   */
  topologyPlaceholder?: ChartPlaceholderProps;

  chartStyleMode?: ChartStyleMode;
  /**
   * If not specified, the chart will be rendered with a chartStyleMode dependent default height
   */
  height?: number;

  onChartLoad?: () => void;
  onChartRender?: () => void;
  onChartDependencyStatus?: (status: ChartDependencyStatus) => void;
};

const MapChart = <HCKey extends string, Value extends number>({
  data,
  tooltipFormatter,
  onChartLoad,
  onChartRender,
  onChartDependencyStatus,
  legendLabelFormatter,
  topologyPlaceholder,
  height,
  chartStyleMode = ChartStyleMode.Normal,
}: MapChartProps<HCKey, Value>) => {
  const isChartInAbnormalState = useChartIsInAbnormalState();
  const hasTopology = data.topoJSON !== undefined;

  // Load the map module while the topology loads instead of after it.
  useEffect(() => {
    if (!hasTopology) {
      preloadHighchartsModules('map');
    }
  }, [hasTopology]);

  const series: Array<SeriesMapOptions> = useMemo(() => {
    if (isChartInAbnormalState) {
      return [];
    }
    const { name, dataPoints } = data.singleSeries;
    return [
      {
        name,
        data: dataPoints.map(([key, value]) => [key, value]),
        type: ChartType.Map,
      },
    ];
  }, [data.singleSeries, isChartInAbnormalState]);

  const plotOptions = useMapChartPlotOptions();

  const chartOptions = useMapChartChartOptions({
    chartStyleMode,
    onChartLoad,
    onChartRender,
    height,
    topoJSONData: data.topoJSON,
  });

  const tooltipOptions = useMapChartTooltipOptions(tooltipFormatter);

  const mapNavigationOptions = useMapNavigationOptions();
  const colorAxisOptions = useMapChartColorAxisOptions({
    splits: data.colorAxisSplit,
  });

  const legendTitleAndCreditOptions = useMapChartLegendTitleAndCreditOptions({
    chartStyleMode,
    formatLegendLabel: legendLabelFormatter,
  });

  const highchartsOptions: Options = useMemo(() => {
    return {
      series,
      plotOptions,
      chart: chartOptions,
      mapNavigation: mapNavigationOptions,
      colorAxis: colorAxisOptions,
      tooltip: tooltipOptions,
      ...legendTitleAndCreditOptions,
    };
  }, [
    chartOptions,
    colorAxisOptions,
    legendTitleAndCreditOptions,
    mapNavigationOptions,
    plotOptions,
    series,
    tooltipOptions,
  ]);

  if (!hasTopology) {
    return (
      <div
        className='relative'
        style={{ height: chartOptions.height ?? undefined }}
        data-testid='map-chart-topology-placeholder'>
        {topologyPlaceholder && !isChartInAbnormalState ? (
          <ChartPlaceholder {...topologyPlaceholder} />
        ) : null}
      </div>
    );
  }

  return (
    <GenericSeriesChart
      options={highchartsOptions}
      constructorType='mapChart'
      highchartsModule='map'
      onChartDependencyStatus={onChartDependencyStatus}
    />
  );
};

export default memo(MapChart);
