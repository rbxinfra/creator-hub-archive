/* oxlint-disable typescript/no-deprecated -- Data collected explicitly opts into evaluating the experimental AdaptiveDataTable. */

import { useMemo, type FC } from 'react';
import NextLink from 'next/link';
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
import {
  DataCaptureSurface,
  type DataCaptureSurface as DataCaptureSurfaceValue,
} from '../types/dataCaptureRequestFormValues';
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
  readonly view: AdaptiveDataTableValueCell<string>;
};

type DataCapturesTableProps = {
  readonly captures: readonly CaptureObject[];
  readonly surface: DataCaptureSurfaceValue;
  readonly universeId: number;
};

const textCell = (header: string, value: string): AdaptiveDataTableValueCell<string> => ({
  type: 'value',
  header,
  value,
  sortable: false,
});

const detailHref = (
  universeId: number,
  surface: DataCaptureSurfaceValue,
  capture: CaptureObject,
): string | undefined => {
  if (surface === DataCaptureSurface.Client && capture.sessionId !== undefined) {
    return creatorHub.dashboard.getClientSessionDetailsUrl(universeId, capture.sessionId);
  }
  if (
    surface === DataCaptureSurface.Server &&
    capture.surface === CaptureSurface.Server &&
    capture.jobId !== undefined
  ) {
    return creatorHub.dashboard.getServerManagementDetailsUrl(
      universeId,
      String(capture.placeId),
      capture.jobId,
      true,
    );
  }
  return undefined;
};

const getRowId = (row: DataCaptureRow): string => row.view.value;

const DataCapturesTable: FC<DataCapturesTableProps> = ({ captures, surface, universeId }) => {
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

  const rows = useMemo<DataCaptureRow[]>(
    () =>
      paginatedData.map((capture) => {
        const place = places[String(capture.placeId)];
        const href = detailHref(universeId, surface, capture);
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
          view: {
            type: 'value',
            header: '',
            value: capture.captureId,
            sortable: false,
            renderContainer: () =>
              href === undefined ? (
                labels.noData
              ) : (
                <Button asChild size='Small' variant='Standard'>
                  <NextLink href={href}>{labels.view}</NextLink>
                </Button>
              ),
          },
        };
      }),
    [labels, paginatedData, places, surface, translationDependencies, universeId],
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
      getRowId={getRowId}
      isError={false}
      isLoading={false}
      labels={tableLabels}
      navigation={navigation}
      rows={rows}
    />
  );
};

export default withNamespaceSwitchedTranslation(DataCapturesTable, [
  TranslationNamespace.Analytics,
  TranslationNamespace.AnalyticsObservability,
  TranslationNamespace.Table,
]);
