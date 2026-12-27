'use memo';

import { useCallback, useMemo, useState } from 'react';
import type { UseQueryResult } from '@tanstack/react-query';
import { useQueries } from '@tanstack/react-query';
import { RAQIV2DateRangeType, RAQIV2MetricGranularity } from '@rbx/creator-analytics/configured';
import ChartResourceType from '@modules/charts-generic/enums/ChartResourceType';
import type { TRAQIV2NumericUIMetric } from '@modules/experience-analytics-shared/constants/AnalyticsMetricDisplayConfig';
import { useAnalyticsRequestEligibility } from '@modules/experience-analytics-shared/context/AnalyticsRequestEligibilityContext';
import { useRAQIV2Client } from '@modules/experience-analytics-shared/context/RAQIV2ClientProvider';
import type RAQIV2TableContext from '@modules/experience-analytics-shared/types/RAQIV2TableContext';
import type { RAQIV2QueryResponses } from '@modules/experience-analytics-shared/utils/combineRAQIV2QueryResponses';
import computeRAQIV2SpecOverride from '@modules/experience-analytics-shared/utils/computeRAQIV2SpecOverride';
import { calculateDatesFromRangeType } from '@modules/experience-analytics-shared/utils/dateRangeUtils';
import makeRAQIV2Request from '@modules/experience-analytics-shared/utils/makeRAQIV2Request';
import { uninitializedUniverseId } from '@modules/miscellaneous/common';
import type { ExperiencesTableMetricKeys } from './experiencesTable/ExperiencesTableMetrics';
import { ExperiencesTableMetricKeyConfig } from './experiencesTable/ExperiencesTableMetrics';

export type ExperienceRAQIV2ColumnData = Map<
  number,
  Array<{
    key: ExperiencesTableMetricKeys;
    spec: RAQIV2TableContext;
    data: RAQIV2QueryResponses;
    metric: TRAQIV2NumericUIMetric;
  }>
>;

const useExperiencesColumnData = ({
  universeIds,
  keys,
}: {
  universeIds: number[];
  keys: ExperiencesTableMetricKeys[];
}) => {
  const { client } = useRAQIV2Client(false);
  const { isEligible } = useAnalyticsRequestEligibility();
  const [{ startDate, endDate }] = useState(() => {
    const now = new Date();
    return calculateDatesFromRangeType({
      rangeType: RAQIV2DateRangeType.Last7Days,
      maxEndDate: now,
      minStartDate: now,
    });
  });

  const universeIdWithSpec = useMemo(() => {
    return universeIds.flatMap((universeId) =>
      keys.map((key) => {
        const { metric, overrides } = ExperiencesTableMetricKeyConfig[key];
        const tableContext: RAQIV2TableContext = {
          resource: {
            type: ChartResourceType.Universe,
            id: universeId,
          },
          timeSpec: {
            rangeType: RAQIV2DateRangeType.Last7Days,
            startTime: startDate,
            endTime: endDate,
          },
          granularity: RAQIV2MetricGranularity.OneDay,
        };

        return {
          key,
          spec: computeRAQIV2SpecOverride({ ...tableContext }, overrides ?? {}),
          metric,
        };
      }),
    );
  }, [endDate, keys, startDate, universeIds]);

  const combine = useCallback(
    (results: UseQueryResult<RAQIV2QueryResponses>[]) => {
      const mappedData: ExperienceRAQIV2ColumnData = new Map();

      results.forEach(({ data }, idx) => {
        const { key, spec, metric } = universeIdWithSpec[idx];
        if (data) {
          const { id } = spec.resource;
          const columnData = mappedData.get(id) ?? [];
          columnData.push({
            key,
            spec,
            data,
            metric,
          });
          mappedData.set(id, columnData);
        }
      });

      return {
        data: mappedData,
        isPending: results.length > 0 && results.every((result) => result.isPending),
      };
    },
    [universeIdWithSpec],
  );

  return useQueries({
    queries: universeIdWithSpec.map(({ spec, metric, key }) => {
      const {
        timeSpec: { startTime, endTime },
        resource,
        granularity,
        breakdown,
        filter,
      } = spec;
      return {
        queryKey: [
          'getExperienceMetric',
          key,
          metric,
          resource.id,
          startTime.getTime(),
          endTime.getTime(),
          filter,
        ],
        queryFn: async () => {
          const queryRequest = {
            resource,
            metric,
            timeSpec: spec.timeSpec,
            granularity,
            breakdown,
            filter,
          };
          return makeRAQIV2Request(queryRequest, client, {
            fetchTotalSeries: true,
          });
        },
        enabled: isEligible && resource.id !== uninitializedUniverseId,
      };
    }),
    combine,
  });
};

export default useExperiencesColumnData;
