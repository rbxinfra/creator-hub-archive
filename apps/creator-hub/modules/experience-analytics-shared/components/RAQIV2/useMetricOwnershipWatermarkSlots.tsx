'use memo';

import { useMemo } from 'react';
import { hashKey } from '@tanstack/react-query';
import type { ChartCardSlots } from '@rbx/analytics-ui';
import type { TRAQIV2UIMetric } from '@rbx/creator-analytics/configured';
import { WatermarkResourceType } from '@rbx/ownership-watermark';
import { useWatermarkConversation } from '../../context/WatermarkConversationContext';
import {
  getUIMetricsFromMetricLike,
  isComputedMetric,
  type MetricLike,
} from '../../types/ComputedMetric';
import type RAQIV2ChartSpec from '../../types/RAQIV2ChartSpec';
import type { RAQIV2TimeComparatorChartSpec } from '../../types/RAQIV2ChartSpec';
import getReferencedComputedMetricSources from '../../utils/computedMetrics/getReferencedComputedMetricSources';
import getApiMetricsForMetricLike from '../../utils/getApiMetricsForMetricLike';
import {
  getSingleAtomicRequestAttribution,
  type FetchComparisonOptions,
} from '../../utils/makeRAQIV2Request';
import { isMetricVariantFanout, splitMetricVariantFromBreakdown } from '../../utils/metricVariant';
import OwnershipWatermark, { type WatermarkQuery } from '../OwnershipWatermark';

type WatermarkableQuerySpec = Partial<Pick<RAQIV2ChartSpec, 'timeSpec' | 'granularity' | 'limit'>> &
  Partial<Pick<RAQIV2TimeComparatorChartSpec, 'labeledTimeSpecs'>> &
  Pick<RAQIV2ChartSpec, 'breakdown' | 'filter' | 'metricVariant'> & {
    resource: {
      id: number;
      type: string;
    };
    metric: MetricLike<TRAQIV2UIMetric> | null | undefined;
  };

const getMetricOwnershipKey = (
  metric: MetricLike<TRAQIV2UIMetric> | null | undefined,
): TRAQIV2UIMetric | undefined => {
  if (!metric) {
    return undefined;
  }
  const metricKeys = getUIMetricsFromMetricLike(metric);
  return metricKeys.length === 1 ? metricKeys[0] : undefined;
};

function toWatermarkResourceType(resourceType: string): WatermarkResourceType | null {
  switch (resourceType) {
    case WatermarkResourceType.Universe:
      return WatermarkResourceType.Universe;
    case WatermarkResourceType.User:
      return WatermarkResourceType.User;
    case WatermarkResourceType.Group:
      return WatermarkResourceType.Group;
    default:
      return null;
  }
}

function buildQuery(
  input: WatermarkableQuerySpec | null | undefined,
  metricKey: TRAQIV2UIMetric | undefined,
  fetchComparison?: FetchComparisonOptions,
): WatermarkQuery | undefined {
  if (!input?.metric) {
    return undefined;
  }

  const resourceType = toWatermarkResourceType(input.resource.type);
  if (!resourceType || !Number.isSafeInteger(input.resource.id) || input.resource.id <= 0) {
    return undefined;
  }

  const { metric, breakdown, filter, metricVariant } = input;
  const computed = isComputedMetric(metric);
  let apiMetric: string | undefined;
  let v4FilterDimension: WatermarkQuery['v4FilterDimension'];
  if (computed) {
    // A single dimension cannot describe the filters applied across a formula's sources.
    v4FilterDimension = null;
    const variant = splitMetricVariantFromBreakdown(metricVariant, breakdown).metricVariant;
    if (!isMetricVariantFanout(variant)) {
      const metrics = getApiMetricsForMetricLike(metric, {
        fallbackPseudoDimensionValues: { percentile: null, aggregationType: null },
      });
      apiMetric = metrics.length === 1 ? metrics[0] : undefined;
    }
  } else {
    const attribution = getSingleAtomicRequestAttribution({
      metric,
      breakdown,
      filter,
      metricVariant,
    });
    apiMetric = attribution?.apiMetric;
    v4FilterDimension = attribution?.filterDimension;
  }
  if (!apiMetric) {
    // Without one API metric, the first chart filter may be a metric-variant selection.
    v4FilterDimension = null;
  }
  return {
    resourceType,
    resourceId: input.resource.id,
    metric: metricKey,
    apiMetric,
    v4FilterDimension,
    renderQueryKey: hashKey([
      metric,
      breakdown,
      filter,
      metricVariant,
      input.timeSpec,
      input.labeledTimeSpecs?.map(({ timeSpec }) => timeSpec),
      input.granularity,
      input.limit,
      fetchComparison,
    ]),
    breakdownDimension: input.breakdown?.[0] ?? null,
    filterDimension: input.filter?.[0]?.dimension ?? null,
  };
}

function getPlottedQuery(input: WatermarkableQuerySpec | null | undefined) {
  if (!input || !isComputedMetric(input.metric)) {
    return input;
  }
  const [first, ...rest] = getReferencedComputedMetricSources(input.metric);
  return first
    ? ({
        ...input,
        metric: { ...input.metric, sources: [first, ...rest] },
      } satisfies WatermarkableQuerySpec)
    : undefined;
}

/**
 * Use query attribution when a chart plots a known API metric (including assistant signal charts
 * under `WatermarkSurface.AssistantSignal`), and fall back to conversation attribution on
 * assistant charts without one.
 */
const useMetricOwnershipWatermarkSlots = (
  input: WatermarkableQuerySpec | null | undefined,
  fetchComparison?: FetchComparisonOptions,
): ChartCardSlots => {
  const conversation = useWatermarkConversation();
  const { metricKey, query } = useMemo(() => {
    const plotted = getPlottedQuery(input);
    const ownerKey = getMetricOwnershipKey(plotted?.metric);
    return { metricKey: ownerKey, query: buildQuery(plotted, ownerKey, fetchComparison) };
  }, [input, fetchComparison]);
  const hasSpec = input != null;
  return useMemo(() => {
    if (conversation) {
      if (query?.apiMetric) {
        return { watermark: <OwnershipWatermark query={query} /> };
      }
      const { universeId, conversationId } = conversation;
      return {
        watermark:
          hasSpec && conversationId ? (
            <OwnershipWatermark assistant={{ universeId, conversationId }} legacyQuery={query} />
          ) : query ? (
            <OwnershipWatermark legacyQuery={query} />
          ) : metricKey ? (
            <OwnershipWatermark legacyMetric={metricKey} />
          ) : undefined,
      };
    }
    return {
      watermark: query ? (
        <OwnershipWatermark query={query} />
      ) : metricKey ? (
        <OwnershipWatermark legacyMetric={metricKey} />
      ) : undefined,
    };
  }, [conversation, hasSpec, metricKey, query]);
};

export default useMetricOwnershipWatermarkSlots;
