import {
  getConfiguredQuotaConfigForMetric,
  normalizeConfiguredQuotaConfig,
} from '@rbx/creator-analytics/configured';
import type { TRAQIV2Metric, TRAQIV2MetricDisplayConfig } from '@rbx/creator-hub-analytics-config';
import type { QuotaConfig } from '../types/RAQIV2ChartConfig';
import { strictDescriptorToTranslationKey } from './descriptorToTranslationKey';

type CodegenQuotaConfig = NonNullable<TRAQIV2MetricDisplayConfig['quotaConfig']>;

export const normalizeCodegenQuotaConfig = (
  codegenQuotaConfig: CodegenQuotaConfig | undefined,
): QuotaConfig | undefined =>
  normalizeConfiguredQuotaConfig(codegenQuotaConfig, strictDescriptorToTranslationKey);

export const getQuotaConfigForMetric = (metric: TRAQIV2Metric): QuotaConfig | undefined =>
  getConfiguredQuotaConfigForMetric(metric, strictDescriptorToTranslationKey);
