import { useCallback, useMemo, type FC } from 'react';
import { Chip, Snackbar } from '@rbx/foundation-ui';
import { useTranslation } from '@rbx/intl';
import useTranslationWrapper from '@modules/analytics-translations/useTranslationWrapper';
import { translationKey } from '@modules/analytics-translations/wrapperFunctions';
import { EmptyState, PageLoading } from '@modules/miscellaneous/components';
import FailureView from '@modules/miscellaneous/components/FailureView/FailureView';
import { TranslationNamespace } from '@modules/miscellaneous/localization';
import ObservabilityInsightMockCard from '@modules/universe-observability/components/ObservabilityInsightMockCard';
import SessionBrowserTimeRangeControl from '@modules/universe-observability/components/SessionBrowserTimeRangeControl';
import { DateRangePreset } from '@modules/universe-observability/types/Filters';
import { useGetDataCaptureRequests } from '../hooks/useDataCaptureClientRequests';
import useDataCaptures from '../hooks/useDataCaptures';
import useDataCollectedFilters from '../hooks/useDataCollectedFilters';
import useDataCollectedLabels from '../hooks/useDataCollectedLabels';
import useDownloadCapture from '../hooks/useDownloadCapture';
import { dataCaptureSurfaceForConfig } from '../types/dataCaptureConfig';
import { earliestCaptureQueryTime, isSupportedCaptureDateRange } from '../types/dataCaptureFilters';
import { DataCaptureSurface } from '../types/dataCaptureRequestFormValues';
import DataCapturesTable from './DataCapturesTable';
import DataCollectedFilterChips from './DataCollectedFilterChips';
import DataCollectedFilterDrawer from './DataCollectedFilterDrawer';

const SURFACES = [DataCaptureSurface.Client, DataCaptureSurface.Server] as const;

const TIME_RANGE_PRESETS = [
  DateRangePreset.Last1Hour,
  DateRangePreset.Last1Day,
  DateRangePreset.Last7Days,
] as const;

type DataCollectedTabProps = {
  universeId: number;
};

const DataCollectedTab: FC<DataCollectedTabProps> = ({ universeId }) => {
  const { translate } = useTranslationWrapper(useTranslation());
  const labels = useDataCollectedLabels();
  const {
    dateRange,
    filters,
    isUrlReady,
    requestKey,
    surface,
    clearRequestKey,
    updateDateRange,
    updateFilters,
    updateSurface,
  } = useDataCollectedFilters();
  const requests = useGetDataCaptureRequests(universeId);
  const linkedRequest =
    requestKey === undefined
      ? undefined
      : requests.data?.find((requestRow) => requestRow.key === requestKey);
  const activeSurface =
    linkedRequest === undefined ? surface : dataCaptureSurfaceForConfig(linkedRequest.config);
  const isLinkedRequestPending =
    requestKey !== undefined && linkedRequest === undefined && requests.isLoading;
  // A failed refetch keeps the cached list, so only a list that never loaded counts as failed.
  const isLinkedRequestFailed =
    requestKey !== undefined && requests.isError && linkedRequest === undefined;
  const isLinkedRequestMissing =
    requestKey !== undefined && requests.isSuccess && linkedRequest === undefined;
  const isLinkedRequestKnown = !isLinkedRequestFailed && !isLinkedRequestMissing;
  const earliestCaptureTime = useMemo(() => earliestCaptureQueryTime(), []);
  const capturesQuery = useMemo(
    () => ({
      surface: activeSurface,
      filters,
      dateRange,
      captureRequestKey: requestKey,
    }),
    [activeSurface, dateRange, filters, requestKey],
  );
  const captures = useDataCaptures(
    universeId,
    capturesQuery,
    isUrlReady && !isLinkedRequestPending && isLinkedRequestKnown,
  );
  const { data, isError, isPending, refetch } = captures;
  const {
    mutate: downloadCapture,
    variables: downloadingCapture,
    isPending: isDownloading,
    isError: isDownloadError,
    reset: resetDownload,
  } = useDownloadCapture(universeId);
  const closeDownloadError = useCallback(() => resetDownload(), [resetDownload]);
  const chipLabels = {
    [DataCaptureSurface.Client]: labels.clientChip,
    [DataCaptureSurface.Server]: labels.serverChip,
  } as const;
  const reloadCaptures = useCallback(() => {
    void refetch();
  }, [refetch]);
  const { refetch: refetchRequests } = requests;
  const reloadRequests = useCallback(() => {
    void refetchRequests();
  }, [refetchRequests]);
  const handleDateRangeChange = useCallback(
    (nextDateRange: typeof dateRange) => {
      if (!isSupportedCaptureDateRange(nextDateRange)) {
        return;
      }
      updateDateRange(nextDateRange, activeSurface);
    },
    [activeSurface, updateDateRange],
  );
  const handleClearRequestKey = useCallback(() => {
    clearRequestKey(activeSurface);
  }, [activeSurface, clearRequestKey]);
  const handleFiltersChange = useCallback(
    (nextFilters: typeof filters) => {
      updateFilters(nextFilters, activeSurface);
    },
    [activeSurface, updateFilters],
  );

  return (
    <div className='flex flex-col gap-medium padding-top-small'>
      {isDownloadError ? (
        <Snackbar title={labels.downloadError} shouldAutoDismiss onClose={closeDownloadError} />
      ) : null}
      <ObservabilityInsightMockCard universeId={universeId} />
      <div className='flex gap-medium' aria-label={labels.surfaceGroup}>
        {SURFACES.map((option) => (
          <Chip
            key={option}
            text={chipLabels[option]}
            size='Large'
            isChecked={isLinkedRequestKnown && activeSurface === option}
            onCheckedChange={(isChecked) => {
              if (isChecked) {
                updateSurface(option);
              }
            }}
          />
        ))}
      </div>
      {isUrlReady && isLinkedRequestKnown ? (
        <>
          <div className='flex flex-col gap-medium width-full large:flex-row large:items-end'>
            <SessionBrowserTimeRangeControl
              allowEqualEndpoints={false}
              minDateTime={earliestCaptureTime}
              value={dateRange}
              onChange={handleDateRangeChange}
              presetOptions={TIME_RANGE_PRESETS}
            />
            <DataCollectedFilterDrawer
              universeId={universeId}
              surface={activeSurface}
              filters={filters}
              onApply={handleFiltersChange}
            />
          </div>
          <DataCollectedFilterChips
            universeId={universeId}
            surface={activeSurface}
            filters={filters}
            requestKey={requestKey}
            onChange={handleFiltersChange}
            onClearRequestKey={handleClearRequestKey}
          />
        </>
      ) : null}
      {isLinkedRequestFailed ? (
        <FailureView
          title={translate(translationKey('Heading.FailedToLoadPage', TranslationNamespace.Error))}
          message={translate(
            translationKey('Message.FailedToLoadPage', TranslationNamespace.Error),
          )}
          buttonText={translate(
            translationKey('Action.FailedToLoadPage', TranslationNamespace.Error),
          )}
          onReload={reloadRequests}
        />
      ) : null}
      {isLinkedRequestMissing ? (
        <EmptyState
          title={labels.missingRequestTitle}
          description={labels.missingRequestDescription}
          illustration='notifications'
        />
      ) : null}
      {isLinkedRequestKnown && isPending ? <PageLoading /> : null}
      {isLinkedRequestKnown && isError ? (
        <FailureView
          title={translate(translationKey('Heading.FailedToLoadPage', TranslationNamespace.Error))}
          message={translate(
            translationKey('Message.FailedToLoadPage', TranslationNamespace.Error),
          )}
          buttonText={translate(
            translationKey('Action.FailedToLoadPage', TranslationNamespace.Error),
          )}
          onReload={reloadCaptures}
        />
      ) : null}
      {isLinkedRequestKnown && !isPending && !isError && (data?.length ?? 0) === 0 ? (
        <EmptyState
          title={labels.emptyTitle}
          description={labels.emptyDescription}
          illustration='notifications'
        />
      ) : null}
      {isLinkedRequestKnown && !isPending && !isError && (data?.length ?? 0) > 0 ? (
        <DataCapturesTable
          universeId={universeId}
          captures={data ?? []}
          downloadingCaptureId={isDownloading ? downloadingCapture?.captureId : undefined}
          onDownload={downloadCapture}
        />
      ) : null}
    </div>
  );
};

export default DataCollectedTab;
