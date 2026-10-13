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
import { ClientSessionDumpType, type ClientSessionDumpRange } from '../types/ClientSessionDump';
import { SessionDetailsSide } from '../types/SessionDetailsSide';
import { MILLISECONDS_PER_MINUTE } from '../utils/clientSessionFormatters';

// Just above the 150px `maxHeight` responsive rule, which would fold each dump range's tooltip into
// one shared tooltip, with room left over for the legend `ChartStyleMode.Normal` renders below.
const CHART_HEIGHT = 151;
const MILLISECONDS_PER_SECOND = 1000;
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
const DUMP_RANGE_COLORS: Record<ClientSessionDumpType, ChartColor> = {
  [ClientSessionDumpType.Microprofiler]: ChartColor.Orange,
  [ClientSessionDumpType.Memory]: ChartColor.Green,
};
const TIMELINE_X_AXIS_TYPE = { type: 'datetime', granularity: XAxisGranularity.Minute } as const;
const HIDDEN_Y_AXIS_CONFIGS = [{ visible: false }] satisfies YAxisConfig[];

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

// A dump type with no ranges stays out of the legend rather than announcing data it lacks.
const getDumpRangeBlocks = (
  dumpRanges: readonly ClientSessionDumpRange[],
  namesByType: Record<ClientSessionDumpType, string>,
): Array<HorizontalBlock<number>> =>
  Object.values(ClientSessionDumpType).flatMap((type) => {
    const dataPoints = dumpRanges
      .filter((range) => range.type === type)
      .map(({ startTime, endTime }): [number, number] => [startTime.getTime(), endTime.getTime()]);
    return dataPoints.length === 0
      ? []
      : [
          {
            id: `${type}-ranges`,
            name: namesByType[type],
            color: DUMP_RANGE_COLORS[type],
            dataPoints,
          },
        ];
  });

type ClientSessionTimelineProps = {
  readonly universeId: number | undefined;
  readonly sessionId: string | undefined;
  readonly side: SessionDetailsSide;
};

const ClientSessionTimeline: FC<ClientSessionTimelineProps> = ({ universeId, sessionId, side }) => {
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
  const {
    bounds: timelineBounds,
    openingTimestampMs,
    isError,
    isPending,
  } = useClientSessionTimelineBounds({ universeId, sessionId, side });
  // With nothing selected, the timeline opens where the session starts. On the Client side that is
  // also where the span starts, and everything that follows the timeline already opens there.
  // Anywhere else, such as the session's start partway through its server's span, is selected
  // outright so the cards below open on it too. A moment carried over from the other side that
  // falls outside this side's span moves to the nearest end of it.
  const selectedTimestampMs = selection?.timestampMs;
  const timelineStartMs = timelineBounds?.[0];
  const timelineEndMs = timelineBounds?.[1];
  useEffect(() => {
    if (timelineStartMs === undefined || timelineEndMs === undefined) {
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
  }, [openingTimestampMs, selectTimestamp, selectedTimestampMs, timelineEndMs, timelineStartMs]);
  const { data: clientDumpRanges } = useClientSessionDumpRanges({ universeId, sessionId });
  // Dumps are captured on the client, so the server's timeline has none to mark.
  const dumpRanges = side === SessionDetailsSide.Client ? clientDumpRanges : undefined;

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
  // `LineChart` requires these even though an empty chart has no points to describe.
  const tooltipFormatters = useMemo(
    () => ({
      formatSeriesKeyForPoint: ({ seriesName }: { seriesName: string }) => seriesName,
      formatSeriesValueForPoint: ({ y }: { y: number }) => y.toString(),
      formatXForPoint: (x: string | number) => scrubberTimeFormatter.format(Number(x)),
    }),
    [scrubberTimeFormatter],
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
  const memoryDumpAvailableLabel = tPendingTranslation(
    'Memory dump available',
    'Legend label for the stretches of a client session timeline a memory dump was captured over.',
    translationKey(
      'Label.ClientSessionTimelineMemoryDumpAvailable',
      TranslationNamespace.ServerManagement,
    ),
  );

  // Memoized rather than built inline in the JSX: a fresh object each render defeats `LineChart`'s
  // memo, and the chart would run a full `chart.update` for every value the scrubber emits.
  const timelineData = useMemo(
    () => ({
      series: TIMELINE_SERIES,
      // Each dump type gets its own track, so a memory dump captured during a MicroProfiler
      // range stays visible instead of hiding behind it.
      horizontalBlocks: {
        type: 'multi_tracks',
        blocks: getDumpRangeBlocks(dumpRanges ?? [], {
          [ClientSessionDumpType.Microprofiler]: microprofilerDumpAvailableLabel,
          [ClientSessionDumpType.Memory]: memoryDumpAvailableLabel,
        }),
      } satisfies HorizontalBlocks<number>,
    }),
    [dumpRanges, memoryDumpAvailableLabel, microprofilerDumpAvailableLabel],
  );

  let timeline: ReactNode;
  if (isError) {
    timeline = <p className='text-body-medium content-muted margin-none'>{timelineErrorLabel}</p>;
  } else if (isPending || !timelineBounds || !timelineTickPositions) {
    timeline = <EmptyChart height={CHART_HEIGHT} />;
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
        defaultValue={selectedTimestampMs ?? openingTimestampMs ?? timelineBounds[0]}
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
          height={CHART_HEIGHT}
          legendAlign='left'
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
