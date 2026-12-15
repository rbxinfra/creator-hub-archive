'use memo';

import { useCallback, useMemo } from 'react';
import { useQuery } from '@tanstack/react-query';
import {
  resolveConfiguredContextMetricsToDefaultApiMetrics,
  type ConfiguredAnalyticsContextMetric,
} from '@rbx/creator-analytics/configured';
import type { RAQIV2MetricMetadataResult } from '@modules/clients/analytics';
import { useRAQIV2Client } from '../context/RAQIV2ClientProvider';
import { determineLatestAvailableTime, fetchMetricMetadata } from '../utils/makeRAQIV2Request';

const useMetricLatestAvailableTime = (
  input: ConfiguredAnalyticsContextMetric | readonly ConfiguredAnalyticsContextMetric[],
  disableMaxEndDateByLatestAvailableTime?: boolean,
) => {
  const { client } = useRAQIV2Client(false);
  const finalMetrics = useMemo(() => {
    const metrics = Array.isArray(input) ? input : [input];
    return resolveConfiguredContextMetricsToDefaultApiMetrics(metrics).sort();
  }, [input]);

  const select = useCallback((metricMetadata: RAQIV2MetricMetadataResult | null) => {
    return determineLatestAvailableTime(metricMetadata);
  }, []);

  return useQuery({
    queryKey: ['metrics-latest-available-time', finalMetrics],
    queryFn: async () => fetchMetricMetadata(client, { metrics: finalMetrics }),
    select,
    enabled: finalMetrics.length > 0 && !disableMaxEndDateByLatestAvailableTime,
  });
};

export default useMetricLatestAvailableTime;
