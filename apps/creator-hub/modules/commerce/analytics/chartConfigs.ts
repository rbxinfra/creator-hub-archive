import AnalyticsComponentType from '@modules/analytics-configurations/AnalyticsComponentType';
import {
  chartConfigCommerceCheckouts,
  chartConfigCommerceClicks,
  chartConfigCommerceGMV,
  chartConfigCommerceOrders,
  chartConfigCommerceQuantitySold,
} from '@modules/experience-analytics-shared/constants/chart-configs/PredefinedChartConfigLiterals';
import type { TabbedChartConfig } from '@modules/experience-analytics-shared/types/RAQIV2TabbedChartConfig';
import {
  CommerceProductEventsTitleTranslationKey,
  CommerceClicksTitleTranslationKey,
  CommerceCheckoutsTitleTranslationKey,
  CommerceOrdersTitleTranslationKey,
  CommerceGMVAndQuantitySoldTitleTranslationKey,
  CommerceGMVTabLabelTranslationKey,
  CommerceQuantitySoldTabLabelTranslationKey,
  CommerceGMVAndQuantitySoldDefinitionTooltipKey,
  CommerceProductEventsDefinitionTooltipKey,
} from './constants';

export const gmvAndQuantityTabbedChartConfigs: TabbedChartConfig = {
  type: AnalyticsComponentType.TabbedChart,
  chartKey: 'CommerceGMV',
  titleKey: CommerceGMVAndQuantitySoldTitleTranslationKey,
  definitionTooltipKey: CommerceGMVAndQuantitySoldDefinitionTooltipKey,
  tabs: [
    {
      chart: chartConfigCommerceGMV,
      tabLabel: CommerceGMVTabLabelTranslationKey,
    },
    {
      chart: chartConfigCommerceQuantitySold,
      tabLabel: CommerceQuantitySoldTabLabelTranslationKey,
    },
  ],
};

export const productEventsTabbedChartConfigs: TabbedChartConfig = {
  type: AnalyticsComponentType.TabbedChart,
  chartKey: 'CommerceEvents',
  titleKey: CommerceProductEventsTitleTranslationKey,
  definitionTooltipKey: CommerceProductEventsDefinitionTooltipKey,
  tabs: [
    {
      chart: chartConfigCommerceClicks,
      tabLabel: CommerceClicksTitleTranslationKey,
    },
    {
      chart: chartConfigCommerceCheckouts,
      tabLabel: CommerceCheckoutsTitleTranslationKey,
    },
    {
      chart: chartConfigCommerceOrders,
      tabLabel: CommerceOrdersTitleTranslationKey,
    },
  ],
};
