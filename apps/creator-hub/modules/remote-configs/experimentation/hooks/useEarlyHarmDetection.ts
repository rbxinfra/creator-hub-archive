import { useCallback, useEffect, useMemo, useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { useFlag } from '@rbx/flags';
import { isEhdTabEnabled as isEhdTabEnabledFlag } from '@generated/flags/creatorAnalytics';
import { useUniverseResource } from '@modules/experience-analytics-shared/hooks/useChartResourceProvider';
import { ExperimentResultsSource } from '../../api/universeExperimentationClientEnums';
import type { ValidExperiment } from '../../api/validExperimentationTypes';
import {
  getEarlyHarmWindowEndTime,
  wasExperimentStoppedInEarlyHarmWindow,
} from '../utils/earlyHarmWindow';
import { getExperimentSRMDetectedQueryKey } from './useExperimentSRMDetected';
import useExperimentVariantsResults, {
  refreshExperimentVariantsResults,
} from './useExperimentVariantsResults';

/** Whether the Early harm detection tab replaces EHD results on the Results tab. */
export const useIsEhdTabEnabled = (): { ready: boolean; isEhdTabEnabled: boolean } => {
  const { ready, value } = useFlag(isEhdTabEnabledFlag);
  return { ready, isEhdTabEnabled: ready && (value ?? false) };
};

/**
 * Whether a running experiment is inside its 72-hour Early Harm Detection window. Re-renders when
 * the window ends, so a page left open switches over at the cutoff instead of on the next render.
 */
export const useIsInEarlyHarmWindow = (experiment: ValidExperiment | undefined): boolean => {
  const { isEhdTabEnabled } = useIsEhdTabEnabled();
  const [, setWindowEndedAt] = useState<number>();
  const windowEndTime =
    isEhdTabEnabled && experiment ? getEarlyHarmWindowEndTime(experiment) : undefined;

  useEffect(() => {
    if (windowEndTime === undefined) {
      return undefined;
    }
    // One past the end, so the re-render sees the window as closed.
    const timeout = setTimeout(() => setWindowEndedAt(Date.now()), windowEndTime - Date.now() + 1);
    return () => clearTimeout(timeout);
  }, [windowEndTime]);

  return windowEndTime !== undefined;
};

/**
 * The Early Harm Detection state shared by the experiment details page, its Results tab and its
 * Early harm detection tab. EHD results are fetched for a running experiment inside the 72-hour
 * window, or for one that stopped inside it, and the tabs share them through the query cache.
 */
const useEarlyHarmDetection = ({
  experimentId,
  experiment,
}: {
  experimentId: string;
  experiment?: ValidExperiment;
}) => {
  const { id: universeId } = useUniverseResource();
  const queryClient = useQueryClient();
  const { ready, isEhdTabEnabled } = useIsEhdTabEnabled();
  const isInWindow = useIsInEarlyHarmWindow(experiment);
  const isStoppedInWindow =
    isEhdTabEnabled && !!experiment && wasExperimentStoppedInEarlyHarmWindow(experiment);
  const isFetched = isInWindow || isStoppedInWindow;

  const { experimentVariantsResults, isLoading, isFetching, error } = useExperimentVariantsResults({
    experimentId,
    resultsSource: ExperimentResultsSource.Ehd,
    disabled: !isFetched,
  });
  const hasResults = (experimentVariantsResults?.variantResults.size ?? 0) > 0;

  // Rechecks the sample ratio too, since it decides whether the metrics and harm alert can be trusted.
  const refresh = useCallback(() => {
    refreshExperimentVariantsResults({ experimentId, universeId, queryClient });
    void queryClient.invalidateQueries({
      queryKey: getExperimentSRMDetectedQueryKey(experimentId, universeId),
    });
  }, [experimentId, queryClient, universeId]);

  return useMemo(
    () => ({
      ready,
      isEhdTabEnabled,
      isInWindow,
      isStoppedInWindow,
      // The tab opens for a running experiment in its window, and for a stopped one only when
      // there are early harm results to show.
      isTabAvailable: isInWindow || (isStoppedInWindow && hasResults),
      experimentVariantsResults: isFetched ? experimentVariantsResults : undefined,
      isLoading: isFetched && isLoading,
      // A refresh in progress, while the previous results stay on screen.
      isRefreshing: isFetched && isFetching && !isLoading,
      // A failed fetch, so the tab doesn't show a failure as "on the way".
      error: isFetched ? error : null,
      refresh,
    }),
    [
      error,
      experimentVariantsResults,
      hasResults,
      isEhdTabEnabled,
      isFetched,
      isFetching,
      isInWindow,
      isLoading,
      isStoppedInWindow,
      ready,
      refresh,
    ],
  );
};

export default useEarlyHarmDetection;
