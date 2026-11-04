/* oxlint-disable typescript/no-deprecated -- Client Sessions explicitly opts into evaluating the experimental AdaptiveDataTable. */

import type { FC } from 'react';
import { useCallback, useEffect, useMemo } from 'react';
import { useRouter } from 'next/router';
import type { AdaptiveDataTableNavigation, AdaptiveDataTableValueCell } from '@rbx/analytics-ui';
import { AdaptiveDataTable } from '@rbx/analytics-ui';
import { StatusBadge, Tooltip, TooltipTrigger } from '@rbx/foundation-ui';
import { useTranslation } from '@rbx/intl';
import { useLocalStorage } from '@rbx/react-utilities';
import useTranslationWrapper from '@modules/analytics-translations/useTranslationWrapper';
import withNamespaceSwitchedTranslation from '@modules/analytics-translations/withNamespaceSwitchedTranslation';
import { translationKey } from '@modules/analytics-translations/wrapperFunctions';
import type { TFormattingSpec } from '@modules/charts-generic/charts/numberFormatters';
import { formatNumberWithSpec } from '@modules/charts-generic/charts/numberFormatters';
import useCommonAdaptiveDataTableLabels from '@modules/charts-generic/constants/useCommonAdaptiveDataTableLabels';
import useLocalPaginatedAdapter from '@modules/charts-generic/tables/hooks/useLocalPaginatedAdapter';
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

type ClientSessionBrowserRow = {
  readonly status: AdaptiveDataTableValueCell<string>;
  readonly sessionId: AdaptiveDataTableValueCell<string>;
  readonly device: AdaptiveDataTableValueCell<string>;
  readonly sessionStart: AdaptiveDataTableValueCell<number>;
  readonly sessionDuration: AdaptiveDataTableValueCell<number>;
  readonly minFps: AdaptiveDataTableValueCell<number>;
  readonly maxMemoryUsage: AdaptiveDataTableValueCell<number>;
  readonly place: AdaptiveDataTableValueCell<string>;
};

type ClientSessionBrowserTableProps = {
  readonly universeId: number;
  readonly queryOptions: SessionFilterOptions;
  /** Zero-based page to open on. Read when the sessions first load, so it can change until then. */
  readonly initialPage?: number;
  /** Reports the page the table is on, or while its sessions load, the page it will open on. */
  readonly onPageChange?: (page: number) => void;
};

const getRowId = (row: ClientSessionBrowserRow): string => row.sessionId.value;

const numberCell = (
  header: string,
  value: number | null,
  displayString: string,
): AdaptiveDataTableValueCell<number> => ({
  type: 'value',
  header,
  value: value ?? Number.NaN,
  displayString: () => displayString,
  align: 'end',
  sortable: false,
});

const ClientSessionBrowserTable: FC<ClientSessionBrowserTableProps> = ({
  universeId,
  queryOptions,
  initialPage,
  onPageChange,
}) => {
  const router = useRouter();
  const { tPendingTranslation, translate } = useTranslationWrapper(useTranslation());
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
  const noDataLabel = translate(translationKey('Label.NoData', TranslationNamespace.Analytics));
  const tableLabels = useCommonAdaptiveDataTableLabels({
    error: translate(translationKey('Message.RequestFailure', TranslationNamespace.Analytics)),
    emptyState: translate(translationKey('Message.NoDataReturn', TranslationNamespace.Analytics)),
  });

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

      return {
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
          sortable: false,
        },
        sessionDuration: numberCell(
          columnLabels.sessionDuration,
          durationMinutes,
          formatNumber(durationMinutes, CLIENT_SESSION_DURATION_FORMATTING_SPEC),
        ),
        minFps: numberCell(
          columnLabels.minFps,
          session.minFps,
          formatNumber(session.minFps, CLIENT_SESSION_MIN_FPS_FORMATTING_SPEC),
        ),
        maxMemoryUsage: numberCell(
          columnLabels.maxMemoryUsage,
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
    });
  }, [columnLabels, noDataLabel, paginatedData, raqiTranslationDependencies, statusLabels]);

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

  return (
    <AdaptiveDataTable
      getRowHref={getRowHref}
      getRowId={getRowId}
      isError={isError}
      isLoading={isPending}
      labels={tableLabels}
      navigation={navigation}
      onRowClick={handleRowClick}
      rows={rows}
    />
  );
};

export default withNamespaceSwitchedTranslation(ClientSessionBrowserTable, [
  TranslationNamespace.Analytics,
  TranslationNamespace.ServerManagement,
  TranslationNamespace.Table,
]);
