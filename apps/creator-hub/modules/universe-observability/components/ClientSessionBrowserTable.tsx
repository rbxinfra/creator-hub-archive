/* oxlint-disable typescript/no-deprecated -- Client Sessions explicitly opts into evaluating the experimental AdaptiveDataTable. */

import type { FC } from 'react';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { useRouter } from 'next/router';
import type {
  AdaptiveDataTableNavigation,
  AdaptiveDataTableSort,
  AdaptiveDataTableValueCell,
} from '@rbx/analytics-ui';
import { AdaptiveDataTable } from '@rbx/analytics-ui';
import { IconButton, StatusBadge, Tooltip, TooltipTrigger } from '@rbx/foundation-ui';
import { useTranslation } from '@rbx/intl';
import { useLocalStorage } from '@rbx/react-utilities';
import useTranslationWrapper from '@modules/analytics-translations/useTranslationWrapper';
import withNamespaceSwitchedTranslation from '@modules/analytics-translations/withNamespaceSwitchedTranslation';
import { translationKey } from '@modules/analytics-translations/wrapperFunctions';
import ChartFooter from '@modules/charts-generic/charts/ChartFooter';
import type { TFormattingSpec } from '@modules/charts-generic/charts/numberFormatters';
import { formatNumberWithSpec } from '@modules/charts-generic/charts/numberFormatters';
import useCommonAdaptiveDataTableLabels from '@modules/charts-generic/constants/useCommonAdaptiveDataTableLabels';
import useLocalPaginatedAdapter from '@modules/charts-generic/tables/hooks/useLocalPaginatedAdapter';
import useRAQIV2TranslationDependencies from '@modules/experience-analytics-shared/hooks/useRAQIV2TranslationDependencies';
import { TranslationNamespace } from '@modules/miscellaneous/localization';
import { dashboard } from '@modules/miscellaneous/urls/creatorHub';
import useClientSessionDataAvailabilityLabels from '../hooks/useClientSessionDataAvailabilityLabels';
import useClientSessions, { CLIENT_SESSIONS_TOTAL_COUNT_CAP } from '../hooks/useClientSessions';
import useClientSessionStatusLabels from '../hooks/useClientSessionStatusLabels';
import type { ClientSession } from '../types/ClientSession';
import type {
  ClientSessionBrowserSort,
  ClientSessionBrowserSortColumnId,
} from '../types/ClientSessionBrowserSort';
import {
  DATA_AVAILABILITY_ICONS,
  getDataAvailabilityOptionLabels,
  getSessionDataAvailability,
} from '../types/DataAvailability';
import type { SessionFilterOptions } from '../types/Filters';
import {
  CLIENT_SESSION_DURATION_FORMATTING_SPEC,
  CLIENT_SESSION_MEMORY_USAGE_FORMATTING_SPEC,
  CLIENT_SESSION_MIN_FPS_FORMATTING_SPEC,
  durationMillisecondsToMinutes,
  formatClientSessionStartTime,
  formatClientSessionStartTimeUtc,
  formatDeviceLabel,
  formatPlaceLabel,
} from '../utils/clientSessionFormatters';
import { getClientSessionStatusBadge } from '../utils/clientSessionStatusBadgeVariants';

const DEFAULT_PAGE_SIZE = 10;
const ROWS_PER_PAGE_OPTIONS = [10, 25, 50];
const PAGE_SIZE_STORAGE_KEY = 'creator-hub:client-session-browser-page-size';
const COUNT_FORMATTING_SPEC: TFormattingSpec = {
  abbreviate: false,
  numberFormatOptions: { maximumFractionDigits: 0 },
};

type ClientSessionBrowserBaseRow = {
  readonly status: AdaptiveDataTableValueCell<string>;
  readonly sessionId: AdaptiveDataTableValueCell<string>;
  readonly device: AdaptiveDataTableValueCell<string>;
  readonly sessionStart: AdaptiveDataTableValueCell<number>;
  readonly sessionDuration: AdaptiveDataTableValueCell<number>;
  readonly minFps: AdaptiveDataTableValueCell<number>;
  readonly maxMemoryUsage: AdaptiveDataTableValueCell<number>;
  readonly place: AdaptiveDataTableValueCell<string>;
};

// Every row has to carry the same keys, so the column is either on all rows or none.
type ClientSessionBrowserRow =
  | ClientSessionBrowserBaseRow
  | (ClientSessionBrowserBaseRow & {
      readonly dataAvailability: AdaptiveDataTableValueCell<string>;
    });

type ClientSessionBrowserTableProps = {
  readonly universeId: number;
  readonly queryOptions: SessionFilterOptions;
  /** Zero-based page to open on. Read when the sessions first load, so it can change until then. */
  readonly initialPage?: number;
  /** Reports the page the table is on, or while its sessions load, the page it will open on. */
  readonly onPageChange?: (page: number) => void;
  /**
   * The sort to open on, which a page restored through `initialPage` was counted in. Read once when
   * the table mounts, so it has to be final by then.
   */
  readonly initialSort?: ClientSessionBrowserSort | null;
  /** Reports the sort the table is in, or null while it keeps the API's order. */
  readonly onSortChange?: (sort: ClientSessionBrowserSort | null) => void;
  /** Adds the Data availability column as the last column. */
  readonly isDataAvailabilityEnabled?: boolean;
};

const SORT_VALUE_GETTERS: Record<
  ClientSessionBrowserSortColumnId,
  (session: ClientSession) => number | null
> = {
  sessionStart: (session) => session.startedTime.getTime(),
  sessionDuration: (session) => session.durationMilliseconds,
  minFps: (session) => session.minFps,
  maxMemoryUsage: (session) => session.clientUsedMemoryMegabytes,
};

const isSortableColumnId = (columnId: string): columnId is ClientSessionBrowserSortColumnId =>
  Object.hasOwn(SORT_VALUE_GETTERS, columnId);

// Sessions without a value stay last in either direction, so sorting never leads with "No data".
const sortSessions = (
  sessions: readonly ClientSession[],
  sort: ClientSessionBrowserSort | null,
): ClientSession[] => {
  if (sort === null) {
    return [...sessions];
  }
  const getValue = SORT_VALUE_GETTERS[sort.columnId];
  const directionMultiplier = sort.direction === 'ascending' ? 1 : -1;
  return [...sessions].sort((left, right) => {
    const leftValue = getValue(left);
    const rightValue = getValue(right);
    if (leftValue === null || rightValue === null) {
      return (leftValue === null ? 1 : 0) - (rightValue === null ? 1 : 0);
    }
    return (leftValue - rightValue) * directionMultiplier;
  });
};

const getRowId = (row: ClientSessionBrowserRow): string => row.sessionId.value;

const numberCell = (
  header: string,
  sortAriaLabel: string,
  value: number | null,
  displayString: string,
): AdaptiveDataTableValueCell<number> => ({
  type: 'value',
  header,
  value: value ?? Number.NaN,
  displayString: () => displayString,
  align: 'end',
  sortAriaLabel,
});

const ClientSessionBrowserTable: FC<ClientSessionBrowserTableProps> = ({
  universeId,
  queryOptions,
  initialPage,
  onPageChange,
  initialSort,
  onSortChange,
  isDataAvailabilityEnabled = false,
}) => {
  const router = useRouter();
  const { tPendingTranslation, translate } = useTranslationWrapper(useTranslation());
  const { data, isError, isPending } = useClientSessions({ universeId, ...queryOptions });
  const statusLabels = useClientSessionStatusLabels();
  const dataAvailabilityLabels = useClientSessionDataAvailabilityLabels();
  const dataAvailabilityOptionLabels = useMemo(
    () => getDataAvailabilityOptionLabels(dataAvailabilityLabels),
    [dataAvailabilityLabels],
  );
  const raqiTranslationDependencies = useRAQIV2TranslationDependencies();

  const columnLabels = useMemo(
    () => ({
      status: tPendingTranslation(
        'Status',
        'Column heading for a client session status.',
        translationKey('Label.ClientSessionBrowserStatus', TranslationNamespace.ServerManagement),
      ),
      sessionId: tPendingTranslation(
        'Session ID',
        'Column heading for a client session identifier.',
        translationKey(
          'Label.ClientSessionBrowserSessionId',
          TranslationNamespace.ServerManagement,
        ),
      ),
      device: tPendingTranslation(
        'Device info',
        'Column heading for the device a client session ran on.',
        translationKey('Label.ClientSessionBrowserDevice', TranslationNamespace.ServerManagement),
      ),
      sessionStart: tPendingTranslation(
        'Session start',
        'Column heading for when a client session started, shown in local time.',
        translationKey(
          'Label.ClientSessionBrowserSessionStart',
          TranslationNamespace.ServerManagement,
        ),
      ),
      sessionDuration: tPendingTranslation(
        'Session duration',
        'Column heading for how long a client session lasted.',
        translationKey(
          'Label.ClientSessionBrowserSessionDuration',
          TranslationNamespace.ServerManagement,
        ),
      ),
      minFps: tPendingTranslation(
        'Min FPS',
        'Label for the lowest frames per second during a client session.',
        translationKey('Label.ClientSessionMetadataMinFps', TranslationNamespace.ServerManagement),
      ),
      maxMemoryUsage: tPendingTranslation(
        'Max memory usage',
        'Column heading for the peak memory usage reached during a client session.',
        translationKey(
          'Label.ClientSessionBrowserMaxMemoryUsage',
          TranslationNamespace.ServerManagement,
        ),
      ),
      place: tPendingTranslation(
        'Place name and version',
        'Column heading for the place and version a client session ran.',
        translationKey('Label.ClientSessionBrowserPlace', TranslationNamespace.ServerManagement),
      ),
    }),
    [tPendingTranslation],
  );
  const sortAriaLabels = useMemo<Record<ClientSessionBrowserSortColumnId, string>>(
    () => ({
      sessionStart: tPendingTranslation(
        'Sort by session start',
        'Accessible label for sorting the client session browser table by when each session started.',
        translationKey(
          'Action.SortClientSessionsBySessionStart',
          TranslationNamespace.ServerManagement,
        ),
      ),
      sessionDuration: tPendingTranslation(
        'Sort by session duration',
        'Accessible label for sorting the client session browser table by how long each session lasted.',
        translationKey(
          'Action.SortClientSessionsBySessionDuration',
          TranslationNamespace.ServerManagement,
        ),
      ),
      minFps: tPendingTranslation(
        'Sort by min FPS',
        'Accessible label for sorting the client session browser table by the lowest frames per second of each session.',
        translationKey('Action.SortClientSessionsByMinFps', TranslationNamespace.ServerManagement),
      ),
      maxMemoryUsage: tPendingTranslation(
        'Sort by max memory usage',
        'Accessible label for sorting the client session browser table by the peak memory usage of each session.',
        translationKey(
          'Action.SortClientSessionsByMaxMemoryUsage',
          TranslationNamespace.ServerManagement,
        ),
      ),
    }),
    [tPendingTranslation],
  );
  const noDataLabel = translate(translationKey('Label.NoData', TranslationNamespace.Analytics));
  const tableLabels = useCommonAdaptiveDataTableLabels({
    error: translate(translationKey('Message.RequestFailure', TranslationNamespace.Analytics)),
    emptyState: translate(translationKey('Message.NoDataReturn', TranslationNamespace.Analytics)),
  });

  // No sort keeps the API's order, most recently started first.
  const [sort, setSort] = useState<ClientSessionBrowserSort | null>(initialSort ?? null);
  const handleSortChange = useCallback((nextSort: AdaptiveDataTableSort | null) => {
    setSort(
      nextSort && isSortableColumnId(nextSort.columnId)
        ? { columnId: nextSort.columnId, direction: nextSort.direction }
        : null,
    );
  }, []);
  const sessions = useMemo(() => sortSessions(data?.sessions ?? [], sort), [data, sort]);
  // A new sort reorders every page, so it starts again from the first one like new filters do.
  const paginationResetKey = useMemo(() => ({ queryOptions, sort }), [queryOptions, sort]);
  const [storedPageSize, setStoredPageSize] = useLocalStorage<number>(
    PAGE_SIZE_STORAGE_KEY,
    DEFAULT_PAGE_SIZE,
  );
  const controlledPageSize = ROWS_PER_PAGE_OPTIONS.includes(storedPageSize)
    ? storedPageSize
    : DEFAULT_PAGE_SIZE;
  const {
    paginatedData,
    page,
    pageSize,
    total,
    onNextPage,
    onPreviousPage,
    setPageSize,
    hasNext,
    hasPrevious,
  } = useLocalPaginatedAdapter(sessions, DEFAULT_PAGE_SIZE, {
    pageSize: controlledPageSize,
    onPageSizeChange: setStoredPageSize,
    initialPage,
    resetKey: paginationResetKey,
  });
  // Until the sessions arrive the adapter shows the first page of an empty list, but the table is
  // still headed for `initialPage`, which is the page to save if the creator leaves in the meantime.
  const currentPage = data === undefined ? (initialPage ?? 0) : page;
  useEffect(() => {
    onPageChange?.(currentPage);
  }, [currentPage, onPageChange]);
  // A saved page only means something in the order it was saved in, so the sort is kept with it.
  useEffect(() => {
    onSortChange?.(sort);
  }, [sort, onSortChange]);

  const rows = useMemo<ClientSessionBrowserRow[]>(() => {
    const formatNumber = (value: number | null, formattingSpec: TFormattingSpec): string =>
      value === null
        ? noDataLabel
        : formatNumberWithSpec(value, formattingSpec, raqiTranslationDependencies);

    return paginatedData.map((session: ClientSession) => {
      const statusBadge = getClientSessionStatusBadge(session.exitReason, statusLabels);
      const durationMinutes = durationMillisecondsToMinutes(session.durationMilliseconds);
      const localStartTime = formatClientSessionStartTime(
        session.startedTime,
        raqiTranslationDependencies,
      );
      const utcStartTime = formatClientSessionStartTimeUtc(
        session.startedTime,
        raqiTranslationDependencies,
      );

      const baseRow: ClientSessionBrowserBaseRow = {
        status: {
          type: 'value',
          header: columnLabels.status,
          value: statusBadge.label,
          renderContainer: () => (
            <StatusBadge label={statusBadge.label} variant={statusBadge.variant} size='Small' />
          ),
          sortable: false,
        },
        sessionId: {
          type: 'value',
          header: columnLabels.sessionId,
          value: session.id,
          textOverflow: 'truncate',
          sortable: false,
        },
        device: {
          type: 'value',
          header: columnLabels.device,
          value: formatDeviceLabel(session, raqiTranslationDependencies),
          sortable: false,
        },
        sessionStart: {
          type: 'value',
          header: columnLabels.sessionStart,
          value: session.startedTime.getTime(),
          displayString: () => localStartTime,
          // Raised above the clickable row so hovering the time still shows it in UTC.
          renderContainer: ({ children }) => (
            <Tooltip position='top-center' title={utcStartTime}>
              <TooltipTrigger className='relative [z-index:1] bg-none stroke-none padding-none cursor-help [font:inherit] [color:inherit]'>
                <time dateTime={session.startedTime.toISOString()}>{children}</time>
              </TooltipTrigger>
            </Tooltip>
          ),
          sortAriaLabel: sortAriaLabels.sessionStart,
        },
        sessionDuration: numberCell(
          columnLabels.sessionDuration,
          sortAriaLabels.sessionDuration,
          durationMinutes,
          formatNumber(durationMinutes, CLIENT_SESSION_DURATION_FORMATTING_SPEC),
        ),
        minFps: numberCell(
          columnLabels.minFps,
          sortAriaLabels.minFps,
          session.minFps,
          formatNumber(session.minFps, CLIENT_SESSION_MIN_FPS_FORMATTING_SPEC),
        ),
        maxMemoryUsage: numberCell(
          columnLabels.maxMemoryUsage,
          sortAriaLabels.maxMemoryUsage,
          session.clientUsedMemoryMegabytes,
          formatNumber(
            session.clientUsedMemoryMegabytes,
            CLIENT_SESSION_MEMORY_USAGE_FORMATTING_SPEC,
          ),
        ),
        place: {
          type: 'value',
          header: columnLabels.place,
          value: formatPlaceLabel(
            session.placeName === '' ? null : session.placeName,
            session.placeVersion,
            raqiTranslationDependencies,
          ),
          sortable: false,
        },
      };
      if (!isDataAvailabilityEnabled) {
        return baseRow;
      }

      const availableData = getSessionDataAvailability(session);
      return {
        ...baseRow,
        dataAvailability: {
          type: 'value',
          header: dataAvailabilityLabels.browserColumn,
          value: availableData.map((option) => dataAvailabilityOptionLabels[option]).join(', '),
          renderContainer: () =>
            availableData.length === 0 ? null : (
              <span className='flex items-center gap-xxsmall'>
                {availableData.map((option) => (
                  // Raised above the clickable row so hovering an icon still shows its label.
                  <Tooltip
                    key={option}
                    position='top-center'
                    title={dataAvailabilityOptionLabels[option]}>
                    <TooltipTrigger asChild>
                      <IconButton
                        ariaLabel={dataAvailabilityOptionLabels[option]}
                        icon={DATA_AVAILABILITY_ICONS[option]}
                        size='XSmall'
                        variant='Utility'
                        className='relative [z-index:1]'
                      />
                    </TooltipTrigger>
                  </Tooltip>
                ))}
              </span>
            ),
          sortable: false,
        },
      };
    });
  }, [
    columnLabels,
    dataAvailabilityLabels.browserColumn,
    dataAvailabilityOptionLabels,
    isDataAvailabilityEnabled,
    noDataLabel,
    paginatedData,
    raqiTranslationDependencies,
    sortAriaLabels,
    statusLabels,
  ]);

  const getSessionDetailsPath = useCallback(
    (row: ClientSessionBrowserRow) =>
      dashboard.getClientSessionDetailsUrl(universeId, row.sessionId.value),
    [universeId],
  );
  // The browser opens a row's link as is, so it carries the base path that `router.push` adds.
  const getRowHref = useCallback(
    (row: ClientSessionBrowserRow) => `${router.basePath}${getSessionDetailsPath(row)}`,
    [getSessionDetailsPath, router.basePath],
  );
  // The row is also a link to the same page, so Ctrl/Cmd-click and middle-click still open it in
  // a new tab; a plain click navigates client-side.
  const handleRowClick = useCallback(
    (row: ClientSessionBrowserRow) => {
      void router.push(getSessionDetailsPath(row));
    },
    [getSessionDetailsPath, router],
  );

  const navigation = useMemo<AdaptiveDataTableNavigation>(
    () => ({
      mode: 'pagination',
      pageIndex: page,
      pageSize,
      totalRowCount: total,
      hasPreviousPage: hasPrevious,
      // Every session is already loaded, so the next page needs no cursor beyond its index.
      nextCursor: hasNext ? String(page + 1) : null,
      onPreviousPage,
      onNextPage,
      rowsPerPageOptions: ROWS_PER_PAGE_OPTIONS,
      onPageSizeChange: setPageSize,
    }),
    [hasNext, hasPrevious, onNextPage, onPreviousPage, page, pageSize, setPageSize, total],
  );

  const footerWarnings = useMemo(() => {
    if (
      data === undefined ||
      data.sessions.length === 0 ||
      data.totalCount <= data.sessions.length
    ) {
      return [];
    }
    const formatCount = (count: number) =>
      formatNumberWithSpec(count, COUNT_FORMATTING_SPEC, raqiTranslationDependencies);
    const totalCount =
      data.totalCount >= CLIENT_SESSIONS_TOTAL_COUNT_CAP
        ? `${formatCount(CLIENT_SESSIONS_TOTAL_COUNT_CAP)}+`
        : formatCount(data.totalCount);
    return [
      tPendingTranslation(
        'Table shows {shownCount} out of {totalCount} available sessions.',
        'Note below the client session browser table when more sessions match the filters than the table can list; {shownCount} is how many sessions the table lists and {totalCount} is how many match.',
        translationKey(
          'Message.ClientSessionBrowserTruncatedSessions',
          TranslationNamespace.ServerManagement,
        ),
        { shownCount: formatCount(data.sessions.length), totalCount },
      ),
    ];
  }, [data, raqiTranslationDependencies, tPendingTranslation]);

  return (
    <>
      <AdaptiveDataTable
        getRowHref={getRowHref}
        getRowId={getRowId}
        isError={isError}
        isLoading={isPending}
        labels={tableLabels}
        navigation={navigation}
        onRowClick={handleRowClick}
        onSortChange={handleSortChange}
        rows={rows}
        sort={sort}
      />
      <ChartFooter warnings={footerWarnings} />
    </>
  );
};

export default withNamespaceSwitchedTranslation(ClientSessionBrowserTable, [
  TranslationNamespace.Analytics,
  TranslationNamespace.ServerManagement,
  TranslationNamespace.Table,
]);
