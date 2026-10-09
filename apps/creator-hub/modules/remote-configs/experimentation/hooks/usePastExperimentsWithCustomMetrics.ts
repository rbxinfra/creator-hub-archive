import { useMemo } from 'react';
import { useQuery } from '@tanstack/react-query';
import { useFlag } from '@rbx/flags';
import { isCustomMetricsBackendEnabled as isCustomMetricsBackendEnabledFlag } from '@generated/flags/creatorAnalytics';
import { MetricTemplateType } from '@modules/clients/analytics/universeExperimentation';
import { useUniverseResource } from '@modules/experience-analytics-shared/hooks/useChartResourceProvider';
import { ExperimentState } from '../../api/universeExperimentationClientEnums';
import { useCreatorExperimentationClient } from '../../CreatorExperimentationClientProvider';
import type { PastExperimentWithCustomMetrics } from '../types/PastExperimentWithCustomMetrics';
import { MOCK_PAST_EXPERIMENTS } from '../utils/mockPastExperiments';

export type UsePastExperimentsWithCustomMetricsResult = {
  experiments: PastExperimentWithCustomMetrics[];
  isLoading: boolean;
  isError: boolean;
};

const getPastExperimentsWithCustomMetricsQueryKey = (universeId: number) => [
  'past-experiments-with-custom-metrics',
  universeId,
];

// Fetch a single large page — the CUSTOM template filter keeps the set small,
// and we need all of them to populate the copy-from modal (no in-modal paging).
const PAST_EXPERIMENTS_PAGE_SIZE = 1000;

// "Past" experiments a creator can copy custom metrics from: real, saved
// experiments — excludes drafts (incl. the one being edited) and deleted ones.
const PAST_EXPERIMENT_STATE_FILTERS: ExperimentState[] = [
  ExperimentState.Scheduled,
  ExperimentState.Running,
  ExperimentState.Completed,
  ExperimentState.Cancelled,
];

/**
 * Source for the "Add metric from past experiment" modal: the creator's past
 * experiments that have custom metrics, with those metrics attached.
 *
 * When `isCustomMetricsBackendEnabled` is on, lists experiments filtered to the
 * CUSTOM metric template and fetches each one's custom metrics from the
 * per-experiment read endpoint. There is no single endpoint that returns past
 * experiments' custom metrics, so this is a list + per-experiment fetch (an N+1
 * kept small by the CUSTOM filter). When the flag is off, returns the
 * deterministic mock so behavior is unchanged in production.
 */
const usePastExperimentsWithCustomMetrics = ({
  // Pass the same condition that renders the consumer (the custom metrics card)
  // so the list + per-experiment metric fetches don't run when it's hidden.
  enabled = true,
}: { enabled?: boolean } = {}): UsePastExperimentsWithCustomMetricsResult => {
  const { id: universeId, isLoading: isUniverseLoading } = useUniverseResource();
  const client = useCreatorExperimentationClient();
  const { ready, value } = useFlag(isCustomMetricsBackendEnabledFlag, { universeId });
  const isBackendEnabled = ready && (value ?? false);

  const { data, isPending, error } = useQuery({
    queryKey: getPastExperimentsWithCustomMetricsQueryKey(universeId),
    queryFn: async (): Promise<PastExperimentWithCustomMetrics[]> => {
      // The backend echoes the list request's metric template filter onto each
      // row, so filtering by CUSTOM returns exactly the experiments using the
      // custom set (creator-experience-config #800).
      const { experimentsSummary } = await client.v1UniversesUniverseIdExperimentsGet({
        universeId,
        paramsMetricTemplateTypeFilter: MetricTemplateType.Custom,
        paramsStateFilters: PAST_EXPERIMENT_STATE_FILTERS,
        paramsSkip: 0,
        paramsMaxPageSize: PAST_EXPERIMENTS_PAGE_SIZE,
      });
      const experiments = await Promise.all(
        experimentsSummary.map(async (summary) => {
          const { customMetrics } =
            await client.v1UniversesUniverseIdExperimentExperimentIdCustomMetricsGet({
              universeId,
              experimentId: summary.id,
            });
          return { id: summary.id, name: summary.name, customMetrics };
        }),
      );
      return experiments.filter((experiment) => experiment.customMetrics.length > 0);
    },
    enabled: enabled && isBackendEnabled && !isUniverseLoading,
  });

  return useMemo(() => {
    if (!isBackendEnabled) {
      return { experiments: MOCK_PAST_EXPERIMENTS, isLoading: false, isError: false };
    }
    return { experiments: data ?? [], isLoading: isPending, isError: !!error };
  }, [isBackendEnabled, data, isPending, error]);
};

export default usePastExperimentsWithCustomMetrics;
