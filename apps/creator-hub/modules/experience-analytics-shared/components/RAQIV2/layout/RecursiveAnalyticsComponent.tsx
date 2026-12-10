'use memo';

import React from 'react';
import type { ChartStyleMode, SelectionCallback } from '@rbx/analytics-ui';
import AnalyticsComponentType from '@modules/analytics-configurations/AnalyticsComponentType';
import type { ChartLocation } from '@modules/charts-generic/context/ChartLocation';
import type { RAQIV2SummarySpec } from '../../../adapters/genericRAQIV2ChartSummaryAdapter';
import type { RAQIV2ChartUpdatePolicy } from '../../../types/GenericRAQIV2ChartProps';
import type RAQIV2ChartContext from '../../../types/RAQIV2ChartContext';
import type { AnalyticsComponentConfig } from '../../../types/RAQIV2PageConfig';
import AnalyticsConfigChart from '../AnalyticsConfigChart';
import AnalyticsConfigTabbedChart from '../AnalyticsConfigTabbedChart';
import type { RAQIV2PredefinedControlledSubcontextProps } from '../subcontext/types';
import AnalyticsConfigSummaryCard from '../summaryCards/AnalyticsConfigSummaryCard';
import AnalyticsConfigTabbedTable from '../table/AnalyticsConfigTabbedTable';
import AnalyticsConfigTable from '../table/AnalyticsConfigTable';
import { renderAnalyticsArbitraryComponent } from './AnalyticsArbitraryComponent';
import DeferredAnalyticsRequestBoundary from './DeferredAnalyticsRequestBoundary';
import getReactKey from './getReactKey';

export type RecursiveAnalyticsComponentProps = {
  config: AnalyticsComponentConfig;
  chartContext: RAQIV2ChartContext;
  onSelectChartRegion: null | SelectionCallback<number>;
  chartStyleMode?: ChartStyleMode;
  chartUpdatePolicy?: RAQIV2ChartUpdatePolicy;
  chartControl?: React.JSX.Element | null;
  breakdownSummaryFilterOverride?: RAQIV2SummarySpec['breakdownSummaryFilter'];
  chartLocation?: ChartLocation;
  subcontextComponent: React.ComponentType<RAQIV2PredefinedControlledSubcontextProps>;
};

const RecursiveAnalyticsComponent: React.FC<RecursiveAnalyticsComponentProps> = ({
  config,
  chartContext,
  onSelectChartRegion,
  chartStyleMode,
  chartUpdatePolicy,
  chartControl,
  breakdownSummaryFilterOverride,
  chartLocation,
  subcontextComponent: SubcontextComponent,
}) => {
  switch (config.type) {
    case AnalyticsComponentType.Chart:
      return (
        <DeferredAnalyticsRequestBoundary componentType='chart'>
          <AnalyticsConfigChart
            key={`chart-${getReactKey(config)}`}
            chartConfig={config}
            chartContext={chartContext}
            onSelectChartRegion={onSelectChartRegion}
            chartStyleMode={chartStyleMode}
            chartUpdatePolicy={chartUpdatePolicy}
            chartControl={chartControl}
            breakdownSummaryFilterOverride={breakdownSummaryFilterOverride}
            chartLocation={chartLocation}
          />
        </DeferredAnalyticsRequestBoundary>
      );
    case AnalyticsComponentType.TabbedChart:
      return (
        <DeferredAnalyticsRequestBoundary componentType='tabbedChart'>
          <AnalyticsConfigTabbedChart
            key={`tabbed-chart-${getReactKey(config)}`}
            tabbedChartConfig={config}
            chartContext={chartContext}
            onSelectChartRegion={onSelectChartRegion}
            chartControl={chartControl}
            chartLocation={chartLocation}
            chartUpdatePolicy={chartUpdatePolicy}
          />
        </DeferredAnalyticsRequestBoundary>
      );
    case AnalyticsComponentType.Table:
      return (
        <DeferredAnalyticsRequestBoundary componentType='table'>
          <AnalyticsConfigTable
            key={`table-${getReactKey(config)}`}
            config={config}
            tableContext={chartContext}
            chartControl={chartControl}
          />
        </DeferredAnalyticsRequestBoundary>
      );
    case AnalyticsComponentType.TabbedTable:
      return (
        <DeferredAnalyticsRequestBoundary componentType='tabbedTable'>
          <AnalyticsConfigTabbedTable
            key={`tabbed-table-${getReactKey(config)}`}
            config={config}
            chartContext={chartContext}
            chartControl={chartControl}
          />
        </DeferredAnalyticsRequestBoundary>
      );
    case AnalyticsComponentType.SummaryCard:
      return (
        <DeferredAnalyticsRequestBoundary componentType='summaryCard'>
          <AnalyticsConfigSummaryCard
            key={`card-${getReactKey(config)}`}
            chartContext={chartContext}
            config={config}
          />
        </DeferredAnalyticsRequestBoundary>
      );
    case AnalyticsComponentType.NonGeneric:
      return renderAnalyticsArbitraryComponent(config, chartContext, onSelectChartRegion);
    case AnalyticsComponentType.ControlledSubcontext:
      return (
        <SubcontextComponent
          key={`subcontext-${getReactKey(config)}`}
          config={config}
          chartContext={chartContext}
          onSelectChartRegion={onSelectChartRegion}
          chartLocation={chartLocation}
          chartUpdatePolicy={chartUpdatePolicy}
        />
      );
    default: {
      const exhaustiveCheck: never = config;
      throw new Error(`Unknown predefined component type ${String(exhaustiveCheck)}`);
    }
  }
};

export default RecursiveAnalyticsComponent;
