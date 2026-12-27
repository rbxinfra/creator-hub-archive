import { useCallback, useMemo, useState } from 'react';
import { numberFormatter } from '@rbx/core';
import type { Locale } from '@rbx/intl';
import type { TranslationKeyToFormattedText } from '@modules/analytics-translations/types';
import buildAxisFormattingSpec from '../buildAxisFormattingSpec';
import formatChartUnit from '../formatChartUnit';
import type { TimeSeriesChartUnitSpec } from '../types/TimeSeriesTypes';

const useTimeSeriesChartYAxisConfig = ({
  unitSpec,
  showUnitDisplayOnYAxisTitle,
  translationDependencies,
  enableMetricAwareYAxisFormatter = false,
}: {
  unitSpec: TimeSeriesChartUnitSpec;
  showUnitDisplayOnYAxisTitle?: boolean;
  /**
   * When provided alongside a metric `formattingSpec` AND
   * `enableMetricAwareYAxisFormatter` is true, non-percent Y-axis labels are
   * routed through `formatChartUnit` with an axis-tuned spec so they share
   * the same metric-aware formatter as the tooltip / summary (including the
   * small-value scientific-notation fallback added in DSA-5725) while still
   * abbreviating large values and trimming trailing zeros. When omitted, or
   * when the unit has no `formattingSpec` (legacy metrics), or when the
   * feature flag is disabled, non-percent axes fall back to Highcharts'
   * default formatter — preserving the prior behavior. Byte axes are the
   * exception: they always use the metric formatter and 1024-based ticks, since
   * Highcharts' default labels (`1.5G`) drop the unit.
   */
  translationDependencies?: {
    locale: Locale;
    translate: TranslationKeyToFormattedText;
  };
  /**
   * Kill-switch for the DSA-5725 metric-aware Y-axis formatter. Threaded in
   * from a feature flag at the chart-component layer (charts-generic stays
   * feature-flag-agnostic). Defaults to `false` so unflagged callers keep
   * the legacy Highcharts default formatter. It doesn't affect byte axes,
   * which always use the metric formatter.
   */
  enableMetricAwareYAxisFormatter?: boolean;
}) => {
  const percentFormatter = useCallback(({ value }: { value: string | number }) => {
    const num = typeof value === 'string' ? parseFloat(value) : value;
    return `${numberFormatter(num, 'percent')}`;
  }, []);

  // Adapters rebuild equivalent formatting specs (for example while translations or lookup
  // maps are loading). Keep the previous spec while its content is unchanged so a rebuild
  // does not give the axis a new formatter, and an inactive formatter never invalidates the
  // default axis.
  // Byte axes always use the metric formatter: Highcharts' default labels (`1.5G`) drop the unit.
  const isByteUnit = unitSpec.formattingSpec?.byteUnits === true;
  const activeFormattingSpec =
    (enableMetricAwareYAxisFormatter || isByteUnit) && translationDependencies
      ? unitSpec.formattingSpec
      : undefined;
  const activeFormattingSpecKey = activeFormattingSpec && JSON.stringify(activeFormattingSpec);
  const [stableFormattingSpec, setStableFormattingSpec] = useState({
    key: activeFormattingSpecKey,
    spec: activeFormattingSpec,
  });
  if (stableFormattingSpec.key !== activeFormattingSpecKey) {
    setStableFormattingSpec({ key: activeFormattingSpecKey, spec: activeFormattingSpec });
  }
  const stableSpec = stableFormattingSpec.spec;
  const locale = translationDependencies?.locale;
  const translate = translationDependencies?.translate;
  const chartUnitFormatter = useMemo(() => {
    if (!stableSpec || locale === undefined || !translate) {
      return undefined;
    }
    const yAxisFormattingSpec = buildAxisFormattingSpec(stableSpec);
    return ({ value }: { value: string | number }) => {
      const num = typeof value === 'string' ? parseFloat(value) : value;
      return Number.isFinite(num)
        ? formatChartUnit(num, yAxisFormattingSpec, { locale, translate })
        : '';
    };
  }, [locale, stableSpec, translate]);

  const yAxisTitle = showUnitDisplayOnYAxisTitle ? unitSpec.display : undefined;
  const decimalPrecision = unitSpec.formattingSpec?.numberFormatOptions.maximumFractionDigits;
  const isPercentUnit = unitSpec.formattingSpec?.numberFormatOptions.style === 'percent';
  const yAxisFormatter = isPercentUnit ? percentFormatter : chartUnitFormatter;

  // 1024-based byte labels only read round on 1024-based ticks (`512 MB`, not `476.84 MB`).
  const binaryUnitTicks = isByteUnit && chartUnitFormatter !== undefined;

  return useMemo(
    () => ({
      yAxisTitle,
      decimalPrecision,
      ...(yAxisFormatter && { yAxisFormatter }),
      ...(binaryUnitTicks && { binaryUnitTicks }),
    }),
    [binaryUnitTicks, decimalPrecision, yAxisFormatter, yAxisTitle],
  );
};

export default useTimeSeriesChartYAxisConfig;
