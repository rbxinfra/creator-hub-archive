'use memo';

import React from 'react';
import AnalyticsComponentType from '@modules/analytics-configurations/AnalyticsComponentType';
import { isValidEnumValue } from '@modules/miscellaneous/utils/enumUtils';
import type { AnalyticsComponentConfig, RAQIV2UIComponent } from '../../../types/RAQIV2PageConfig';
import {
  RAQIV2SpecialLayoutType,
  type RAQIV2SpecialLayoutConfig,
} from '../../../types/RAQIV2SpecialLayoutConfig';
import AnalyticsConfigChart from '../AnalyticsConfigChart';
import AnalyticsConfigTabbedChart from '../AnalyticsConfigTabbedChart';
import RAQIV2PredefinedControlledSubcontext from '../subcontext/RAQIV2PredefinedControlledSubcontext';
import AnalyticsConfigSummaryCard from '../summaryCards/AnalyticsConfigSummaryCard';
import AnalyticsConfigTabbedTable from '../table/AnalyticsConfigTabbedTable';
import AnalyticsConfigTable from '../table/AnalyticsConfigTable';
import { renderAnalyticsArbitraryComponent } from './AnalyticsArbitraryComponent';
import AnalyticsSpecialLayoutRenderer from './AnalyticsSpecialLayoutRenderer';
import { RendererProvider, AnalyticsComponent } from './creatorHubConfiguredComponents';
import DeferredAnalyticsRequestBoundary from './DeferredAnalyticsRequestBoundary';
import GenericAnalyticsLayoutItem from './GenericAnalyticsLayoutItem';
import getReactKey from './getReactKey';

const isSpecialLayout = (
  node: RAQIV2UIComponent,
): node is RAQIV2SpecialLayoutConfig<AnalyticsComponentConfig> =>
  isValidEnumValue(RAQIV2SpecialLayoutType, node.type);

const RENDERERS: React.ComponentProps<typeof RendererProvider>['value'] = {
  renderComponent: ({
    config,
    chartContext,
    onSelectChartRegion,
    chartStyleMode,
    chartUpdatePolicy,
    chartControl,
    breakdownSummaryFilterOverride,
    chartLocation,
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
          <RAQIV2PredefinedControlledSubcontext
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
  },
  renderLayout: ({ component, chartContext, onSelectChartRegion, chartUpdatePolicy, layout }) =>
    isSpecialLayout(component) ? (
      <AnalyticsSpecialLayoutRenderer
        component={component}
        chartContext={chartContext}
        onSelectChartRegion={onSelectChartRegion}
        chartUpdatePolicy={chartUpdatePolicy}
      />
    ) : (
      <GenericAnalyticsLayoutItem layout={layout}>
        <AnalyticsComponent
          config={component}
          chartContext={chartContext}
          onSelectChartRegion={onSelectChartRegion}
          chartUpdatePolicy={chartUpdatePolicy}
        />
      </GenericAnalyticsLayoutItem>
    ),
};

const CreatorHubConfiguredRenderersProvider = ({
  children,
}: {
  readonly children: React.ReactNode;
}) => <RendererProvider value={RENDERERS}>{children}</RendererProvider>;

export default CreatorHubConfiguredRenderersProvider;
