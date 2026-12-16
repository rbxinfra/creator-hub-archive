'use memo';

import { useMemo } from 'react';
import { useRouter } from 'next/router';
import { ChartCardHeaderActions, type ChartCardHeaderAction } from '@rbx/analytics-ui';
import { useAnalyticsHost, type CoreChartActionsProps } from '@rbx/creator-analytics/core';
import {
  brandPretranslatedText,
  translationKey,
} from '@modules/analytics-translations/wrapperFunctions';
import DurationChartExporter from '@modules/charts-generic/charts/exporters/DurationChartExporter';
import TimeSeriesChartExporter from '@modules/charts-generic/charts/exporters/TimeSeriesChartExporter';
import { ChartType } from '@modules/charts-generic/charts/types/ChartTypes';
import { DurationBucketType } from '@modules/charts-generic/charts/types/DurationSplineChartTypes';
import AnalyticsQueryParams from '@modules/charts-generic/enums/AnalyticsQueryParams';
import { TranslationNamespace } from '@modules/miscellaneous/localization';
import { isValidEnumValue } from '@modules/miscellaneous/utils/enumUtils';
import RAQIV2PredefinedChartKey from '../../constants/RAQIV2PredefinedChartKey';
import {
  getChartNavigationParams,
  getReferrerQueryParams,
  getTimeRangeQueryParamsFromTimeSpec,
} from '../../exploreMode/chartNavigationParams';
import useExploreLink from '../../exploreMode/useExploreLink';
import useChartOverflowMenu from '../../hooks/useChartOverflowMenu';
import useRAQIV2TranslationDependencies from '../../hooks/useRAQIV2TranslationDependencies';
import { useChartDownloadMenuAction, useViewSourceQueryHeaderAction } from './useChartDataActions';

const exploreTypes: Partial<Record<CoreChartActionsProps['chartType'], ChartType>> = {
  Spline: ChartType.Spline,
  Area: ChartType.Area,
  StackedColumn: ChartType.Column,
  HorizontalBar: ChartType.Bar,
  Pie: ChartType.Pie,
  DurationSpline: ChartType.DurationSpline,
  DurationArea: ChartType.DurationArea,
};

const durationTypes = {
  seconds: DurationBucketType.SecondsSinceStart,
  minuteRange: DurationBucketType.ServerMemoryAge,
  days: DurationBucketType.CohortDay,
} satisfies Record<NonNullable<CoreChartActionsProps['durationBucketKind']>, DurationBucketType>;

/** Use the active series and resolved query; never look up the configured chart preset. */
export default function UniverseSduiChartActions({
  resource,
  metricMeta,
  dimensionMetaById,
  chartType,
  chartKey,
  title,
  timeSpec,
  granularity,
  breakdown,
  filter,
  limit,
  enabledAnnotationIds,
  series,
  durationBucketKind,
  isDownloadDisabled,
}: CoreChartActionsProps) {
  const { asPath } = useRouter();
  const { translate } = useRAQIV2TranslationDependencies();
  const host = useAnalyticsHost();
  const metricLabel = brandPretranslatedText(host.translate(metricMeta.localizedName));
  const spec = useMemo(
    () => ({
      metric: metricMeta.id,
      resource,
      timeSpec,
      granularity,
      breakdown,
      filter,
      limit,
    }),
    [metricMeta.id, resource, timeSpec, granularity, breakdown, filter, limit],
  );
  const params = useMemo(() => {
    const type = exploreTypes[chartType];
    if (!type || !chartKey || !isValidEnumValue(RAQIV2PredefinedChartKey, chartKey)) {
      return null;
    }
    return {
      ...getChartNavigationParams(spec),
      ...getTimeRangeQueryParamsFromTimeSpec(spec.timeSpec),
      ...getReferrerQueryParams({ asPath }),
      [AnalyticsQueryParams.Preset]: chartKey,
      [AnalyticsQueryParams.ChartType]: type,
      [AnalyticsQueryParams.FilterAnnotation]: enabledAnnotationIds && [...enabledAnnotationIds],
    };
  }, [asPath, chartKey, chartType, enabledAnnotationIds, spec]);
  const explore = useExploreLink(params);
  const exporter = useMemo(() => {
    const unit = { display: metricLabel };
    if (durationBucketKind) {
      return new DurationChartExporter(
        metricLabel,
        { unit, series, bucketType: durationTypes[durationBucketKind] },
        translate,
        timeSpec,
        [
          translate(translationKey('Label.ExperienceID', TranslationNamespace.Analytics)),
          String(resource.id),
        ],
      );
    }
    const timestamps = series[0]?.dataPoints.map(([timestamp]) => timestamp) ?? [];
    const labels = breakdown.map((id) => dimensionMetaById[id]?.name);
    const breakdownHeader =
      labels.length && labels.every((label) => label !== undefined)
        ? brandPretranslatedText(labels.map((label) => host.translate(label)).join(', '))
        : undefined;
    return new TimeSeriesChartExporter(
      metricLabel,
      { unit, series, timestamps, breakdownHeader },
      translate,
      title,
    );
  }, [
    breakdown,
    dimensionMetaById,
    durationBucketKind,
    host,
    metricLabel,
    resource.id,
    series,
    timeSpec,
    title,
    translate,
  ]);
  const download = useChartDownloadMenuAction({
    kpiType: metricLabel,
    exporter,
    disabled: isDownloadDisabled || exporter.hasEmptyData,
  });
  const source = useViewSourceQueryHeaderAction(spec);
  const items = useMemo(() => [download, source], [download, source]);
  const menu = useChartOverflowMenu({ actions: items });
  const actions = useMemo(() => {
    const result: ChartCardHeaderAction[] = [];
    if (explore) {
      result.push({ id: 'explore', kind: 'link', ...explore, testId: 'chart-explore-button' });
    }
    if (menu) {
      result.push(menu);
    }
    return result;
  }, [explore, menu]);
  return <ChartCardHeaderActions actions={actions} />;
}
