/* oxlint-disable typescript/no-deprecated -- Client Sessions explicitly opts into evaluating the experimental analytics-ui card container. */

import type { FC } from 'react';
import { useCallback, useMemo } from 'react';
import type {
  NonCategoricalSingleColumnSeries,
  SingleChartCardContainerProps,
  YAxisConfig,
} from '@rbx/analytics-ui';
import {
  ChartAbnormalStatus,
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
import { TranslationNamespace } from '@modules/miscellaneous/localization';
import { CARD_GRID_CARD_CONTENT_HEIGHT_PX } from '../card-grid/utils/cardGridLayout';
import useClientSessionMicroprofilerDump from '../hooks/useClientSessionMicroprofilerDump';
import { CLIENT_SESSION_MAX_FRAMES_PER_SECOND } from '../types/ClientSessionDump';
import { FRESH_DUMP_CLASS_NAME, STALE_DUMP_CLASS_NAME } from '../utils/clientSessionDumpStaleness';
import ClientSessionDumpLoadingIndicator from './ClientSessionDumpLoadingIndicator';

const NO_CHART_SUMMARIES: SingleChartCardContainerProps['chartSummarySpecs'] = [];
const LINEAR_X_AXIS_TYPE = { type: 'linear' } as const;
// Pinned to a full second of frames so seconds with fewer frames read as visibly sparser, with
// half a slot of padding so the first and last columns are not clipped.
const X_AXIS_BOUNDS: [number, number] = [0.5, CLIENT_SESSION_MAX_FRAMES_PER_SECOND + 0.5];

type ClientSessionMicroprofilerDumpChartProps = {
  readonly universeId: number | undefined;
  readonly sessionId: string | undefined;
  readonly titleLabel: string;
};

const ClientSessionMicroprofilerDumpChart: FC<ClientSessionMicroprofilerDumpChartProps> = ({
  universeId,
  sessionId,
  titleLabel,
}) => {
  const { tPendingTranslation } = useTranslationWrapper(useTranslation());
  const {
    data: frames,
    isAvailable,
    isError,
    isPending,
    isStale,
  } = useClientSessionMicroprofilerDump({
    universeId,
    sessionId,
  });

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

  const data = useMemo(
    () => ({
      series: [
        {
          id: 'frame-time',
          name: frameTimeLabel,
          color: ChartColor.Blue,
          type: SeriesDataTypes.Normal,
          dataPoints: (frames ?? []).map(
            ({ durationMilliseconds, frameNumber }) =>
              [frameNumber, durationMilliseconds] satisfies [number, number],
          ),
        },
      ] satisfies Array<NonCategoricalSingleColumnSeries<number, number>>,
    }),
    [frameTimeLabel, frames],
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
      headerActions={isStale ? <ClientSessionDumpLoadingIndicator /> : undefined}
      titleLabel={titleLabel}>
      <div aria-busy={isStale} className={isStale ? STALE_DUMP_CLASS_NAME : FRESH_DUMP_CLASS_NAME}>
        <ColumnChart
          chartStyleMode={ChartStyleMode.Normal}
          data={data}
          height={CARD_GRID_CARD_CONTENT_HEIGHT_PX}
          stacking={false}
          tooltipFormatters={tooltipFormatters}
          xAxisBounds={X_AXIS_BOUNDS}
          xAxisFormatter={formatXAxis}
          xAxisType={LINEAR_X_AXIS_TYPE}
          yAxisConfig={yAxisConfig}
        />
      </div>
    </SingleChartCardContainer>
  );
};

export default withNamespaceSwitchedTranslation(ClientSessionMicroprofilerDumpChart, [
  TranslationNamespace.ServerManagement,
]);
