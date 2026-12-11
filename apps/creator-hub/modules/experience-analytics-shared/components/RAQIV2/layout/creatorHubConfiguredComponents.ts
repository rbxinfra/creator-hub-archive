import { createConfiguredAnalyticsComponents } from '@rbx/creator-analytics/configured';
import type { ChartLocation } from '@modules/charts-generic/context/ChartLocation';
import type { RAQIV2ChartUpdatePolicy } from '../../../types/GenericRAQIV2ChartProps';
import type RAQIV2ChartContext from '../../../types/RAQIV2ChartContext';
import type { AnalyticsComponentConfig, RAQIV2UIComponent } from '../../../types/RAQIV2PageConfig';
import type { RAQIV2SpecialLayoutType } from '../../../types/RAQIV2SpecialLayoutConfig';

export const { RendererProvider, AnalyticsComponent, AnalyticsConfigurableComponent } =
  createConfiguredAnalyticsComponents<
    AnalyticsComponentConfig,
    RAQIV2UIComponent,
    RAQIV2ChartContext,
    RAQIV2ChartUpdatePolicy,
    ChartLocation,
    RAQIV2SpecialLayoutType
  >();
