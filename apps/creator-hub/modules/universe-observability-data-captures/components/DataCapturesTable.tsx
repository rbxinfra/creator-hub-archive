/* oxlint-disable typescript/no-deprecated -- Data collected explicitly opts into evaluating the experimental AdaptiveDataTable. */

import { useCallback, useMemo, type FC } from 'react';
import NextLink from 'next/link';
import { useRouter } from 'next/router';
import type { AdaptiveDataTableNavigation, AdaptiveDataTableValueCell } from '@rbx/analytics-ui';
import { AdaptiveDataTable } from '@rbx/analytics-ui';
import { Button } from '@rbx/foundation-ui';
import { useTranslation } from '@rbx/intl';
import useTranslationWrapper from '@modules/analytics-translations/useTranslationWrapper';
import withNamespaceSwitchedTranslation from '@modules/analytics-translations/withNamespaceSwitchedTranslation';
import { translationKey } from '@modules/analytics-translations/wrapperFunctions';
import { formatMediumDateTime } from '@modules/charts-generic/charts/formatters/timeFormatters';
import useCommonAdaptiveDataTableLabels from '@modules/charts-generic/constants/useCommonAdaptiveDataTableLabels';
import useLocalPaginatedAdapter from '@modules/charts-generic/tables/hooks/useLocalPaginatedAdapter';
import useRAQIV2TranslationDependencies from '@modules/experience-analytics-shared/hooks/useRAQIV2TranslationDependencies';
import { TranslationNamespace } from '@modules/miscellaneous/localization';
import { creatorHub } from '@modules/miscellaneous/urls';
import useObservabilityPlaceOptions from '@modules/universe-observability/hooks/useObservabilityPlaceOptions';
import { formatPlaceLabel } from '@modules/universe-observability/utils/clientSessionFormatters';
import useDataCollectedLabels from '../hooks/useDataCollectedLabels';
import { CaptureSurface, type CaptureObject } from '../types/dataCapture';
import { formatCaptureDataType, formatCaptureMeasurement } from '../utils/formatCapture';

const DEFAULT_PAGE_SIZE = 10;
const ROWS_PER_PAGE_OPTIONS = [10, 25, 50];
const PERCENT_SUFFIX = '%';

type DataCaptureRow = {
  readonly captureTime: AdaptiveDataTableValueCell<number>;
  readonly dataType: AdaptiveDataTableValueCell<string>;
  readonly place: AdaptiveDataTableValueCell<string>;
  readonly aggFps: AdaptiveDataTableValueCell<string>;
  readonly memoryUsage: AdaptiveDataTableValueCell<string>;
  readonly actions: AdaptiveDataTableValueCell<string>;
};

type DataCapturesTableProps = {
  readonly captures: readonly CaptureObject[];
  readonly universeId: number;
  readonly downloadingCaptureId?: string;
  readonly onDownload: (capture: CaptureObject) => void;
};

const textCell = (header: string, value: string): AdaptiveDataTableValueCell<string> => ({
  type: 'value',
  header,
  value,
  sortable: false,
});

/** The client session or server job a capture came from, at the time it was collected. */
const getDetailsPath = (universeId: number, capture: CaptureObject): string => {
  const timestampMs = capture.collectedAt.getTime();
  return capture.surface === CaptureSurface.Client
    ? creatorHub.dashboard.getClientSessionDetailsUrl(universeId, capture.sessionId, timestampMs)
    : creatorHub.dashboard.getObservabilityServerJobUrl(universeId, capture.jobId, timestampMs);
};

const getRowId = (row: DataCaptureRow): string => row.actions.value;

const DataCapturesTable: FC<DataCapturesTableProps> = ({
  captures,
  universeId,
  downloadingCaptureId,
  onDownload,
}) => {
  const router = useRouter();
  const { translate } = useTranslationWrapper(useTranslation());
  const labels = useDataCollectedLabels();
  const translationDependencies = useRAQIV2TranslationDependencies();
  const { places } = useObservabilityPlaceOptions(universeId > 0 ? universeId : undefined);
  const tableLabels = useCommonAdaptiveDataTableLabels({
    error: translate(translationKey('Message.RequestFailure', TranslationNamespace.Analytics)),
    emptyState: labels.emptyDescription,
  });
  const captureList = useMemo(() => [...captures], [captures]);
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
  } = useLocalPaginatedAdapter(captureList, DEFAULT_PAGE_SIZE);

  const detailsPathByCaptureId = useMemo(
    () =>
      new Map(
        paginatedData.map((capture) => [capture.captureId, getDetailsPath(universeId, capture)]),
      ),
    [paginatedData, universeId],
  );
  const getDetailsPathForRow = useCallback(
    (row: DataCaptureRow) => detailsPathByCaptureId.get(getRowId(row)),
    [detailsPathByCaptureId],
  );
  // The browser opens a row's link as is, so it carries the base path that `router.push` adds.
  const getRowHref = useCallback(
    (row: DataCaptureRow) => {
      const path = getDetailsPathForRow(row);
      return path === undefined ? undefined : `${router.basePath}${path}`;
    },
    [getDetailsPathForRow, router.basePath],
  );
  // The row is also a link to the same page, so Ctrl/Cmd-click and middle-click still open it in
  // a new tab; a plain click navigates client-side.
  const handleRowClick = useCallback(
    (row: DataCaptureRow) => {
      const path = getDetailsPathForRow(row);
      if (path !== undefined) {
        void router.push(path);
      }
    },
    [getDetailsPathForRow, router],
  );

  const rows = useMemo<DataCaptureRow[]>(
    () =>
      paginatedData.map((capture) => {
        const place = places[String(capture.placeId)];
        const aggFps =
          capture.surface === CaptureSurface.Client
            ? capture.clientMetadata?.aggFps
            : capture.serverMetadata?.aggFps;
        const memoryUsage =
          capture.surface === CaptureSurface.Client
            ? capture.clientMetadata?.memoryUsagePercentage
            : capture.serverMetadata?.memoryUsagePercentage;
        return {
          captureTime: {
            type: 'value',
            header: labels.captureTime,
            value: capture.collectedAt.getTime(),
            displayString: () =>
              formatMediumDateTime(capture.collectedAt, translationDependencies.locale),
            sortable: false,
          },
          dataType: textCell(labels.dataType, formatCaptureDataType(capture, labels)),
          place: textCell(
            labels.place,
            formatPlaceLabel(
              place?.placeName ?? null,
              capture.placeVersion,
              translationDependencies,
            ),
          ),
          aggFps: textCell(labels.aggFps, formatCaptureMeasurement(aggFps, '', labels.noData)),
          memoryUsage: textCell(
            labels.memoryUsageAtCapture,
            formatCaptureMeasurement(memoryUsage, PERCENT_SUFFIX, labels.noData),
          ),
          actions: {
            type: 'value',
            header: '',
            value: capture.captureId,
            sortable: false,
            renderContainer: () => (
              <div className='relative inline-flex items-center gap-small [z-index:1]'>
                <Button asChild size='Small' variant='Standard'>
                  <NextLink href={getDetailsPath(universeId, capture)}>{labels.view}</NextLink>
                </Button>
                <Button
                  size='Small'
                  variant='Standard'
                  isLoading={downloadingCaptureId === capture.captureId}
                  isDisabled={downloadingCaptureId === capture.captureId}
                  onClick={() => onDownload(capture)}>
                  {labels.download}
                </Button>
              </div>
            ),
          },
        };
      }),
    [
      downloadingCaptureId,
      labels,
      onDownload,
      paginatedData,
      places,
      translationDependencies,
      universeId,
    ],
  );

  const navigation = useMemo<AdaptiveDataTableNavigation>(
    () => ({
      mode: 'pagination',
      pageIndex: page,
      pageSize,
      totalRowCount: total,
      hasPreviousPage: hasPrevious,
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
      isError={false}
      isLoading={false}
      labels={tableLabels}
      navigation={navigation}
      onRowClick={handleRowClick}
      rows={rows}
    />
  );
};

export default withNamespaceSwitchedTranslation(DataCapturesTable, [
  TranslationNamespace.Analytics,
  TranslationNamespace.AnalyticsObservability,
  TranslationNamespace.Table,
]);
