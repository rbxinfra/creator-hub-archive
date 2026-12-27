import type { FC } from 'react';
import { useMemo } from 'react';
import { withTranslation } from '@rbx/intl';
import PageLoading from '@modules/miscellaneous/components/PageLoading';
import { PageNotFound } from '@modules/miscellaneous/error';
import { TranslationNamespace } from '@modules/miscellaneous/localization';
import BreadcrumbItemType from '@modules/navigation/layout/enums/BreadcrumbsItemType';
import useBreadcrumbRegistration from '@modules/navigation/layout/hooks/useBreadcrumbRegistration';
import { useCurrentGame } from '@modules/providers/game/GameProvider';
import ServerLogsListView from '@modules/server-management/components/ServerDetailsPage/ServerLogsList/ServerLogsListView';
import useServerLogFilters from '@modules/server-management/hooks/useServerLogFilters';
import useComputeFunctionDetails from '../hooks/useComputeFunctionDetails';
import useComputeFunctionInvocationLogs from '../hooks/useComputeFunctionInvocationLogs';
import useComputeFunctionRouteParams from '../hooks/useComputeFunctionRouteParams';

const ComputeFunctionInvocationLogsContainer: FC = () => {
  const { gameDetails } = useCurrentGame();
  const universeId = gameDetails?.id;
  const { isReady, assetId, jobId } = useComputeFunctionRouteParams();
  const { data: details } = useComputeFunctionDetails(universeId, assetId);
  // An invocation's logs are already scoped to its run, so the "all" range needs no bounds.
  const filters = useServerLogFilters({});
  const { data, fetchNextPage, hasNextPage, isLoading, isError } = useComputeFunctionInvocationLogs(
    {
      universeId,
      assetId,
      jobId,
      filter: filters.logFilter,
    },
  );
  const logs = useMemo(() => data?.pages.flatMap((page) => page.logs) ?? [], [data]);

  useBreadcrumbRegistration(BreadcrumbItemType.ComputeFunction, details?.name);
  useBreadcrumbRegistration(BreadcrumbItemType.ComputeFunctionInvocation, jobId);

  if (isReady && (assetId == null || jobId == null)) {
    return <PageNotFound />;
  }
  if (universeId == null || assetId == null || jobId == null) {
    return <PageLoading />;
  }

  return (
    <ServerLogsListView
      filters={filters}
      query={{ logs, fetchNextPage, hasNextPage, isLoading, isError }}
      // Compute functions don't run in a place, so there's no script to open in Studio.
      canOpenInStudio={false}
    />
  );
};

export default withTranslation(ComputeFunctionInvocationLogsContainer, [
  TranslationNamespace.ComputeFunctions,
  // The logs list's labels.
  TranslationNamespace.ServerManagement,
]);
