import AnalyticsComponentType from '@modules/analytics-configurations/AnalyticsComponentType';
import RAQIV2PredefinedChartKey from '@modules/experience-analytics-shared/constants/RAQIV2PredefinedChartKey';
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
      chart: RAQIV2PredefinedChartKey.CommerceGMV,
      tabLabel: CommerceGMVTabLabelTranslationKey,
    },
    {
      chart: RAQIV2PredefinedChartKey.CommerceQuantitySold,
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
      chart: RAQIV2PredefinedChartKey.CommerceClicks,
      tabLabel: CommerceClicksTitleTranslationKey,
    },
    {
      chart: RAQIV2PredefinedChartKey.CommerceCheckouts,
      tabLabel: CommerceCheckoutsTitleTranslationKey,
    },
    {
      chart: RAQIV2PredefinedChartKey.CommerceOrders,
      tabLabel: CommerceOrdersTitleTranslationKey,
    },
  ],
};
