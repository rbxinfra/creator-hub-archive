/* oxlint-disable typescript/no-deprecated -- Client Sessions explicitly opts into evaluating the experimental ChartWithTimelineScrubber. */

import type { FC, ReactNode } from 'react';
import { useCallback, useEffect, useMemo, useRef } from 'react';
import type {
  HorizontalBlock,
  HorizontalBlocks,
  SingleLineSeries,
  YAxisConfig,
} from '@rbx/analytics-ui';
import {
  ChartColor,
  ChartStyleMode,
  ChartWithTimelineScrubber,
  EmptyChart,
  LineChart,
  SeriesDataTypes,
  XAxisGranularity,
} from '@rbx/analytics-ui';
import { Locale, useLocalization, useTranslation } from '@rbx/intl';
import useTranslationWrapper from '@modules/analytics-translations/useTranslationWrapper';
import withNamespaceSwitchedTranslation from '@modules/analytics-translations/withNamespaceSwitchedTranslation';
import { translationKey } from '@modules/analytics-translations/wrapperFunctions';
import useComponentSize from '@modules/charts-generic/components/useComponentSize';
import { TranslationNamespace } from '@modules/miscellaneous/localization';
import {
  useClientSessionTimeline,
  useExternalClientSessionTimestamp,
} from '../context/ClientSessionTimelineContext';
import useClientSessionDumpRanges from '../hooks/useClientSessionDumpRanges';
import useClientSessionTimelineBounds from '../hooks/useClientSessionTimelineBounds';
import useServerJobCaptures from '../hooks/useServerJobCaptures';
import useServerJobTimelineBounds from '../hooks/useServerJobTimelineBounds';
import {
  ClientSessionDumpType,
  ClientSessionSceneAnalysisQuery,
  type ClientSessionDumpRange,
} from '../types/ClientSessionDump';
import { SessionDetailsSide } from '../types/SessionDetailsSide';
import { MILLISECONDS_PER_MINUTE, MILLISECONDS_PER_SECOND } from '../utils/clientSessionFormatters';

// Just above the 150px `maxHeight` responsive rule, which would fold each dump range's tooltip into
// one shared tooltip, with room left over for the legend `ChartStyleMode.Normal` renders below.
const CHART_MIN_HEIGHT_PX = 151;
// Reserved vertical space for the top time axis and bottom legend before adding per-track rows.
const CHART_CHROME_HEIGHT_PX = 100;
const TIMELINE_TRACK_HEIGHT_PX = 20;
// The axis is ruled in minutes; the scrubber snaps per second so a drag can land between ticks.
const TIMELINE_STEP_MS = MILLISECONDS_PER_SECOND;
// Wide enough for a localized time label such as "10:07 AM", with room to spare on either side.
const MINIMUM_TICK_SPACING_PX = 96;
// Each new width re-rules the axis, which costs the chart a full update, so a resize does it at
// most this often.
const RESIZE_THROTTLE_MS = 100;

// The timeline and session metadata drawer both use the creator's local clock.
export const TIMELINE_AXIS_TIME_FORMAT_OPTIONS: Intl.DateTimeFormatOptions = {
  hour: 'numeric',
  minute: '2-digit',
};
const TIMELINE_SCRUBBER_TIME_FORMAT_OPTIONS: Intl.DateTimeFormatOptions = {
  ...TIMELINE_AXIS_TIME_FORMAT_OPTIONS,
  second: '2-digit',
};

/**
 * A chart with no series at all has no axis extremes, which leaves Highcharts drawing neither the
 * axis line nor its labels and leaves the scrubber without pixel positions to place itself at. One
 * series carrying no points is what makes the axis render as an empty ruler, and it stays out of
 * the legend so the placeholder does not announce itself as data.
 */
const TIMELINE_PLACEHOLDER_SERIES: SingleLineSeries<number, number> = {
  id: 'session-timeline-placeholder',
  name: 'session-timeline-placeholder',
  dataPoints: [],
  type: SeriesDataTypes.Total,
  showInLegend: false,
};

const TIMELINE_SERIES = [TIMELINE_PLACEHOLDER_SERIES];
const MICROPROFILER_TRACK_COLOR = ChartColor.Orange;
// Distinct colors per Scene Analysis query (reserving Yellow for the scrubber and Orange for
// MicroProfiler) so `multi_tracks` gives each query its own non-overlapping lane.
const SCENE_ANALYSIS_QUERY_COLORS: Readonly<Record<ClientSessionSceneAnalysisQuery, ChartColor>> = {
  [ClientSessionSceneAnalysisQuery.AudioMemory]: ChartColor.Green,
  [ClientSessionSceneAnalysisQuery.ScriptMemory]: ChartColor.Blue,
  [ClientSessionSceneAnalysisQuery.AnimationMemory]: ChartColor.Purple,
  [ClientSessionSceneAnalysisQuery.InstanceComposition]: ChartColor.Cyan,
  [ClientSessionSceneAnalysisQuery.UnparentedInstances]: ChartColor.Red,
  [ClientSessionSceneAnalysisQuery.TriangleComposition]: ChartColor.Purple2,
};
const TIMELINE_X_AXIS_TYPE = { type: 'datetime', granularity: XAxisGranularity.Minute } as const;
const HIDDEN_Y_AXIS_CONFIGS = [{ visible: false }] satisfies YAxisConfig[];

export const getTimelineChartHeight = (trackCount: number): number =>
  Math.max(CHART_MIN_HEIGHT_PX, CHART_CHROME_HEIGHT_PX + trackCount * TIMELINE_TRACK_HEIGHT_PX);

/**
 * Ticks stay a whole number of minutes apart, widening past a single minute only as far as it
 * takes for every label to get `MINIMUM_TICK_SPACING_PX` of the axis's `widthPx`. Highcharts sizes
 * every label by the average tick spacing, so it would not catch two ticks closer than that.
 */
export const getTimelineTickPositions = (
  [start, end]: [number, number],
  widthPx: number,
): number[] => {
  const spanMs = end - start;
  const maximumIntervalCount = Math.max(1, Math.floor(widthPx / MINIMUM_TICK_SPACING_PX));
  const spanMinutes = Math.max(1, Math.ceil(spanMs / MILLISECONDS_PER_MINUTE));
  const intervalMs = Math.ceil(spanMinutes / maximumIntervalCount) * MILLISECONDS_PER_MINUTE;
  const minimumGapMs = widthPx > 0 ? (MINIMUM_TICK_SPACING_PX / widthPx) * spanMs : spanMs;
  const positions: number[] = [];
  for (let tick = start; tick < end; tick += intervalMs) {
    positions.push(tick);
  }

  // A session almost never ends on a whole interval, so stepping alone leaves the last stretch of
  // the ruler unmarked. Close it off at the real end instead, and drop the tick before it when the
  // two would sit closer than a label needs, since their labels would otherwise overlap.
  if (positions.length > 1 && end - (positions[positions.length - 1] ?? start) < minimumGapMs) {
    positions.pop();
  }
  positions.push(end);
  return positions;
};

export type ClientSessionTimelineBlockMeta = {
  readonly captureId: string;
  readonly sceneAnalysisQuery?: ClientSessionSceneAnalysisQuery;
};

const isTimelineBlockMeta = (value: unknown): value is ClientSessionTimelineBlockMeta =>
  typeof value === 'object' &&
  value !== null &&
  'captureId' in value &&
  typeof value.captureId === 'string';

const toBlockDataPoints = (ranges: readonly ClientSessionDumpRange[], bounds?: [number, number]) =>
  ranges
    .map((range) => {
      const start = bounds
        ? Math.max(range.startTime.getTime(), bounds[0])
        : range.startTime.getTime();
      const end = bounds ? Math.min(range.endTime.getTime(), bounds[1]) : range.endTime.getTime();
      return {
        start,
        end,
        custom: {
          captureId: range.captureId,
          ...(range.sceneAnalysisQuery !== undefined && {
            sceneAnalysisQuery: range.sceneAnalysisQuery,
          }),
        } satisfies ClientSessionTimelineBlockMeta,
      };
    })
    .filter(({ start, end }) => end > start);

/**
 * Builds one horizontal block track for MicroProfiler and one track per present Scene Analysis
 * query, each with its own color so same-timestamp Scene Analysis queries stack vertically in
 * separate clickable lanes. Categories with no ranges stay out of the legend and tracks.
 */
export const getDumpRangeBlocks = (
  dumpRanges: readonly ClientSessionDumpRange[],
  labels: {
    readonly microprofilerAvailable: string;
    readonly sceneAnalysisPrefix: string;
  },
  bounds?: [number, number],
): Array<HorizontalBlock<number, ClientSessionTimelineBlockMeta>> => {
  const blocks: Array<HorizontalBlock<number, ClientSessionTimelineBlockMeta>> = [];

  const microprofilerDataPoints = toBlockDataPoints(
    dumpRanges.filter((range) => range.type === ClientSessionDumpType.Microprofiler),
    bounds,
  );
  if (microprofilerDataPoints.length > 0) {
    blocks.push({
      id: `${ClientSessionDumpType.Microprofiler}-ranges`,
      name: labels.microprofilerAvailable,
      color: MICROPROFILER_TRACK_COLOR,
      dataPoints: microprofilerDataPoints,
    });
  }

  for (const query of Object.values(ClientSessionSceneAnalysisQuery)) {
    const queryDataPoints = toBlockDataPoints(
      dumpRanges.filter(
        (range) =>
          range.type === ClientSessionDumpType.Memory && range.sceneAnalysisQuery === query,
      ),
      bounds,
    );
    if (queryDataPoints.length > 0) {
      blocks.push({
        id: `sceneAnalysis-${query}-ranges`,
        name: `${labels.sceneAnalysisPrefix} - ${query}`,
        color: SCENE_ANALYSIS_QUERY_COLORS[query],
        dataPoints: queryDataPoints,
      });
    }
  }

  return blocks;
};

type ClientSessionTimelineProps = {
  readonly universeId: number | undefined;
  readonly sessionId?: string | undefined;
  readonly jobId?: string;
  readonly side?: SessionDetailsSide;
  /** Optional UTC Unix epoch ms from the URL (`?timestamp=`) to position the scrubber on load. */
  readonly initialTimestampMs?: number;
};

/**
 * Snaps a clicked block's `start` timestamp onto the scrubber's 1 s step grid (`min + k * step`)
 * using `Math.ceil` so the committed selection matches the scrubber's rounded position and remains
 * inside any capture range of at least `TIMELINE_STEP_MS`.
 */
export const snapBlockStartToTimelineStep = (
  start: number,
  timelineBounds: readonly [number, number] | undefined,
): number => {
  if (!timelineBounds) {
    return start;
  }
  const [min, max] = timelineBounds;
  const clampedStart = Math.min(Math.max(start, min), max);
  const stepped = Math.ceil((clampedStart - min) / TIMELINE_STEP_MS) * TIMELINE_STEP_MS + min;
  return Math.min(stepped, max);
};

const ClientSessionTimeline: FC<ClientSessionTimelineProps> = ({
  universeId,
  sessionId,
  jobId,
  side = SessionDetailsSide.Server,
  initialTimestampMs,
}) => {
  const isDirectServerJob = jobId !== undefined;
  const { locale } = useLocalization();
  const { selectTimestamp, selection } = useClientSessionTimeline();
  // Follow only the positions something else on the page set. Reading its own publications back
  // would fight the hand on the scrubber and re-animate it toward where it already is.
  const externalTimestampMs = useExternalClientSessionTimestamp('timeline');
  const handleValueChange = useCallback(
    (timestampMs: number) => {
      selectTimestamp({ phase: 'change', source: 'timeline', timestampMs });
    },
    [selectTimestamp],
  );
  const handleValueCommit = useCallback(
    (timestampMs: number) => {
      selectTimestamp({ phase: 'commit', source: 'timeline', timestampMs });
    },
    [selectTimestamp],
  );
  const { tPendingTranslation } = useTranslationWrapper(useTranslation());
  const clientTimelineBounds = useClientSessionTimelineBounds({
    universeId: isDirectServerJob ? undefined : universeId,
    sessionId: isDirectServerJob ? undefined : sessionId,
    side,
  });
  const serverTimelineBounds = useServerJobTimelineBounds({
    universeId: isDirectServerJob ? universeId : undefined,
    jobId,
  });
  const {
    bounds: timelineBounds,
    openingTimestampMs,
    isError,
    isPending,
  } = isDirectServerJob ? serverTimelineBounds : clientTimelineBounds;
  // With nothing selected, the timeline opens where the session starts. On the Client side that is
  // also where the span starts, and everything that follows the timeline already opens there.
  // Anywhere else, such as the session's start partway through its server's span, is selected
  // outright so the cards below open on it too. A moment carried over from the other side that
  // falls outside this side's span moves to the nearest end of it.
  const selectedTimestampMs = selection?.timestampMs;
  const timelineStartMs = timelineBounds?.[0];
  const timelineEndMs = timelineBounds?.[1];
  const appliedInitialTimestampRef = useRef<number | undefined>(undefined);
  const clampedInitialTimestampMs =
    initialTimestampMs !== undefined && timelineStartMs !== undefined && timelineEndMs !== undefined
      ? Math.min(Math.max(initialTimestampMs, timelineStartMs), timelineEndMs)
      : undefined;
  useEffect(() => {
    if (timelineStartMs === undefined || timelineEndMs === undefined) {
      return;
    }
    // Apply a URL `?timestamp=` once per distinct value only after the session span is known,
    // clamping into `[timelineStartMs, timelineEndMs]` so out-of-range user edits never leak
    // unclamped timestamps into the scrubber, logs table, or dump queries.
    if (
      clampedInitialTimestampMs !== undefined &&
      initialTimestampMs !== appliedInitialTimestampRef.current
    ) {
      appliedInitialTimestampRef.current = initialTimestampMs;
      selectTimestamp({ phase: 'commit', source: 'url', timestampMs: clampedInitialTimestampMs });
      return;
    }
    if (selectedTimestampMs === undefined) {
      if (openingTimestampMs !== undefined && openingTimestampMs !== timelineStartMs) {
        selectTimestamp({ phase: 'commit', source: 'timeline', timestampMs: openingTimestampMs });
      }
      return;
    }
    const timestampWithinSpanMs = Math.min(
      Math.max(selectedTimestampMs, timelineStartMs),
      timelineEndMs,
    );
    if (timestampWithinSpanMs !== selectedTimestampMs) {
      selectTimestamp({ phase: 'commit', source: 'timeline', timestampMs: timestampWithinSpanMs });
    }
  }, [
    clampedInitialTimestampMs,
    initialTimestampMs,
    openingTimestampMs,
    selectTimestamp,
    selectedTimestampMs,
    timelineEndMs,
    timelineStartMs,
  ]);
  const { data: clientDumpRanges } = useClientSessionDumpRanges({
    universeId: isDirectServerJob ? undefined : universeId,
    sessionId: isDirectServerJob ? undefined : sessionId,
  });
  const { data: serverDumpRanges } = useServerJobCaptures({
    universeId: isDirectServerJob ? universeId : undefined,
    jobId,
  });
  // Client session V2 marks client dumps on the Client side; the dedicated server session page
  // marks server dumps across the server's timeline.
  const dumpRanges = isDirectServerJob
    ? serverDumpRanges
    : side === SessionDetailsSide.Client
      ? clientDumpRanges
      : undefined;

  const containerRef = useRef<HTMLDivElement>(null);
  const { width: containerWidth } = useComponentSize(containerRef, RESIZE_THROTTLE_MS);
  const timelineTickPositions = useMemo(
    () => (timelineBounds ? getTimelineTickPositions(timelineBounds, containerWidth) : undefined),
    [containerWidth, timelineBounds],
  );

  const axisTimeFormatter = useMemo(
    () => new Intl.DateTimeFormat(locale ?? Locale.English, TIMELINE_AXIS_TIME_FORMAT_OPTIONS),
    [locale],
  );
  const scrubberTimeFormatter = useMemo(
    () => new Intl.DateTimeFormat(locale ?? Locale.English, TIMELINE_SCRUBBER_TIME_FORMAT_OPTIONS),
    [locale],
  );
  const formatTimelineValue = useCallback(
    (value: number) => scrubberTimeFormatter.format(value),
    [scrubberTimeFormatter],
  );
  const formatTimelineAxisValue = useCallback(
    ({ value }: { value: string | number }) => axisTimeFormatter.format(Number(value)),
    [axisTimeFormatter],
  );
  const timelinePositionLabel = tPendingTranslation(
    'Session timeline position',
    'Accessible label for the draggable time marker on the client session timeline.',
    translationKey('Label.ClientSessionTimelinePosition', TranslationNamespace.ServerManagement),
  );
  const timelineErrorLabel = tPendingTranslation(
    'Session timeline could not be loaded.',
    'Error shown when the metadata a client session timeline spans fails to load.',
    translationKey('Message.ClientSessionTimelineLoadError', TranslationNamespace.ServerManagement),
  );
  const microprofilerDumpAvailableLabel = tPendingTranslation(
    'MicroProfiler dump available',
    'Legend label for the stretches of a client session timeline a MicroProfiler dump was captured over.',
    translationKey(
      'Label.ClientSessionTimelineMicroprofilerDumpAvailable',
      TranslationNamespace.ServerManagement,
    ),
  );
  const sceneAnalysisPrefix = tPendingTranslation(
    'Scene analysis',
    'Prefix for a Scene Analysis capture track and tooltip on the client session timeline.',
    translationKey(
      'Label.ClientSessionTimelineSceneAnalysis',
      TranslationNamespace.ServerManagement,
    ),
  );

  const handleHorizontalBlockClick = useCallback(
    ({ custom, start }: { custom?: unknown; start: number }) => {
      const captureId = isTimelineBlockMeta(custom) ? custom.captureId : undefined;
      selectTimestamp({
        phase: 'commit',
        source: 'block',
        timestampMs: snapBlockStartToTimelineStep(start, timelineBounds),
        captureId,
      });
    },
    [selectTimestamp, timelineBounds],
  );

  // `LineChart` requires series formatters even though an empty chart has no line points.
  const tooltipFormatters = useMemo(
    () => ({
      formatSeriesKeyForPoint: ({ seriesName }: { seriesName: string }) => seriesName,
      formatSeriesValueForPoint: ({ y }: { y: number }) => y.toString(),
      formatXForPoint: (x: string | number) => scrubberTimeFormatter.format(Number(x)),
    }),
    [scrubberTimeFormatter],
  );

  const dumpRangeBlocks = useMemo(
    () =>
      getDumpRangeBlocks(
        dumpRanges ?? [],
        {
          microprofilerAvailable: microprofilerDumpAvailableLabel,
          sceneAnalysisPrefix,
        },
        timelineBounds,
      ),
    [dumpRanges, microprofilerDumpAvailableLabel, sceneAnalysisPrefix, timelineBounds],
  );
  const chartHeight = getTimelineChartHeight(dumpRangeBlocks.length);

  // Memoized rather than built inline in the JSX: a fresh object each render defeats `LineChart`'s
  // memo, and the chart would run a full `chart.update` for every value the scrubber emits.
  const timelineData = useMemo(
    () => ({
      series: TIMELINE_SERIES,
      // Each dump type / Scene Analysis query gets its own colored track so captures taken at the
      // same timestamp stack vertically and stay individually clickable.
      horizontalBlocks: {
        type: 'multi_tracks',
        blocks: dumpRangeBlocks,
      } satisfies HorizontalBlocks<number, ClientSessionTimelineBlockMeta>,
    }),
    [dumpRangeBlocks],
  );

  let timeline: ReactNode;
  if (isError) {
    timeline = <p className='text-body-medium content-muted margin-none'>{timelineErrorLabel}</p>;
  } else if (isPending || !timelineBounds || !timelineTickPositions) {
    timeline = <EmptyChart height={CHART_MIN_HEIGHT_PX} />;
  } else {
    timeline = (
      // Keyed by side so switching opens the scrubber afresh on the span it now describes, at the
      // moment carried over.
      // Only the chart remounts: the container below stays, so the axis keeps its measured width
      // instead of being ruled for no width for a frame.
      <ChartWithTimelineScrubber
        key={side}
        ariaLabel={timelinePositionLabel}
        // A session is read from its beginning, so the page describes the start of the session
        // until a reader moves somewhere else, or opens on the moment carried over from the other
        // side. Read only when the chart loads.
        defaultValue={
          selectedTimestampMs ??
          clampedInitialTimestampMs ??
          openingTimestampMs ??
          timelineBounds[0]
        }
        formatValue={formatTimelineValue}
        max={timelineBounds[1]}
        min={timelineBounds[0]}
        onValueChange={handleValueChange}
        onValueCommit={handleValueCommit}
        step={TIMELINE_STEP_MS}
        value={externalTimestampMs}>
        <LineChart
          chartStyleMode={ChartStyleMode.Normal}
          data={timelineData}
          height={chartHeight}
          legendAlign='left'
          onHorizontalBlockClick={handleHorizontalBlockClick}
          tooltipFormatters={tooltipFormatters}
          xAxisBounds={timelineBounds}
          xAxisFormatter={formatTimelineAxisValue}
          xAxisTickPositions={timelineTickPositions}
          xAxisType={TIMELINE_X_AXIS_TYPE}
          yAxisConfigs={HIDDEN_Y_AXIS_CONFIGS}
        />
      </ChartWithTimelineScrubber>
    );
  }

  // Stays mounted through loading so the axis width is already measured when the chart draws.
  return <div ref={containerRef}>{timeline}</div>;
};

export default withNamespaceSwitchedTranslation(ClientSessionTimeline, [
  TranslationNamespace.ServerManagement,
]);
