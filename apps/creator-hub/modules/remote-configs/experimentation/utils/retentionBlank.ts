import type { RAQIV2QueryResponses } from '@modules/experience-analytics-shared/utils/combineRAQIV2QueryResponses';
import { ExperimentMetric } from '../../api/universeExperimentationClientEnums';
import type { ResultsMetric } from './resultsMetric';

/**
 * Whether a built-in Day 1 / Day 7 retention result should read N/A instead of 0%.
 *
 * Retention for a cohort can't be known until 1 (or 7) days after it joined, but IXP returns 0
 * rather than nothing in the meantime. So when the experiment started recently enough that the
 * retention is likely still blank and every returned point is 0, the result is really "no data
 * yet". Other metrics, and results with any non-zero point, are never blank.
 */
export const isRetentionResultLikelyBlank = ({
  resultsMetric,
  response,
  isD1RetentionLikelyToBeBlank,
  isD7RetentionLikelyToBeBlank,
}: {
  resultsMetric: ResultsMetric;
  response: RAQIV2QueryResponses | null | undefined;
  isD1RetentionLikelyToBeBlank: boolean;
  isD7RetentionLikelyToBeBlank: boolean;
}): boolean => {
  if (resultsMetric.type !== 'builtIn') {
    return false;
  }
  const isLikelyBlank =
    (resultsMetric.metric === ExperimentMetric.Day7Retention && isD7RetentionLikelyToBeBlank) ||
    (resultsMetric.metric === ExperimentMetric.Day1Retention && isD1RetentionLikelyToBeBlank);
  if (!isLikelyBlank) {
    return false;
  }
  return (
    response?.response?.values?.every(
      (v) => v.dataPoints?.length === 1 && v.dataPoints[0].value === 0,
    ) ?? false
  );
};
