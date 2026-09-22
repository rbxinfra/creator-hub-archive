/* oxlint-disable typescript/no-deprecated -- Client Sessions explicitly opts into evaluating the experimental ChartWithTimelineScrubber. */

import type { FC } from 'react';
import { useCallback, useMemo } from 'react';
import type { SingleLineSeries, YAxisConfig } from '@rbx/analytics-ui';
import {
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
import { TranslationNamespace } from '@modules/miscellaneous/localization';
import {
  useClientSessionTimeline,
  useExternalClientSessionTimestamp,
} from '../context/ClientSessionTimelineContext';
import useClientSessionMetadata from '../hooks/useClientSessionMetadata';
import { MILLISECONDS_PER_MINUTE } from '../utils/clientSessionFormatters';

const CHART_HEIGHT = 100;
const MILLISECONDS_PER_SECOND = 1000;
// The axis is ruled in minutes; the scrubber snaps per second so a drag can land between ticks.
const TIMELINE_STEP_MS = MILLISECONDS_PER_SECOND;
// A session that just started has no span to scrub over yet, and an axis whose ends meet leaves
// the scrubber without anywhere to travel.
const MINIMUM_TIMELINE_SPAN_MS = MILLISECONDS_PER_MINUTE;
// Ticks stay a whole number of minutes apart, widening past a single minute only so that a long
// session does not rule its axis into hundreds of labels.
const MAXIMUM_TICK_COUNT = 16;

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

// Hoisted rather than inlined in the JSX: a fresh object each render defeats `LineChart`'s memo,
// and the chart would run a full `chart.update` for every value the scrubber emits.
const TIMELINE_DATA = { series: [TIMELINE_PLACEHOLDER_SERIES] };
const TIMELINE_X_AXIS_TYPE = { type: 'datetime', granularity: XAxisGranularity.Minute } as const;
const HIDDEN_Y_AXIS_CONFIGS = [{ visible: false }] satisfies YAxisConfig[];

const getTimelineTickPositions = ([start, end]: [number, number]): number[] => {
  const spanMinutes = Math.max(1, Math.ceil((end - start) / MILLISECONDS_PER_MINUTE));
  const intervalMs = Math.ceil(spanMinutes / (MAXIMUM_TICK_COUNT - 1)) * MILLISECONDS_PER_MINUTE;
  const positions: number[] = [];
  for (let tick = start; tick < end; tick += intervalMs) {
    positions.push(tick);
  }

  // A session almost never ends on a whole interval, so stepping alone leaves the last stretch of
  // the ruler unmarked. Close it off at the real end instead, and drop the tick before it when the
  // remainder is only a sliver, since those two labels would otherwise sit on top of each other.
  if (end - (positions[positions.length - 1] ?? start) <= intervalMs / 2) {
    positions.pop();
  }
  positions.push(end);
  return positions;
};

type ClientSessionTimelineProps = {
  readonly universeId: number | undefined;
  readonly sessionId: string | undefined;
};

const ClientSessionTimeline: FC<ClientSessionTimelineProps> = ({ universeId, sessionId }) => {
  const { locale } = useLocalization();
  const { selectTimestamp } = useClientSessionTimeline();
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
    data: metadata,
    dataUpdatedAt,
    isError,
    isPending,
  } = useClientSessionMetadata({ universeId, sessionId });

  const timelineBounds = useMemo<[number, number] | undefined>(() => {
    if (!metadata) {
      return undefined;
    }

    const start = metadata.startedTime.getTime();
    // A session still in progress reports no duration, so its timeline runs up to the moment the
    // metadata was read. Reading the clock during render would instead move the axis on every
    // re-render, and each move costs the chart a full `chart.update`.
    const end =
      metadata.durationMilliseconds == null ? dataUpdatedAt : start + metadata.durationMilliseconds;
    return [start, Math.max(end, start + MINIMUM_TIMELINE_SPAN_MS)];
  }, [dataUpdatedAt, metadata]);
  const timelineTickPositions = useMemo(
    () => (timelineBounds ? getTimelineTickPositions(timelineBounds) : undefined),
    [timelineBounds],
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

  if (isError) {
    return <p className='text-body-medium content-muted margin-none'>{timelineErrorLabel}</p>;
  }

  if (isPending || !timelineBounds || !timelineTickPositions) {
    return <EmptyChart height={CHART_HEIGHT} />;
  }

  return (
    <ChartWithTimelineScrubber
      ariaLabel={timelinePositionLabel}
      // A session is read from its beginning, and the logs table below opens on its oldest row,
      // so the page describes the start of the session until a reader moves somewhere else.
      defaultValue={timelineBounds[0]}
      formatValue={formatTimelineValue}
      max={timelineBounds[1]}
      min={timelineBounds[0]}
      onValueChange={handleValueChange}
      onValueCommit={handleValueCommit}
      step={TIMELINE_STEP_MS}
      value={externalTimestampMs}>
      <LineChart
        chartStyleMode={ChartStyleMode.Normal}
        data={TIMELINE_DATA}
        height={CHART_HEIGHT}
        tooltipFormatters={tooltipFormatters}
        xAxisBounds={timelineBounds}
        xAxisFormatter={formatTimelineAxisValue}
        xAxisTickPositions={timelineTickPositions}
        xAxisType={TIMELINE_X_AXIS_TYPE}
        yAxisConfigs={HIDDEN_Y_AXIS_CONFIGS}
      />
    </ChartWithTimelineScrubber>
  );
};

export default withNamespaceSwitchedTranslation(ClientSessionTimeline, [
  TranslationNamespace.ServerManagement,
]);
