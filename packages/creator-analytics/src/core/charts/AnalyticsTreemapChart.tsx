import React, { type FC, type ReactNode, useCallback, useMemo } from 'react';
import {
  ChartAbnormalStatus,
  ChartStyleMode,
  SingleChartCardContainer,
  TreemapChart,
  type OnTreemapRootNodeChanged,
  type SingleChartCardContainerProps,
  type SingleTreemapSeries,
  type TreemapTooltipContext,
} from '@rbx/analytics-ui';
import { numberFormatter } from '@rbx/core';
import { useHostPendingTranslation, useOptionalAnalyticsHost } from '../host/AnalyticsHostProvider';
import { ANALYTICS_TRANSLATION_NAMESPACE, type TranslationDescriptor } from '../types/metadata';
import { deriveCoreChartAbnormalState, type CoreChartLoadState } from './chartAbnormalState';

export type CoreTreemapValueFormatter = (value: number) => string;

const defaultTreemapValueFormatter: CoreTreemapValueFormatter = (value) =>
  String(numberFormatter(value));

const ONE_DECIMAL_DIGIT: Intl.NumberFormatOptions = {
  minimumFractionDigits: 1,
  maximumFractionDigits: 1,
};

const EMPTY_SUMMARY_SPECS: SingleChartCardContainerProps['chartSummarySpecs'] = [];

export type AnalyticsTreemapChartProps = {
  readonly data: SingleTreemapSeries;
  readonly requestStatus: CoreChartLoadState;
  readonly titleLabel?: string;
  readonly titleDescriptor?: TranslationDescriptor;
  readonly tooltipLabel?: string;
  readonly tooltipDescriptor?: TranslationDescriptor;
  readonly noDataLabel?: string;
  readonly noDataDescriptor?: TranslationDescriptor;
  readonly chartSummarySpecs?: SingleChartCardContainerProps['chartSummarySpecs'];
  readonly dataLabelFormatter?: CoreTreemapValueFormatter;
  readonly rootName?: string;
  readonly minDisplayPercentage?: number;
  readonly colorBySiblingProportion?: boolean;
  readonly onRootNodeChanged?: OnTreemapRootNodeChanged;
  readonly chartHeight?: number;
  readonly chartStyleMode?: ChartStyleMode;
  readonly renderWithoutPeripherals?: boolean;
  readonly downloadAction?: SingleChartCardContainerProps['downloadAction'];
  readonly headerActionItems?: SingleChartCardContainerProps['headerActionItems'];
  readonly chartBanner?: SingleChartCardContainerProps['chartBanner'];
  readonly chartWarnings?: readonly ReactNode[];
  readonly footerContent?: ReactNode;
};

export const AnalyticsTreemapChart: FC<AnalyticsTreemapChartProps> = ({
  data,
  requestStatus,
  titleLabel,
  titleDescriptor,
  tooltipLabel,
  tooltipDescriptor,
  noDataLabel,
  noDataDescriptor,
  chartSummarySpecs = EMPTY_SUMMARY_SPECS,
  dataLabelFormatter = defaultTreemapValueFormatter,
  rootName,
  minDisplayPercentage,
  colorBySiblingProportion,
  onRootNodeChanged,
  chartHeight,
  chartStyleMode = ChartStyleMode.Normal,
  renderWithoutPeripherals = false,
  downloadAction,
  headerActionItems,
  chartBanner,
  chartWarnings,
  footerContent,
}) => {
  const host = useOptionalAnalyticsHost();
  const translate = useCallback(
    (descriptor: TranslationDescriptor) => (host ? host.translate(descriptor) : descriptor.key),
    [host],
  );
  const pendingTranslate = useHostPendingTranslation();

  const tooltipFormatter = useCallback(
    ({ name, value, percentage }: TreemapTooltipContext) => {
      const formattedValue = dataLabelFormatter(value);
      if (percentage !== undefined) {
        const formattedPercentage = String(
          numberFormatter(percentage, {
            style: 'percent',
            ...ONE_DECIMAL_DIGIT,
          }),
        );
        return `<strong>${name}</strong><br/>${formattedValue} (${formattedPercentage})`;
      }
      return `${name}: ${formattedValue}`;
    },
    [dataLabelFormatter],
  );

  const formatDataLabel = useCallback(
    ({ y }: { y: number }) => dataLabelFormatter(y),
    [dataLabelFormatter],
  );

  const hasNoData = data.length === 0;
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
      tPendingTranslation: pendingTranslate,
    });
  }, [customNoDataDescription, hasNoData, pendingTranslate, requestStatus, translate]);

  const chartElement = useMemo(
    () => (
      <TreemapChart
        data={data}
        chartStyleMode={chartStyleMode}
        height={chartHeight}
        rootName={rootName}
        minDisplayPercentage={minDisplayPercentage}
        colorBySiblingProportion={colorBySiblingProportion}
        tooltipFormatter={tooltipFormatter}
        formatDataLabel={formatDataLabel}
        onRootNodeChanged={onRootNodeChanged}
      />
    ),
    [
      chartHeight,
      chartStyleMode,
      colorBySiblingProportion,
      data,
      formatDataLabel,
      minDisplayPercentage,
      onRootNodeChanged,
      rootName,
      tooltipFormatter,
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

  const resolvedFooter =
    footerContent ??
    (chartWarnings && chartWarnings.length > 0 ? (
      <div className='flex flex-col gap-xsmall text-body-small content-muted'>
        {chartWarnings.map((warning, idx) => (
          // oxlint-disable-next-line react/no-array-index-key -- static warning nodes
          <div key={idx}>{warning}</div>
        ))}
      </div>
    ) : undefined);

  return (
    <SingleChartCardContainer
      downloadAction={downloadAction}
      headerActionItems={headerActionItems}
      titleLabel={resolvedTitle}
      titleTooltipLabel={resolvedTooltip}
      chartSummarySpecs={chartSummarySpecs}
      chartBanner={chartBanner}
      footerContent={resolvedFooter}
      abnormalState={abnormalState}>
      {chartElement}
    </SingleChartCardContainer>
  );
};

export default AnalyticsTreemapChart;
