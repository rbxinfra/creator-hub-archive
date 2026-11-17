import type { FC } from 'react';
import { useCallback, useMemo, useState } from 'react';
import { useRouter } from 'next/router';
import { Alert, Button, SearchInput } from '@rbx/foundation-ui';
import { useTranslation, withTranslation } from '@rbx/intl';
import useTranslationWrapper from '@modules/analytics-translations/useTranslationWrapper';
import { translationKey } from '@modules/analytics-translations/wrapperFunctions';
import PageLoading from '@modules/miscellaneous/components/PageLoading';
import { PageNotFound } from '@modules/miscellaneous/error';
import { TranslationNamespace } from '@modules/miscellaneous/localization';
import { readQueryValue } from '@modules/miscellaneous/utils/queryToString';
import BreadcrumbItemType from '@modules/navigation/layout/enums/BreadcrumbsItemType';
import useBreadcrumbRegistration from '@modules/navigation/layout/hooks/useBreadcrumbRegistration';
import { useCurrentGame } from '@modules/providers/game/GameProvider';
import { POLLING_CONSTANTS } from '@modules/server-management/constants';
import useDebounce from '@modules/server-management/hooks/useDebounce';
import { replaceUrlParams } from '@modules/server-management/utils/urlParamsShared';
import ComputeFunctionInvocationsTable from '../components/ComputeFunctionInvocationsTable';
import ComputeFunctionVersionFilter from '../components/ComputeFunctionVersionFilter';
import {
  InvocationsInvocationIdQueryParam,
  InvocationsSortByQueryParam,
  InvocationsSortOrderQueryParam,
  InvocationsVersionQueryParam,
} from '../constants/computeFunctionConstants';
import useComputeFunctionDetails from '../hooks/useComputeFunctionDetails';
import useComputeFunctionInvocations from '../hooks/useComputeFunctionInvocations';
import useComputeFunctionRouteParams from '../hooks/useComputeFunctionRouteParams';
import type {
  ComputeFunctionInvocationSort,
  ComputeFunctionInvocationSortField,
} from '../types/ComputeFunctionInvocation';

const DefaultSort: ComputeFunctionInvocationSort = { field: 'start_time', direction: 'desc' };

const ManagedQueryParams = [
  InvocationsSortByQueryParam,
  InvocationsSortOrderQueryParam,
  InvocationsVersionQueryParam,
  InvocationsInvocationIdQueryParam,
] as const;

type TableState = {
  sort: ComputeFunctionInvocationSort;
  version?: number;
  /** Invocation id search as typed. */
  invocationId?: string;
};

const parseTableState = (query: Record<string, string | string[] | undefined>): TableState => {
  const field = readQueryValue(query[InvocationsSortByQueryParam]);
  const direction = readQueryValue(query[InvocationsSortOrderQueryParam]);
  const version = Number(readQueryValue(query[InvocationsVersionQueryParam]));
  const invocationId = readQueryValue(query[InvocationsInvocationIdQueryParam]);
  return {
    sort: {
      field: field === 'asset_version' || field === 'start_time' ? field : DefaultSort.field,
      direction: direction === 'asc' || direction === 'desc' ? direction : DefaultSort.direction,
    },
    version: Number.isInteger(version) && version > 0 ? version : undefined,
    invocationId: invocationId === '' ? undefined : invocationId,
  };
};

/** Defaults are left out of the URL. */
const toQueryParams = ({ sort, version, invocationId }: TableState): Record<string, string> => ({
  ...(sort.field !== DefaultSort.field && { [InvocationsSortByQueryParam]: sort.field }),
  ...(sort.direction !== DefaultSort.direction && {
    [InvocationsSortOrderQueryParam]: sort.direction,
  }),
  ...(version != null && { [InvocationsVersionQueryParam]: String(version) }),
  ...(invocationId && { [InvocationsInvocationIdQueryParam]: invocationId }),
});

const ComputeFunctionInvocationsContainer: FC = () => {
  const router = useRouter();
  const { tPendingTranslation } = useTranslationWrapper(useTranslation());
  const { gameDetails } = useCurrentGame();
  const universeId = gameDetails?.id;
  const { isReady, assetId } = useComputeFunctionRouteParams();
  const { data: details } = useComputeFunctionDetails(universeId, assetId);

  // Read the sort and filter from the URL once the router is ready, then keep the URL in sync.
  const [tableState, setTableState] = useState<TableState | null>(null);
  if (tableState === null && router.isReady) {
    setTableState(parseTableState(router.query));
  }
  const currentState = useMemo(() => tableState ?? { sort: DefaultSort }, [tableState]);
  const { sort, version, invocationId } = currentState;
  // Debounce the request while typing; snap to the URL value once it's read.
  const debouncedInvocationId = useDebounce(
    invocationId ?? '',
    POLLING_CONSTANTS.DEBOUNCE_DELAY_MS,
    tableState === null,
  );

  const updateTableState = useCallback(
    (nextState: TableState) => {
      setTableState(nextState);
      replaceUrlParams(router, toQueryParams(nextState), ManagedQueryParams);
    },
    [router],
  );

  const handleSort = useCallback(
    (field: ComputeFunctionInvocationSortField) => {
      // Newest first is the useful default for both columns; clicking again flips it.
      const direction = sort.field === field && sort.direction === 'desc' ? 'asc' : 'desc';
      updateTableState({ ...currentState, sort: { field, direction } });
    },
    [currentState, sort, updateTableState],
  );

  const handleVersionChange = useCallback(
    (nextVersion: number | undefined) =>
      updateTableState({ ...currentState, version: nextVersion }),
    [currentState, updateTableState],
  );

  const searchLabel = tPendingTranslation(
    'Search by invocation ID',
    'Placeholder and accessible label for the search box that finds runs of one compute function invocation ID',
    translationKey('Placeholder.SearchInvocationId', TranslationNamespace.ComputeFunctions),
  );

  const { data, isPending, isError, refetch, hasNextPage, fetchNextPage, isFetchingNextPage } =
    useComputeFunctionInvocations({
      universeId,
      assetId,
      sort,
      version,
      invocationId: debouncedInvocationId,
      enabled: tableState !== null,
    });
  const invocations = useMemo(() => data?.pages.flatMap((page) => page.invocations) ?? [], [data]);

  useBreadcrumbRegistration(BreadcrumbItemType.ComputeFunction, details?.name);

  if (isReady && assetId == null) {
    return <PageNotFound />;
  }
  if (universeId == null || assetId == null) {
    return <PageLoading />;
  }

  const renderContent = () => {
    if (isPending) {
      return <PageLoading />;
    }
    if (isError) {
      return (
        <Alert
          variant='Feedback'
          severity='Error'
          hasCloseAffordance={false}
          primaryActionLabel={tPendingTranslation(
            'Retry',
            'Button that retries loading the list of compute functions',
            translationKey('Action.Retry', TranslationNamespace.ComputeFunctions),
          )}
          onPrimaryAction={() => {
            void refetch();
          }}>
          {tPendingTranslation(
            'Could not load invocations.',
            'Error shown when the list of compute function invocations fails to load',
            translationKey('Error.InvocationsLoadFailed', TranslationNamespace.ComputeFunctions),
          )}
        </Alert>
      );
    }
    if (invocations.length === 0) {
      const getEmptyMessage = () => {
        if (debouncedInvocationId.trim()) {
          return tPendingTranslation(
            'No runs of this invocation ID.',
            'Empty state for the invocations table when no runs match the invocation ID search',
            translationKey('Label.NoInvocationsForSearch', TranslationNamespace.ComputeFunctions),
          );
        }
        if (version != null) {
          return tPendingTranslation(
            'No invocations of this version.',
            'Empty state for the invocations table when no invocations match the version filter',
            translationKey('Label.NoInvocationsForVersion', TranslationNamespace.ComputeFunctions),
          );
        }
        return tPendingTranslation(
          'This compute function has no invocations yet.',
          'Empty state for the invocations table when the compute function has never run',
          translationKey('Label.NoInvocations', TranslationNamespace.ComputeFunctions),
        );
      };
      return (
        <p className='text-body-medium content-muted margin-none'>
          <span>{getEmptyMessage()}</span>
        </p>
      );
    }
    return (
      <div className='flex flex-col gap-medium'>
        <ComputeFunctionInvocationsTable
          universeId={universeId}
          assetId={assetId}
          invocations={invocations}
          sort={sort}
          onSort={handleSort}
        />
        {hasNextPage && (
          <div className='flex justify-center'>
            <Button
              variant='Standard'
              size='Medium'
              isLoading={isFetchingNextPage}
              onClick={() => {
                void fetchNextPage();
              }}>
              {tPendingTranslation(
                'Load more',
                'Button that loads the next page of compute function invocations',
                translationKey('Action.LoadMoreInvocations', TranslationNamespace.ComputeFunctions),
              )}
            </Button>
          </div>
        )}
      </div>
    );
  };

  return (
    <div className='flex flex-col gap-large'>
      <div className='flex items-end gap-medium'>
        <ComputeFunctionVersionFilter
          latestVersion={details?.version}
          value={version}
          onChange={handleVersionChange}
        />
        <SearchInput
          size='Medium'
          className='grow max-width-[30%]'
          leadingIconName='icon-regular-magnifying-glass'
          aria-label={searchLabel}
          placeholder={searchLabel}
          value={invocationId ?? ''}
          onChange={(event) =>
            updateTableState({ ...currentState, invocationId: event.currentTarget.value })
          }
        />
      </div>
      {/* oxlint-disable-next-line rbx/no-unwrapped-react-text -- renderContent returns an element in every branch, never text */}
      {renderContent()}
    </div>
  );
};

export default withTranslation(ComputeFunctionInvocationsContainer, [
  TranslationNamespace.ComputeFunctions,
]);
