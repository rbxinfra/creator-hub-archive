import React, { type FC, useMemo } from 'react';
import {
  ChartAbnormalStatus,
  ChartStyleMode,
  SingleChartCardContainer,
  type SingleChartCardContainerProps,
} from '@rbx/analytics-ui';
import { useOptionalAnalyticsHost } from '../host/AnalyticsHostProvider';
import { ANALYTICS_TRANSLATION_NAMESPACE } from '../types/metadata';

export const CoreChartPlaceholderState = {
  Loading: 'loading',
  NoData: 'no-data',
} as const;
export type CoreChartPlaceholderState =
  (typeof CoreChartPlaceholderState)[keyof typeof CoreChartPlaceholderState];

const DEFAULT_NORMAL_HEIGHT = 300;
const DEFAULT_MINIMAL_HEIGHT = 200;

const getDefaultPlaceholderHeight = (mode: ChartStyleMode): number =>
  mode === ChartStyleMode.Minimal ? DEFAULT_MINIMAL_HEIGHT : DEFAULT_NORMAL_HEIGHT;

const EMPTY_SUMMARY_SPECS: SingleChartCardContainerProps['chartSummarySpecs'] = [];

export type AnalyticsChartPlaceholderProps = {
  readonly titleLabel: string;
  readonly titleTooltipLabel?: string;
  readonly state: CoreChartPlaceholderState;
  readonly noDataDescription?: string;
  readonly chartHeight?: number;
  readonly chartStyleMode?: ChartStyleMode;
  readonly testId?: string;
};

/**
 * Config-free chart card shell rendered without mounting a query-backed chart
 * (used while dynamic subcontext defaults load or when no default option exists).
 */
export const AnalyticsChartPlaceholder: FC<AnalyticsChartPlaceholderProps> = ({
  titleLabel,
  titleTooltipLabel,
  state,
  noDataDescription,
  chartHeight,
  chartStyleMode = ChartStyleMode.Normal,
  testId,
}) => {
  const host = useOptionalAnalyticsHost();
  const resolvedNoDataText = useMemo(() => {
    if (noDataDescription !== undefined) {
      return noDataDescription;
    }
    if (host) {
      return host.translate({
        key: 'Message.NoDataReturn',
        namespace: ANALYTICS_TRANSLATION_NAMESPACE,
      });
    }
    return 'Message.NoDataReturn';
  }, [host, noDataDescription]);

  const abnormalState = useMemo<NonNullable<SingleChartCardContainerProps['abnormalState']>>(
    () =>
      state === CoreChartPlaceholderState.Loading
        ? { status: ChartAbnormalStatus.Loading }
        : {
            status: ChartAbnormalStatus.NoData,
            description: resolvedNoDataText,
          },
    [resolvedNoDataText, state],
  );

  const resolvedHeight = chartHeight ?? getDefaultPlaceholderHeight(chartStyleMode);

  return (
    <div
      className='width-full min-width-0'
      data-testid={testId ?? `analytics-config-chart-${state}-placeholder`}>
      <SingleChartCardContainer
        titleLabel={titleLabel}
        titleTooltipLabel={titleTooltipLabel}
        chartSummarySpecs={EMPTY_SUMMARY_SPECS}
        abnormalState={abnormalState}>
        <div style={{ height: resolvedHeight }} />
      </SingleChartCardContainer>
    </div>
  );
};

export default AnalyticsChartPlaceholder;
