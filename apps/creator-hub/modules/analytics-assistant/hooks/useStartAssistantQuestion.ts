import { useCallback } from 'react';
import { useRouter } from 'next/router';
import { useQueryClient } from '@tanstack/react-query';
import type AnalyticsQueryParams from '@modules/charts-generic/enums/AnalyticsQueryParams';
import { dashboard } from '@modules/miscellaneous/urls/creatorHub';
import { getEntrypointQuestionQueryKey } from '@modules/react-query/analyticsAssistant/analyticsAssistantQueries';

export default function useStartAssistantQuestion(universeId: number) {
  const router = useRouter();
  const queryClient = useQueryClient();

  return useCallback(
    async (
      text: string,
      param: AnalyticsQueryParams.OverviewQuestionId | AnalyticsQueryParams.PerformanceQuestionId,
    ) => {
      const questionId = crypto.randomUUID();
      const queryKey = getEntrypointQuestionQueryKey(universeId, questionId);
      // The destination takes this question once. Only the opaque ID travels with the route.
      queryClient.setQueryData(queryKey, text);
      const pathname = dashboard.getAnalyticsAgentUrl(universeId);
      try {
        if (await router.push({ pathname, query: { [param]: questionId } }, pathname)) {
          return true;
        }
      } catch {
        // A cancelled or failed transition leaves the creator on the originating page.
      }
      queryClient.removeQueries({ queryKey, exact: true });
      return false;
    },
    [queryClient, router, universeId],
  );
}
