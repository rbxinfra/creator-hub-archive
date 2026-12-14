import { ChartColor } from '@rbx/analytics-ui';
import {
  RAQIV2Dimension,
  RAQIV2StartPlaceOverrideOutcome,
} from '@rbx/creator-analytics/configured';
import type {
  TimeSeriesInfo,
  Timestamp,
} from '@modules/charts-generic/charts/types/TimeSeriesTypes';
import { isValidEnumValue } from '@modules/miscellaneous/utils/enumUtils';
import { getRecordEntries } from '@modules/miscellaneous/utils/helperUtils';

/**
 * In legend order. Joins that started in the saved place or the new player start place, or had
 * neither to check, aren't fallbacks. A new player start place that can't be used is recorded
 * under the same reasons as a saved place.
 */
const FallbackColorByOutcome: Record<RAQIV2StartPlaceOverrideOutcome, ChartColor | null> = {
  [RAQIV2StartPlaceOverrideOutcome.Applied]: null,
  [RAQIV2StartPlaceOverrideOutcome.SameAsRequested]: null,
  [RAQIV2StartPlaceOverrideOutcome.DataStoreEntryNotFound]: null,
  [RAQIV2StartPlaceOverrideOutcome.NewPlayerPlaceApplied]: null,
  [RAQIV2StartPlaceOverrideOutcome.NewPlayerPlaceSameAsRequested]: null,
  [RAQIV2StartPlaceOverrideOutcome.ReturningPlayerNoSavedPlace]: null,
  [RAQIV2StartPlaceOverrideOutcome.DataStoreNotFound]: ChartColor.Blue,
  [RAQIV2StartPlaceOverrideOutcome.FieldMissing]: ChartColor.Purple,
  [RAQIV2StartPlaceOverrideOutcome.ValueParseFailure]: ChartColor.Yellow,
  [RAQIV2StartPlaceOverrideOutcome.PlaceNotInExperience]: ChartColor.Cyan,
  [RAQIV2StartPlaceOverrideOutcome.PlaceNotPublished]: ChartColor.Green,
  [RAQIV2StartPlaceOverrideOutcome.DataStoreError]: ChartColor.Red,
  [RAQIV2StartPlaceOverrideOutcome.PlaceCheckFailed]: ChartColor.Purple2,
};

/**
 * Results where the player couldn't start in their saved place or the new player start place, in
 * legend order.
 */
export const StartPlaceFallbackColors = getRecordEntries(FallbackColorByOutcome).flatMap(
  ([outcome, color]) => (color ? [{ outcome, color }] : []),
);

const StartPlaceColors = [
  ChartColor.Blue,
  ChartColor.Purple,
  ChartColor.Cyan,
  ChartColor.Yellow,
  ChartColor.Green,
  ChartColor.Red,
  ChartColor.Purple2,
  ChartColor.Orange,
  ChartColor.Blue2,
  ChartColor.Green2,
] as const;

export const OtherPlacesKey = 'other';

export type PlaceJoins = {
  key: string;
  name: string;
  joins: number;
  color: ChartColor;
};

export type FallbackJoins = {
  outcome: RAQIV2StartPlaceOverrideOutcome;
  color: ChartColor;
  dataPoints: Array<[Timestamp, number]>;
};

const sumSeries = ({ dataPoints }: TimeSeriesInfo): number =>
  dataPoints.reduce((sum, [, value]) => sum + (value ?? 0), 0);

const isBreakdownSeries = ({ isTotalSeries, isComparisonSeries }: TimeSeriesInfo) =>
  !isTotalSeries && !isComparisonSeries;

const getBreakdownValue = ({ breakdownValues }: TimeSeriesInfo, dimension: RAQIV2Dimension) =>
  breakdownValues.find((breakdownValue) => breakdownValue.dimension === dimension);

/**
 * Each place's joins over the whole period, most first. Past the number of place colors, the
 * smallest places add up into one row named `otherPlacesName`. A name that more than one row
 * would show gets the place ID, as other analytics charts name places.
 */
export const getJoinsByPlace = (
  series: readonly TimeSeriesInfo[],
  otherPlacesName: string,
): PlaceJoins[] => {
  const places = series
    .filter(isBreakdownSeries)
    .map((placeSeries) => {
      const place = getBreakdownValue(placeSeries, RAQIV2Dimension.Place);
      return {
        key: place?.value ?? placeSeries.name,
        name: place?.displayValue || place?.value || placeSeries.name,
        nameWithId: placeSeries.name,
        joins: sumSeries(placeSeries),
      };
    })
    .filter(({ joins }) => joins > 0)
    .sort((a, b) => b.joins - a.joins);

  const listedPlaces =
    places.length > StartPlaceColors.length ? places.slice(0, StartPlaceColors.length - 1) : places;
  const otherPlaces = places.slice(listedPlaces.length);
  const rows =
    otherPlaces.length > 0
      ? [
          ...listedPlaces,
          {
            key: OtherPlacesKey,
            name: otherPlacesName,
            nameWithId: otherPlacesName,
            joins: otherPlaces.reduce((sum, { joins }) => sum + joins, 0),
          },
        ]
      : listedPlaces;
  const rowCountByName = new Map<string, number>();
  rows.forEach(({ name }) => rowCountByName.set(name, (rowCountByName.get(name) ?? 0) + 1));
  return rows.map(({ nameWithId, ...row }, index) => ({
    ...row,
    name: (rowCountByName.get(row.name) ?? 0) > 1 ? nameWithId : row.name,
    color: StartPlaceColors[index],
  }));
};

/**
 * Each fallback result's joins at each of `timestamps`, along with the joins routed to the player's
 * saved place or the new player start place and the fallbacks among them over the whole period.
 * Like the fallback rate metric, joins with neither place to start in, and results this config
 * doesn't know, aren't counted.
 */
export const getRoutedPlaceFallbacks = (
  series: readonly TimeSeriesInfo[],
  timestamps: readonly Timestamp[],
): { reasons: FallbackJoins[]; joinsWithRoutedPlace: number; fallbacks: number } => {
  const joinsByOutcome = new Map<RAQIV2StartPlaceOverrideOutcome, Map<Timestamp, number>>();
  let joinsWithRoutedPlace = 0;
  let fallbacks = 0;
  series.filter(isBreakdownSeries).forEach((outcomeSeries) => {
    const outcome = getBreakdownValue(
      outcomeSeries,
      RAQIV2Dimension.StartPlaceOverrideOutcome,
    )?.value;
    if (
      !outcome ||
      !isValidEnumValue(RAQIV2StartPlaceOverrideOutcome, outcome) ||
      outcome === RAQIV2StartPlaceOverrideOutcome.DataStoreEntryNotFound ||
      outcome === RAQIV2StartPlaceOverrideOutcome.ReturningPlayerNoSavedPlace
    ) {
      return;
    }
    const outcomeJoins = sumSeries(outcomeSeries);
    joinsWithRoutedPlace += outcomeJoins;
    if (!FallbackColorByOutcome[outcome]) {
      return;
    }
    fallbacks += outcomeJoins;
    const joinsByTime = joinsByOutcome.get(outcome) ?? new Map<Timestamp, number>();
    outcomeSeries.dataPoints.forEach(([time, value]) => {
      joinsByTime.set(time, (joinsByTime.get(time) ?? 0) + (value ?? 0));
    });
    joinsByOutcome.set(outcome, joinsByTime);
  });

  const reasons = StartPlaceFallbackColors.map(({ outcome, color }) => {
    const joinsByTime = joinsByOutcome.get(outcome);
    return {
      outcome,
      color,
      dataPoints: timestamps.map((time): [Timestamp, number] => [
        time,
        joinsByTime?.get(time) ?? 0,
      ]),
    };
  });
  return { reasons, joinsWithRoutedPlace, fallbacks };
};
