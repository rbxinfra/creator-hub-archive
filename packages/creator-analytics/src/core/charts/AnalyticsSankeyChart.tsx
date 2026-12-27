import React, { type FC, type ReactNode, useCallback, useMemo } from 'react';
import {
  ChartAbnormalStatus,
  ChartStyleMode,
  SankeyChart,
  SingleChartCardContainer,
  type ChartCardHeaderAction,
  type SankeyChartData,
  type SankeyNode,
  type SankeyNodeTooltipContext,
  type SankeyTooltipContext,
  type SankeyZoomAction,
  type SingleChartCardContainerProps,
} from '@rbx/analytics-ui';
import { numberFormatter } from '@rbx/core';
import { Icon } from '@rbx/foundation-ui';
import { useHostPendingTranslation, useOptionalAnalyticsHost } from '../host/AnalyticsHostProvider';
import {
  ANALYTICS_TRANSLATION_NAMESPACE,
  type PendingTranslationFormatter,
  type TranslationDescriptor,
} from '../types/metadata';
import { deriveCoreChartAbnormalState, type CoreChartLoadState } from './chartAbnormalState';

export type CoreSankeyValueFormatter = (value: number) => string;

const defaultSankeyValueFormatter: CoreSankeyValueFormatter = (value) =>
  String(numberFormatter(value));

const ONE_DECIMAL_DIGIT: Intl.NumberFormatOptions = {
  minimumFractionDigits: 1,
  maximumFractionDigits: 1,
};

const EMPTY_SUMMARY_SPECS: SingleChartCardContainerProps['chartSummarySpecs'] = [];

const fallbackPendingTranslation: PendingTranslationFormatter = (english) => english;

export type AnalyticsSankeyChartProps = {
  readonly data: SankeyChartData;
  readonly requestStatus: CoreChartLoadState;
  readonly titleLabel?: string;
  readonly titleDescriptor?: TranslationDescriptor;
  readonly tooltipLabel?: string;
  readonly tooltipDescriptor?: TranslationDescriptor;
  readonly noDataLabel?: string;
  readonly noDataDescriptor?: TranslationDescriptor;
  readonly chartSummarySpecs?: SingleChartCardContainerProps['chartSummarySpecs'];
  readonly valueFormatter?: CoreSankeyValueFormatter;
  readonly formatNodeTooltipTitle?: (context: SankeyNodeTooltipContext) => string;
  readonly formatDataLabel?: (node: SankeyNode) => string;
  readonly enableZoom?: boolean;
  readonly chartHeight?: number;
  readonly containerHeight?: number;
  readonly chartStyleMode?: ChartStyleMode;
  readonly renderWithoutPeripherals?: boolean;
  readonly downloadAction?: SingleChartCardContainerProps['downloadAction'];
  readonly downloadIcon?: ReactNode;
  readonly headerActionItems?: SingleChartCardContainerProps['headerActionItems'];
  readonly chartBanner?: SingleChartCardContainerProps['chartBanner'];
  readonly footerContent?: ReactNode;
};

export const AnalyticsSankeyChart: FC<AnalyticsSankeyChartProps> = ({
  data,
  requestStatus,
  titleLabel,
  titleDescriptor,
  tooltipLabel,
  tooltipDescriptor,
  noDataLabel,
  noDataDescriptor,
  chartSummarySpecs = EMPTY_SUMMARY_SPECS,
  valueFormatter = defaultSankeyValueFormatter,
  formatNodeTooltipTitle,
  formatDataLabel,
  enableZoom,
  chartHeight,
  containerHeight,
  chartStyleMode = ChartStyleMode.Normal,
  renderWithoutPeripherals = false,
  downloadAction,
  downloadIcon,
  headerActionItems,
  chartBanner,
  footerContent,
}) => {
  const host = useOptionalAnalyticsHost();
  const translate = useCallback(
    (descriptor: TranslationDescriptor) => (host ? host.translate(descriptor) : descriptor.key),
    [host],
  );
  const tPendingTranslation = useHostPendingTranslation() ?? fallbackPendingTranslation;

  const tooltipFormatter = useCallback(
    (context: SankeyTooltipContext): string => {
      const formattedValue = valueFormatter(context.value);
      if (context.kind === 'node') {
        const nodeTitle = formatNodeTooltipTitle ? formatNodeTooltipTitle(context) : context.name;
        return `<strong>${nodeTitle}</strong> ${formattedValue}`;
      }
      const percentLabel =
        context.sourceShare === undefined
          ? ''
          : ` (${String(
              numberFormatter(context.sourceShare, {
                style: 'percent',
                ...ONE_DECIMAL_DIGIT,
              }),
            )})`;
      return `<strong>${context.fromName} → ${context.toName}</strong>&nbsp;&nbsp;${formattedValue}${percentLabel}`;
    },
    [formatNodeTooltipTitle, valueFormatter],
  );

  const zoomLabelsFormatter = useMemo(() => {
    if (!enableZoom) {
      return undefined;
    }
    const labels: Record<SankeyZoomAction, string> = {
      zoomIn: tPendingTranslation(
        'Zoom in',
        'Accessible label for the button that zooms into the Sankey diagram.',
        { key: 'Action.ZoomIn', namespace: 'CreatorDashboard.Analytics' },
      ),
      zoomOut: tPendingTranslation(
        'Zoom out',
        'Accessible label for the button that zooms out of the Sankey diagram.',
        { key: 'Action.ZoomOut', namespace: 'CreatorDashboard.Analytics' },
      ),
      resetView: tPendingTranslation(
        'Reset view',
        'Accessible label for the button that resets the Sankey diagram zoom and pan.',
        { key: 'Action.ResetView', namespace: 'CreatorDashboard.Analytics' },
      ),
    };
    return (action: SankeyZoomAction): string => labels[action];
  }, [enableZoom, tPendingTranslation]);

  const hasNoData = data.nodes.length === 0 || data.links.length === 0;
  const customNoDataDescription =
    noDataLabel ?? (noDataDescriptor ? translate(noDataDescriptor) : undefined);

  const abnormalState = useMemo(() => {
    if (!requestStatus.isDataLoading && hasNoData && customNoDataDescription !== undefined) {
      return {
        status: ChartAbnormalStatus.NoData,
        description: customNoDataDescription,
      };
    }
    return deriveCoreChartAbnormalState({
      state: requestStatus,
      hasNoData,
      translate,
      tPendingTranslation,
    });
  }, [customNoDataDescription, hasNoData, tPendingTranslation, requestStatus, translate]);

  const resolvedHeaderActionItems = useMemo(() => {
    if (!headerActionItems?.length) {
      return undefined;
    }
    if (!downloadAction) {
      return headerActionItems;
    }
    const downloadHeaderAction: ChartCardHeaderAction = {
      id: 'download',
      kind: 'button',
      label: downloadAction.tooltip ?? '',
      onClick: downloadAction.onClick,
      tooltip: downloadAction.tooltip,
      icon: downloadIcon ?? <Icon name='icon-regular-arrow-down-to-line' size='Small' />,
      disabled: Boolean(abnormalState),
      testId: 'chart-download-button',
    };
    return [downloadHeaderAction, ...headerActionItems];
  }, [abnormalState, downloadAction, downloadIcon, headerActionItems]);

  const chartElement = useMemo(
    () => (
      <SankeyChart
        data={data}
        chartStyleMode={chartStyleMode}
        height={chartHeight}
        containerHeight={containerHeight}
        tooltipFormatter={tooltipFormatter}
        formatDataLabel={formatDataLabel}
        zoomLabelsFormatter={zoomLabelsFormatter}
      />
    ),
    [
      chartHeight,
      chartStyleMode,
      containerHeight,
      data,
      formatDataLabel,
      tooltipFormatter,
      zoomLabelsFormatter,
    ],
  );

  if (renderWithoutPeripherals) {
    return chartElement;
  }

  const resolvedTitle =
    titleLabel ||
    (titleDescriptor
      ? translate(titleDescriptor)
      : translate({ key: 'Label.Default', namespace: ANALYTICS_TRANSLATION_NAMESPACE }));
  const resolvedTooltip =
    tooltipLabel ?? (tooltipDescriptor ? translate(tooltipDescriptor) : undefined);

  return (
    <SingleChartCardContainer
      downloadAction={resolvedHeaderActionItems ? undefined : downloadAction}
      headerActionItems={resolvedHeaderActionItems}
      titleLabel={resolvedTitle}
      titleTooltipLabel={resolvedTooltip}
      chartSummarySpecs={chartSummarySpecs}
      chartBanner={chartBanner}
      footerContent={footerContent}
      abnormalState={abnormalState}>
      {chartElement}
    </SingleChartCardContainer>
  );
};

export default AnalyticsSankeyChart;
