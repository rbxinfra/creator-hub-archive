import type { FC } from 'react';
import { useCallback, useMemo } from 'react';
import type {
  ChartCardHeaderAction,
  NonCategoricalSingleColumnSeries,
  SingleChartCardContainerProps,
  YAxisConfig,
} from '@rbx/analytics-ui';
import {
  ChartAbnormalStatus,
  ChartCardHeaderActions,
  ChartColor,
  ChartStyleMode,
  ColumnChart,
  SeriesDataTypes,
  SingleChartCardContainer,
} from '@rbx/analytics-ui';
import { useTranslation } from '@rbx/intl';
import useTranslationWrapper from '@modules/analytics-translations/useTranslationWrapper';
import withNamespaceSwitchedTranslation from '@modules/analytics-translations/withNamespaceSwitchedTranslation';
import { translationKey } from '@modules/analytics-translations/wrapperFunctions';
import useSnackbarAlert from '@modules/miscellaneous/hooks/useSnackbarAlert';
import { TranslationNamespace } from '@modules/miscellaneous/localization';
import { CARD_GRID_CARD_CONTENT_HEIGHT_PX } from '../card-grid/utils/cardGridLayout';
import useClientSessionMicroprofilerDump from '../hooks/useClientSessionMicroprofilerDump';
import useDownloadClientSessionMicroprofilerCapture from '../hooks/useDownloadClientSessionMicroprofilerCapture';
import { getClientSessionMicroprofilerViewerUrl } from '../utils/clientSessionMicroprofilerCaptureFile';

const NO_CHART_SUMMARIES: SingleChartCardContainerProps['chartSummarySpecs'] = [];
const LINEAR_X_AXIS_TYPE = { type: 'linear' } as const;
const X_AXIS_HALF_SLOT_PADDING = 0.5;

type ClientSessionMicroprofilerDumpChartProps = {
  readonly universeId: number | undefined;
  readonly sessionId?: string | undefined;
  readonly jobId?: string;
  readonly titleLabel: string;
};

const ClientSessionMicroprofilerDumpChart: FC<ClientSessionMicroprofilerDumpChartProps> = ({
  universeId,
  sessionId,
  jobId,
  titleLabel,
}) => {
  const { tPendingTranslation, translate } = useTranslationWrapper(useTranslation());
  const showSnackbarMessage = useSnackbarAlert();
  const {
    data: frames,
    captureId,
    captureStartTimeMs,
    isAvailable,
    isError,
    isPending,
  } = useClientSessionMicroprofilerDump({
    universeId,
    sessionId,
    jobId,
  });
  const { mutate: downloadCapture, isPending: isDownloadingCapture } =
    useDownloadClientSessionMicroprofilerCapture({ universeId, sessionId, jobId });

  const frameTimeLabel = tPendingTranslation(
    'Frame time',
    'Series label for frame duration in a client session MicroProfiler dump.',
    translationKey('Label.ClientSessionFrameTime', TranslationNamespace.ServerManagement),
  );
  const notCapturedLabel = tPendingTranslation(
    'No MicroProfiler dump was captured during this second.',
    'Empty state for a client session MicroProfiler dump when the selected second falls outside every captured range.',
    translationKey(
      'Message.ClientSessionMicroprofilerNotCaptured',
      TranslationNamespace.ServerManagement,
    ),
  );
  const noFramesLabel = tPendingTranslation(
    'No frames were rendered during this second.',
    'Empty state for a client session MicroProfiler dump when the selected second has no frames.',
    translationKey(
      'Message.ClientSessionMicroprofilerNoFrames',
      TranslationNamespace.ServerManagement,
    ),
  );
  const loadErrorLabel = tPendingTranslation(
    'MicroProfiler dump could not be loaded.',
    'Error shown when a client session MicroProfiler dump fails to load.',
    translationKey(
      'Message.ClientSessionMicroprofilerLoadError',
      TranslationNamespace.ServerManagement,
    ),
  );

  const abnormalState = useMemo<SingleChartCardContainerProps['abnormalState']>(() => {
    if (isError) {
      return { status: ChartAbnormalStatus.Error, description: loadErrorLabel };
    }
    if (isPending) {
      return { status: ChartAbnormalStatus.Loading };
    }
    if (!isAvailable) {
      return { status: ChartAbnormalStatus.NoData, description: notCapturedLabel };
    }
    if (!frames?.length) {
      return { status: ChartAbnormalStatus.NoData, description: noFramesLabel };
    }
    return undefined;
  }, [frames, isAvailable, isError, isPending, loadErrorLabel, noFramesLabel, notCapturedLabel]);

  const moreOptionsLabel = translate(
    translationKey('Action.ExploreMode.MoreOptions', TranslationNamespace.Analytics),
  );
  const viewCaptureLabel = translate(
    translationKey('Action.ViewDataCapture', TranslationNamespace.AnalyticsObservability),
  );
  const downloadCaptureLabel = translate(
    translationKey('Action.DownloadDataCapture', TranslationNamespace.AnalyticsObservability),
  );
  const downloadErrorLabel = translate(
    translationKey(
      'Description.DataCaptureDownloadFailed',
      TranslationNamespace.AnalyticsObservability,
    ),
  );

  const viewerUrl = useMemo(
    () => getClientSessionMicroprofilerViewerUrl({ universeId, captureId }),
    [captureId, universeId],
  );
  const isActionDisabled = abnormalState !== undefined || viewerUrl === undefined;

  const handleDownloadCapture = useCallback(() => {
    if (!captureId) {
      return;
    }
    downloadCapture(
      { captureId, captureStartTimeMs },
      {
        onError: () => {
          showSnackbarMessage('error', downloadErrorLabel);
        },
      },
    );
  }, [captureId, captureStartTimeMs, downloadCapture, downloadErrorLabel, showSnackbarMessage]);

  const headerActionItems = useMemo<readonly ChartCardHeaderAction[]>(
    () => [
      {
        id: 'view-microprofiler',
        kind: 'link',
        label: viewCaptureLabel,
        href: viewerUrl ?? '',
        target: '_blank',
        rel: 'noopener noreferrer',
        disabled: isActionDisabled,
      },
      {
        id: 'microprofiler-more-options',
        kind: 'menu',
        label: moreOptionsLabel,
        disabled: isActionDisabled,
        items: [
          {
            id: 'download-microprofiler',
            kind: 'button',
            label: downloadCaptureLabel,
            onClick: handleDownloadCapture,
            disabled: isDownloadingCapture,
          },
        ],
      },
    ],
    [
      downloadCaptureLabel,
      handleDownloadCapture,
      isActionDisabled,
      isDownloadingCapture,
      moreOptionsLabel,
      viewCaptureLabel,
      viewerUrl,
    ],
  );

  const data = useMemo(
    () => ({
      series: [
        {
          id: 'frame-time',
          name: frameTimeLabel,
          color: ChartColor.Blue,
          type: SeriesDataTypes.Normal,
          dataPoints: (frames ?? []).map(
            ({ cpuMilliseconds, frameNumber }) =>
              [frameNumber, cpuMilliseconds] satisfies [number, number],
          ),
        },
      ] satisfies Array<NonCategoricalSingleColumnSeries<number, number>>,
    }),
    [frameTimeLabel, frames],
  );

  // Pad both ends by half a slot so the first and last bars are not clipped, across any capture
  // length (1–256 frames).
  const xAxisBounds = useMemo<[number, number] | undefined>(
    () =>
      frames?.length
        ? [X_AXIS_HALF_SLOT_PADDING, frames.length + X_AXIS_HALF_SLOT_PADDING]
        : undefined,
    [frames],
  );

  // The axis is padded by half a frame, so only whole frame numbers get a label.
  const formatXAxis = useCallback(
    ({ value }: { value: string | number }) =>
      typeof value === 'number' && !Number.isInteger(value) ? '' : String(value),
    [],
  );
  const yAxisConfig = useMemo<YAxisConfig>(
    () => ({ yAxisFormatter: ({ value }) => `${String(value)} ms` }),
    [],
  );
  const tooltipFormatters = useMemo(
    () => ({
      formatSeriesKeyForPoint: ({ seriesName }: { seriesName: string }) => seriesName,
      formatSeriesValueForPoint: ({ y }: { y: number }) => `${y.toFixed(2)} ms`,
      formatXForPoint: (x: string | number) =>
        tPendingTranslation(
          'Frame {frameNumber}',
          'Tooltip heading for a numbered frame within one second of a client session MicroProfiler dump.',
          translationKey('Label.ClientSessionFrameNumber', TranslationNamespace.ServerManagement),
          { frameNumber: String(x) },
        ),
    }),
    [tPendingTranslation],
  );

  return (
    <SingleChartCardContainer
      abnormalState={abnormalState}
      chartSummarySpecs={NO_CHART_SUMMARIES}
      headerActions={<ChartCardHeaderActions actions={headerActionItems} />}
      titleLabel={titleLabel}>
      <ColumnChart
        chartStyleMode={ChartStyleMode.Normal}
        data={data}
        height={CARD_GRID_CARD_CONTENT_HEIGHT_PX}
        stacking={false}
        tooltipFormatters={tooltipFormatters}
        xAxisBounds={xAxisBounds}
        xAxisFormatter={formatXAxis}
        xAxisType={LINEAR_X_AXIS_TYPE}
        yAxisConfig={yAxisConfig}
      />
    </SingleChartCardContainer>
  );
};

export default withNamespaceSwitchedTranslation(ClientSessionMicroprofilerDumpChart, [
  TranslationNamespace.Analytics,
  TranslationNamespace.AnalyticsObservability,
  TranslationNamespace.ServerManagement,
]);
