import type { FC } from 'react';
import { useCallback, useEffect, useMemo } from 'react';
import NextLink from 'next/link';
import { StatusBadge, Tooltip, TooltipTrigger } from '@rbx/foundation-ui';
import { useTranslation } from '@rbx/intl';
import { useLocalStorage } from '@rbx/react-utilities';
import useTranslationWrapper from '@modules/analytics-translations/useTranslationWrapper';
import withNamespaceSwitchedTranslation from '@modules/analytics-translations/withNamespaceSwitchedTranslation';
import { translationKey } from '@modules/analytics-translations/wrapperFunctions';
import type { GenericTablePaginationSpec } from '@modules/charts-generic/tables/GenericTablePagination';
import GenericTableV2 from '@modules/charts-generic/tables/GenericTableV2';
import useLocalPaginatedAdapter from '@modules/charts-generic/tables/hooks/useLocalPaginatedAdapter';
import type { TableColumnConfig } from '@modules/charts-generic/tables/types/GenericColumnType';
import { ColumnType } from '@modules/charts-generic/tables/types/GenericColumnType';
import type { CellDataType } from '@modules/charts-generic/tables/types/GenericTableType';
import useRAQIV2TranslationDependencies from '@modules/experience-analytics-shared/hooks/useRAQIV2TranslationDependencies';
import { TranslationNamespace } from '@modules/miscellaneous/localization';
import { dashboard } from '@modules/miscellaneous/urls/creatorHub';
import useClientSessions from '../hooks/useClientSessions';
import useClientSessionStatusLabels from '../hooks/useClientSessionStatusLabels';
import type { ClientSession } from '../types/ClientSession';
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

enum ClientSessionBrowserColumnKey {
  Status = 'status',
  SessionId = 'sessionId',
  Device = 'device',
  SessionStart = 'sessionStart',
  SessionDuration = 'sessionDuration',
  MinFps = 'minFps',
  MaxMemoryUsage = 'maxMemoryUsage',
  Place = 'place',
}

type ClientSessionBrowserRow = Map<ClientSessionBrowserColumnKey, CellDataType>;

type ClientSessionBrowserTableProps = {
  readonly universeId: number;
  readonly queryOptions: SessionFilterOptions;
  /** Zero-based page to open on. Read when the sessions first load, so it can change until then. */
  readonly initialPage?: number;
  /** Reports the page the table is on, or while its sessions load, the page it will open on. */
  readonly onPageChange?: (page: number) => void;
};

const numberCell = (value: number | null): CellDataType => ({
  type: ColumnType.Number,
  value: value ?? Number.NaN,
});

const ClientSessionBrowserTable: FC<ClientSessionBrowserTableProps> = ({
  universeId,
  queryOptions,
  initialPage,
  onPageChange,
}) => {
  const { tPendingTranslation } = useTranslationWrapper(useTranslation());
  const { data, isError, isPending } = useClientSessions({ universeId, ...queryOptions });
  const statusLabels = useClientSessionStatusLabels();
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

  const columnConfigs = useMemo<TableColumnConfig<ClientSessionBrowserColumnKey>[]>(
    () => [
      {
        columnKey: ClientSessionBrowserColumnKey.Status,
        // Design calls for StatusBadge; ColumnType.Status renders a plain Badge without the status dot.
        columnType: ColumnType.Other,
        titleKey: columnLabels.status,
      },
      {
        columnKey: ClientSessionBrowserColumnKey.SessionId,
        columnType: ColumnType.Other,
        titleKey: columnLabels.sessionId,
      },
      {
        columnKey: ClientSessionBrowserColumnKey.Device,
        columnType: ColumnType.Text,
        titleKey: columnLabels.device,
      },
      {
        columnKey: ClientSessionBrowserColumnKey.SessionStart,
        // ColumnType.Timestamp can't render a tooltip, so the local time + UTC tooltip is an
        // Other cell, which GenericTableV2 can't sort. If this column ever needs sorting, migrate
        // this table to AdaptiveDataTable, whose renderContainer keeps the cell value sortable.
        columnType: ColumnType.Other,
        titleKey: columnLabels.sessionStart,
      },
      {
        columnKey: ClientSessionBrowserColumnKey.SessionDuration,
        columnType: ColumnType.Number,
        titleKey: columnLabels.sessionDuration,
        analyticsNumberFormattingSpec: CLIENT_SESSION_DURATION_FORMATTING_SPEC,
      },
      {
        columnKey: ClientSessionBrowserColumnKey.MinFps,
        columnType: ColumnType.Number,
        titleKey: columnLabels.minFps,
        analyticsNumberFormattingSpec: CLIENT_SESSION_MIN_FPS_FORMATTING_SPEC,
      },
      {
        columnKey: ClientSessionBrowserColumnKey.MaxMemoryUsage,
        columnType: ColumnType.Number,
        titleKey: columnLabels.maxMemoryUsage,
        analyticsNumberFormattingSpec: CLIENT_SESSION_MEMORY_USAGE_FORMATTING_SPEC,
      },
      {
        columnKey: ClientSessionBrowserColumnKey.Place,
        columnType: ColumnType.Text,
        titleKey: columnLabels.place,
      },
    ],
    [columnLabels],
  );

  const sessions = useMemo<ClientSession[]>(() => [...(data ?? [])], [data]);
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
    resetKey: queryOptions,
  });
  // Until the sessions arrive the adapter shows the first page of an empty list, but the table is
  // still headed for `initialPage`, which is the page to save if the creator leaves in the meantime.
  const currentPage = data === undefined ? (initialPage ?? 0) : page;
  useEffect(() => {
    onPageChange?.(currentPage);
  }, [currentPage, onPageChange]);

  const rowData = useMemo<ClientSessionBrowserRow[]>(
    () =>
      paginatedData.map((session: ClientSession) => {
        const statusBadge = getClientSessionStatusBadge(session.exitReason, statusLabels);
        const deviceLabel = formatDeviceLabel(session, raqiTranslationDependencies);
        const placeLabel = formatPlaceLabel(
          session.placeName === '' ? null : session.placeName,
          session.placeVersion,
          raqiTranslationDependencies,
        );
        const sessionDetailsHref = dashboard.getClientSessionDetailsUrl(universeId, session.id);
        const durationMinutes = durationMillisecondsToMinutes(session.durationMilliseconds);
        const localStartTime = formatClientSessionStartTime(
          session.startedTime,
          raqiTranslationDependencies,
        );
        const utcStartTime = formatClientSessionStartTimeUtc(
          session.startedTime,
          raqiTranslationDependencies,
        );

        return new Map<ClientSessionBrowserColumnKey, CellDataType>([
          [
            ClientSessionBrowserColumnKey.Status,
            {
              type: ColumnType.Other,
              value: (
                <StatusBadge label={statusBadge.label} variant={statusBadge.variant} size='Small' />
              ),
            },
          ],
          [
            ClientSessionBrowserColumnKey.SessionId,
            {
              type: ColumnType.Other,
              value: (
                <NextLink
                  href={sessionDetailsHref}
                  className='block text-truncate-end text-no-wrap content-inherit no-underline hover:underline'>
                  {session.id}
                </NextLink>
              ),
            },
          ],
          [
            ClientSessionBrowserColumnKey.Device,
            {
              type: ColumnType.Text,
              value: deviceLabel,
            },
          ],
          [
            ClientSessionBrowserColumnKey.SessionStart,
            {
              type: ColumnType.Other,
              value: (
                <Tooltip position='top-center' title={utcStartTime}>
                  <TooltipTrigger className='bg-none stroke-none padding-none cursor-help [font:inherit] [color:inherit]'>
                    <time dateTime={session.startedTime.toISOString()}>{localStartTime}</time>
                  </TooltipTrigger>
                </Tooltip>
              ),
            },
          ],
          [ClientSessionBrowserColumnKey.SessionDuration, numberCell(durationMinutes)],
          [ClientSessionBrowserColumnKey.MinFps, numberCell(session.minFps)],
          [
            ClientSessionBrowserColumnKey.MaxMemoryUsage,
            numberCell(session.clientUsedMemoryMegabytes),
          ],
          [
            ClientSessionBrowserColumnKey.Place,
            {
              type: ColumnType.Text,
              value: placeLabel,
            },
          ],
        ]);
      }),
    [paginatedData, raqiTranslationDependencies, statusLabels, universeId],
  );

  const getRowKey = useCallback(
    (_rowInfo: ClientSessionBrowserRow, index: number) => paginatedData[index]?.id ?? String(index),
    [paginatedData],
  );

  const pagination = useMemo<GenericTablePaginationSpec>(
    () => ({
      page,
      total,
      pageSize,
      pageSizeOptions: ROWS_PER_PAGE_OPTIONS,
      setPageSize,
      onNextPage,
      onPreviousPage,
      hasNext,
      hasPrevious,
    }),
    [hasNext, hasPrevious, onNextPage, onPreviousPage, page, pageSize, setPageSize, total],
  );

  return (
    <GenericTableV2
      columnConfigs={columnConfigs}
      getRowKey={getRowKey}
      isDataLoading={isPending}
      isResponseFailed={isError}
      isUserForbidden={false}
      pagination={pagination}
      rowData={rowData}
      showNoDataMessage={!isPending && sessions.length === 0}
      tableConfig={{ hover: true, stickyHeader: true }}
    />
  );
};

export default withNamespaceSwitchedTranslation(ClientSessionBrowserTable, [
  TranslationNamespace.Analytics,
  TranslationNamespace.ServerManagement,
  TranslationNamespace.Table,
]);
