import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import {
  RAQIV2Dimension,
  RAQIV2Metric,
  RAQIV2MetricGranularity,
} from '@rbx/creator-analytics/configured';
import { useInterval } from '@rbx/react-utilities';
import { useRAQIV2Client } from '@modules/experience-analytics-shared/context/RAQIV2ClientProvider';
import { useUniverseResource } from '@modules/experience-analytics-shared/hooks/useChartResourceProvider';
import makeRAQIV2Request from '@modules/experience-analytics-shared/utils/makeRAQIV2Request';
import {
  ExperimentProductType,
  ExperimentState,
} from '../../api/universeExperimentationClientEnums';
import type { ValidExperiment } from '../../api/validExperimentationTypes';
import getExperimentTimeSpec from '../../utils/experimentTimeSpec';
import type { EnrollmentStatus } from '../banners/bannerFacts';
import {
  getExperimentEnrollmentStatus,
  hasRunForEnrollmentWarning,
  isRunningConfigsExperiment,
} from '../utils/experimentEnrollmentWarning';
import useLatestChosenConfigPublishedEntryForExperiment from './useLatestChosenConfigPublishedEntryForExperiment';

const REFRESH_INTERVAL_MS = 60 * 1000;

// The `enrollment` banner fact. A failed check counts as `notChecked`.
const useExperimentEnrollmentWarning = (experiment?: ValidExperiment): EnrollmentStatus => {
  const [now, setNow] = useState(Date.now);
  const hasRun = hasRunForEnrollmentWarning(experiment, now);
  // `now` only matters until the experiment reaches 48 hours, so stop ticking after that.
  useInterval(
    () => setNow(Date.now()),
    isRunningConfigsExperiment(experiment) && !hasRun ? REFRESH_INTERVAL_MS : null,
  );
  const resource = useUniverseResource();
  // Uncached: the cached gateway keys on the day-snapped time bounds and never goes stale, so the
  // refresh would keep returning the first response of the day.
  const { client } = useRAQIV2Client(true);
  const enabled = hasRun && !resource.isLoading;
  const { data, isPending, isError } = useQuery({
    queryKey: [
      'experiment-enrollment-warning',
      resource.id,
      experiment?.id,
      experiment?.state === ExperimentState.Running
        ? experiment.startedTime.toISOString()
        : undefined,
    ],
    queryFn: async () => {
      const response = await makeRAQIV2Request(
        {
          resource,
          metric: RAQIV2Metric.UsersInExperiment,
          granularity: RAQIV2MetricGranularity.None,
          breakdown: [RAQIV2Dimension.ExperimentVariant],
          filter: [{ dimension: RAQIV2Dimension.Experiment, values: [experiment?.id ?? ''] }],
          timeSpec: {
            ...getExperimentTimeSpec(experiment),
            snapGranularity: RAQIV2MetricGranularity.OneDay,
          },
        },
        client,
      );
      return response.response;
    },
    enabled,
    staleTime: REFRESH_INTERVAL_MS,
    refetchInterval: REFRESH_INTERVAL_MS,
  });
  const configKey =
    experiment?.experimentType === ExperimentProductType.Configs
      ? experiment.variants.find((variant) => variant.isBaseline)?.configEntry.key
      : undefined;
  const {
    configEntryDetail,
    isLoading: isConfigLoading,
    isError: isConfigError,
  } = useLatestChosenConfigPublishedEntryForExperiment({ chosenConfigKey: configKey });

  if (!enabled) {
    return 'notChecked';
  }
  // Never read an in-flight or failed enrollment query as zero players.
  if (isPending) {
    return 'pending';
  }
  // A failed refresh keeps the last successful result.
  if (isError && !data) {
    return 'notChecked';
  }
  // Without enrollment data, the answer depends on the config's last read, so wait for it.
  if (!data?.values && isConfigLoading) {
    return 'pending';
  }
  return getExperimentEnrollmentStatus({
    experiment,
    enrollment: data,
    configAccess: isConfigLoading || isConfigError ? undefined : configEntryDetail,
    now,
  });
};

export default useExperimentEnrollmentWarning;
