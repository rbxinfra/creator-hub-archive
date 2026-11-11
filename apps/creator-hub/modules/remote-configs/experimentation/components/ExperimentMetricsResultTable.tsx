import type { FC } from 'react';
import { useCallback, useMemo, useState } from 'react';
import { dateTimeFormatter } from '@rbx/core';
import { RAQIV2Dimension, RAQIV2MetricResultType } from '@rbx/creator-hub-analytics-config';
import { useTranslation } from '@rbx/intl';
import { Grid, InfoOutlinedIcon, makeStyles, Tooltip, Typography } from '@rbx/ui';
import type { TranslationKey } from '@modules/analytics-translations/types';
import useTranslationWrapper from '@modules/analytics-translations/useTranslationWrapper';
import { translationKey } from '@modules/analytics-translations/wrapperFunctions';
import {
  formatNumberWithSpec,
  NumberContext,
} from '@modules/charts-generic/charts/numberFormatters';
import type { GenericChartState } from '@modules/charts-generic/charts/types/ChartTypes';
import useLocale from '@modules/charts-generic/context/useLocale';
import GenericTableV2 from '@modules/charts-generic/tables/GenericTableV2';
import {
  CellBackgroundType,
  ColumnType,
  type TableColumnConfig,
} from '@modules/charts-generic/tables/types/GenericColumnType';
import type {
  CellDataType,
  TableConfig,
  TableValueTypes,
} from '@modules/charts-generic/tables/types/GenericTableType';
import { TableCellBackgroundColor } from '@modules/charts-generic/tables/types/TableCellBackgroundColor';
import { getComparisonChipSpec } from '@modules/charts-generic/utils/comparisonChipUtils';
import getAnalyticsMetricDisplayConfig from '@modules/experience-analytics-shared/constants/AnalyticsMetricDisplayConfig';
import type { TRAQIV2NumericUIMetric } from '@modules/experience-analytics-shared/constants/AnalyticsMetricDisplayConfig';
import { generateAnalyticsNumberFormattingSpec } from '@modules/experience-analytics-shared/utils/analyticsNumberFormattingSpec';
import type { RAQIV2QueryResponses } from '@modules/experience-analytics-shared/utils/combineRAQIV2QueryResponses';
import { TranslationNamespace } from '@modules/miscellaneous/localization';
import { isValidEnumValue } from '@modules/miscellaneous/utils/enumUtils';
import {
  ExperimentMetric,
  ExperimentResultsSource,
} from '../../api/universeExperimentationClientEnums';
import type {
  ValidExperimentConfiguration,
  ValidExperimentVariantsResults,
} from '../../api/validExperimentationTypes';
import {
  DEFAULT_EARLY_HARM_DURATION_HRS,
  DEFAULT_EARLY_HARM_UPDATE_FREQUENCY_MINS,
} from '../constants/earlyHarmAnalysisDefaults';
import { getRaqiConfidenceInterval, getRaqiSignificance } from '../utils/raqiConfidenceInterval';
import type { ResultsMetric } from '../utils/resultsMetric';
import {
  builtInRaqiResultsMetric,
  hasRaqiConfidenceInterval,
  resultsMetricExperimentMetricKey,
  resultsMetricKey,
  resultsMetricLabel,
  resultsMetricRaqiMetric,
} from '../utils/resultsMetric';
import { formatSampleSize, isPayingUsersSampleSize } from '../utils/sampleSize';
import ConfidenceIntervalDialog, {
  type ConfidenceIntervalDialogContentProps,
} from './ConfidenceIntervalDialog';
import type { CellDataWithConfidenceInterval } from './ConfidenceIntervalTable';

const emptyArray: never[] = [];
const tableConfig: TableConfig<string> = {
  tableBorder: false,
  hover: true,
  stickyLastColumn: true,
  // Enforce minimum row height since disabled rows without CI button have shorted height
  rowHeight: 64,
};
const SECONDS_PER_MINUTE = 60;
const MetricColumnKey = 'metric';
const ActionColumnKey = 'action';

const useStyles = makeStyles()(() => ({
  tooltipIcon: {
    verticalAlign: 'middle',
    marginBottom: '4px',
    marginLeft: '4px',
  },
}));

type ExperimentMetricsResultTableProps = {
  orderedExperimentVariants: ValidExperimentConfiguration['variants'];
  state: GenericChartState;
  titleKey: TranslationKey;
  tooltipKey?: TranslationKey;
  // Responses keyed by the stable results-metric key (see `resultsMetricKey`).
  raqiResponseByMetric: Map<string, RAQIV2QueryResponses | null>;
  // Descriptor for each results-metric key: a built-in metric or a custom metric
  // (which carries its display name + queryable RAQI metric).
  metricsByKey: Map<string, ResultsMetric>;
  experimentVariantsResults?: ValidExperimentVariantsResults;
  resultsSource?: ExperimentResultsSource;
  /** Metrics will be sorted alphabetically unless a custom sort order (of stable keys) is provided */
  metricsSortOrder?: string[];
  showResultsUpdatedAt?: boolean;
  isSRMDetected?: boolean;
  isEarlyHarmAnalysisPeriod?: boolean;
  /**
   * Built-in metrics were queried from their V2 metric (see
   * `isExperimentMetricsV2Enabled`), so their confidence intervals are read from
   * the RAQI response (`MetricResultType` breakdown) instead of the results API.
   */
  useV2Metrics?: boolean;
  /**
   * Read a treatment's significance from the data status on its CAaaS mean point, for metrics whose
   * results come from CAaaS (`isExperimentSignificanceCaasEnabled`). Otherwise only built-ins in
   * the results API are ever significant, so custom and ads metrics never are.
   */
  useRaqiSignificance?: boolean;
  /** Users enrolled in each variant, keyed by variant label. Shown under the variant's column header. */
  variantSampleSizes?: Map<string, number>;
  /**
   * Users each metric's result is based on, keyed by the stable results-metric key
   * (see `resultsMetricKey`). Shown under the metric's name while its row is hovered.
   */
  metricSampleSizes?: Map<string, number>;
  /** Each metric's sample size by variant label, for the confidence interval dialog. */
  metricVariantSampleSizes?: Map<string, Map<string, number>>;
};

const ExperimentMetricsResultTable: FC<ExperimentMetricsResultTableProps> = ({
  orderedExperimentVariants,
  state,
  titleKey,
  tooltipKey,
  raqiResponseByMetric,
  metricsByKey,
  experimentVariantsResults,
  resultsSource = ExperimentResultsSource.Batch,
  metricsSortOrder,
  showResultsUpdatedAt,
  isSRMDetected,
  isEarlyHarmAnalysisPeriod = false,
  useV2Metrics = false,
  useRaqiSignificance = false,
  variantSampleSizes,
  metricSampleSizes,
  metricVariantSampleSizes,
}) => {
  const {
    classes: { tooltipIcon },
  } = useStyles();
  const locale = useLocale();
  const { translate } = useTranslationWrapper(useTranslation());

  // The experiment's enrolled count per variant arrives keyed by variant label; the column
  // headers look it up by variant id.
  const variantSampleSizeById = useMemo(() => {
    const sampleSizes = new Map<string, number>();
    orderedExperimentVariants.forEach(({ variantId, label }) => {
      const sampleSize = variantSampleSizes?.get(label);
      if (sampleSize !== undefined) {
        sampleSizes.set(variantId, sampleSize);
      }
    });
    return sampleSizes;
  }, [orderedExperimentVariants, variantSampleSizes]);

  const baselineVariant = useMemo(
    () => orderedExperimentVariants.find((v) => v.isBaseline),
    [orderedExperimentVariants],
  );

  const shouldShowComparisonChip = useCallback(
    ({
      cellData,
      baselineValue,
    }: {
      cellData: TableValueTypes[ColumnType.Number];
      baselineValue: number;
    }) => {
      if (cellData.analyticsFormattingSpec) {
        const formattedVariantValue = formatNumberWithSpec(
          cellData.value,
          cellData.analyticsFormattingSpec,
          {
            locale,
            translate,
          },
        );
        const formattedBaselineValue = formatNumberWithSpec(
          baselineValue,
          cellData.analyticsFormattingSpec,
          {
            locale,
            translate,
          },
        );
        return formattedVariantValue !== formattedBaselineValue;
      }
      return true;
    },
    [locale, translate],
  );

  const [showConfidenceIntervalDialog, setShowConfidenceIntervalDialog] = useState<boolean>(false);
  const [confidenceIntervalDialogProps, setConfidenceIntervalDialogProps] =
    useState<ConfidenceIntervalDialogContentProps>({
      hasSufficientSampleSize: true,
      metric: { type: 'builtIn', metric: ExperimentMetric.AverageRevenuePerPayingUser },
      statSigThreshold: 0,
      orderedCellDataWithConfidenceInterval: [],
    });
  const onShowConfidenceInterval = useCallback(
    ({
      hasSufficientSampleSize,
      metric,
      statSigThreshold,
      orderedCellDataWithConfidenceInterval,
    }: ConfidenceIntervalDialogContentProps) => {
      setConfidenceIntervalDialogProps({
        hasSufficientSampleSize,
        metric,
        statSigThreshold,
        orderedCellDataWithConfidenceInterval,
      });
      setShowConfidenceIntervalDialog(true);
    },
    [],
  );
  const onCloseConfidenceIntervalDialog = useCallback(() => {
    setShowConfidenceIntervalDialog(false);
  }, [setShowConfidenceIntervalDialog]);

  const columnConfigs: Array<TableColumnConfig<string>> = useMemo(() => {
    const prefilteredColumnConfigs = [
      {
        columnKey: MetricColumnKey,
        columnTitleKey: translationKey(
          'Title.Column.Metric',
          TranslationNamespace.UniverseConfigAndExperimentation,
        ),
        titleOverride: undefined,
        subtitle: undefined,
        columnType: isEarlyHarmAnalysisPeriod ? ColumnType.TextWithTooltip : ColumnType.Text,
        endAdormentColumnKeyInCompactView: ActionColumnKey,
        columnAlignment: undefined,
      },
      ...orderedExperimentVariants.map(({ variantId, label }) => {
        const sampleSize = variantSampleSizeById.get(variantId);
        return {
          columnKey: variantId,
          columnTitleKey: translationKey(
            'Title.Column.Metric',
            TranslationNamespace.UniverseConfigAndExperimentation,
          ),
          // use titleOverride if column is a variant
          titleOverride: label,
          subtitle:
            sampleSize === undefined
              ? undefined
              : translate(
                  translationKey(
                    'Label.ExperimentResultTable.VariantEnrolled',
                    TranslationNamespace.UniverseConfigAndExperimentation,
                  ),
                  { count: formatSampleSize(sampleSize, { locale, translate }) },
                ),
          columnType: ColumnType.Number,
          endAdormentColumnKeyInCompactView: undefined,
          columnAlignment: 'right' as const,
        };
      }),
      {
        columnKey: ActionColumnKey,
        columnTitleKey: translationKey(
          'Title.Column.Action',
          TranslationNamespace.UniverseConfigAndExperimentation,
        ),
        titleOverride: undefined,
        subtitle: undefined,
        columnType: ColumnType.Actions,
        endAdormentColumnKeyInCompactView: '',
        columnAlignment: undefined,
      },
    ];

    return prefilteredColumnConfigs.map(
      ({
        columnKey,
        titleOverride,
        subtitle,
        columnTitleKey,
        columnType,
        endAdormentColumnKeyInCompactView,
        columnAlignment,
      }) => {
        return {
          titleKey: columnTitleKey,
          titleOverride,
          subtitle,
          columnKey,
          columnType,
          endAdormentColumnKeyInCompactView: endAdormentColumnKeyInCompactView ?? undefined,
          columnAlignment,
        };
      },
    );
  }, [
    orderedExperimentVariants,
    isEarlyHarmAnalysisPeriod,
    variantSampleSizeById,
    locale,
    translate,
  ]);

  const updateCellValue = useCallback(
    ({
      key,
      raqiMetric,
      variant,
      variantValue,
      rows,
    }: {
      key: string;
      raqiMetric: TRAQIV2NumericUIMetric;
      variant: { variantId: string };
      variantValue: number;
      rows: Map<string, { [variantId: string]: CellDataType }>;
    }) => {
      const analyticsFormattingSpec = generateAnalyticsNumberFormattingSpec({
        metric: raqiMetric,
        context: NumberContext.TableDataPoint,
      });
      rows.set(key, {
        ...rows.get(key),
        [variant.variantId]: {
          type: ColumnType.Number,
          value: variantValue,
          analyticsFormattingSpec,
        },
      });
    },
    [],
  );

  const onViewConfidenceIntervalActionInvoked = useCallback(
    ({
      metric,
      cellDataWithVariantId,
    }: {
      metric: ResultsMetric;
      cellDataWithVariantId: Array<readonly [string, CellDataType]>;
    }) => {
      const cellDataWithConfidenceInterval: Array<[string, CellDataWithConfidenceInterval]> = [];
      let hasSufficientSampleSize = true;
      let statSigThreshold = 0;

      cellDataWithVariantId.forEach(([variantId, cellData]) => {
        const variant = orderedExperimentVariants.find((v) => v.variantId === variantId);
        const variantName = variant && !variant.isBaseline ? variant.label : '';

        // Determine confidence interval for lift value
        if (variantName && cellData.type === ColumnType.Number) {
          // Custom metrics, and built-ins queried from their V2 metric (ads
          // metrics, or every built-in with the V2 metrics flag), carry their CI
          // bounds in the RAQI response (MetricResultType breakdown); other
          // built-ins use the results API. The early-harm response is built from
          // the results API, so built-ins always use it there. Spelled out (vs
          // `hasRaqiConfidenceInterval`) so `metric` narrows to a built-in below.
          if (
            metric.type === 'custom' ||
            (!isEarlyHarmAnalysisPeriod &&
              builtInRaqiResultsMetric(metric.metric, useV2Metrics) !== undefined)
          ) {
            if (!baselineVariant) {
              return;
            }
            // The RAQI response has no sample-size or harm-threshold data, so keep
            // reading those from the results API where it has the metric.
            if (metric.type === 'builtIn') {
              const metricResultForVariant = experimentVariantsResults?.variantResults
                .get(variantId)
                ?.get(metric.metric);
              if (metricResultForVariant) {
                if (!metricResultForVariant.hasSufficientSampleSize) {
                  hasSufficientSampleSize = false;
                }
                statSigThreshold = -(metricResultForVariant.harmThreshold ?? 0);
              }
            }
            const confidenceInterval = getRaqiConfidenceInterval(
              raqiResponseByMetric.get(resultsMetricKey(metric)),
              resultsMetricExperimentMetricKey(metric),
              variantName,
              baselineVariant.label,
            );
            const baselineCell = cellDataWithVariantId.find(
              ([id]) => id === baselineVariant.variantId,
            )?.[1];
            if (
              confidenceInterval &&
              baselineCell?.type === ColumnType.Number &&
              Number.isFinite(cellData.value)
            ) {
              cellDataWithConfidenceInterval.push([
                variantId,
                {
                  cellData,
                  variantName,
                  variantSampleSize: metricVariantSampleSizes
                    ?.get(resultsMetricKey(metric))
                    ?.get(variantName),
                  confidenceInterval,
                  liftPercentage:
                    (cellData.value - baselineCell.value) / Math.abs(baselineCell.value),
                },
              ]);
            }
            return;
          }
          // Avoid [0, 0] intervals, since the lift label position is computed as:
          // 'lift label relative position' = lift value / (ci upper - ci lower)
          // If the interval bounds are zero, substitute with ±Number.EPSILON to ensure valid calculation
          let confidenceInterval: [number, number] = [-Number.EPSILON, Number.EPSILON];

          const metricResultForVariant = experimentVariantsResults?.variantResults
            .get(variantId)
            ?.get(metric.metric);

          let confidenceIntervalCellData = cellData;
          let liftPercentage = 0;
          if (cellData.comparisonChipSpec) {
            liftPercentage = cellData.comparisonChipSpec.isUp
              ? cellData.comparisonChipSpec.percentage
              : -cellData.comparisonChipSpec.percentage;
          }

          if (metricResultForVariant) {
            if (!metricResultForVariant.hasSufficientSampleSize) {
              hasSufficientSampleSize = false;
            }
            const ciUpper = metricResultForVariant.ciUpper / metricResultForVariant.controlMean;
            const ciLower = metricResultForVariant.ciLower / metricResultForVariant.controlMean;
            confidenceInterval = [
              ciLower === 0 ? -Number.EPSILON : ciLower,
              ciUpper === 0 ? Number.EPSILON : ciUpper,
            ];
            statSigThreshold = -(metricResultForVariant.harmThreshold ?? 0);

            const { lift, treatmentMean, isStatisticallySignificant } = metricResultForVariant;
            if (
              lift !== undefined &&
              Number.isFinite(lift) &&
              treatmentMean !== undefined &&
              Number.isFinite(treatmentMean)
            ) {
              // Keep the displayed value and lift on the same results snapshot as the bounds.
              const { isPositiveGood } = getAnalyticsMetricDisplayConfig(
                resultsMetricRaqiMetric(metric),
              );
              const isGood = lift >= 0 ? isPositiveGood : !isPositiveGood;
              const isBatchTimeMetric =
                resultsSource === ExperimentResultsSource.Batch &&
                (metric.metric === ExperimentMetric.PlaytimePerUser ||
                  metric.metric === ExperimentMetric.AverageSessionTime);
              liftPercentage = lift;
              confidenceIntervalCellData = {
                ...cellData,
                value: isBatchTimeMetric ? treatmentMean / SECONDS_PER_MINUTE : treatmentMean,
                comparisonChipSpec: {
                  percentage: Math.abs(lift),
                  isUp: lift > 0,
                  isGood,
                  dimmedLabel: !isStatisticallySignificant,
                  maximumDecimals: 2,
                  useWarningBackgroundWhenNotGood: isStatisticallySignificant,
                },
                cellBackground: isStatisticallySignificant
                  ? {
                      type: CellBackgroundType.ConstantFill,
                      color: isGood
                        ? TableCellBackgroundColor.Positive
                        : TableCellBackgroundColor.Negative,
                    }
                  : undefined,
              };
            }
          } else if (cellData.comparisonChipSpec) {
            confidenceInterval = [liftPercentage - Number.EPSILON, liftPercentage + Number.EPSILON];
          }

          cellDataWithConfidenceInterval.push([
            variantId,
            {
              cellData: confidenceIntervalCellData,
              variantName,
              variantSampleSize: metricVariantSampleSizes
                ?.get(resultsMetricKey(metric))
                ?.get(variantName),
              confidenceInterval,
              liftPercentage,
            },
          ]);
        }
      });

      cellDataWithConfidenceInterval.sort(([a], [b]) => {
        return (
          orderedExperimentVariants.findIndex((v) => v.variantId === a) -
          orderedExperimentVariants.findIndex((v) => v.variantId === b)
        );
      });

      onShowConfidenceInterval({
        hasSufficientSampleSize,
        metric,
        statSigThreshold,
        orderedCellDataWithConfidenceInterval: cellDataWithConfidenceInterval,
      });
    },
    [
      baselineVariant,
      experimentVariantsResults?.variantResults,
      isEarlyHarmAnalysisPeriod,
      metricVariantSampleSizes,
      onShowConfidenceInterval,
      orderedExperimentVariants,
      raqiResponseByMetric,
      resultsSource,
      useV2Metrics,
    ],
  );

  // The localized row label for a results metric (creator name for custom, the
  // metric catalog's localized name for built-ins). Shared with the chart so a
  // metric reads the same label everywhere on the results tab.
  const metricLabel = useCallback(
    (resultsMetric: ResultsMetric): string => resultsMetricLabel(resultsMetric, translate),
    [translate],
  );

  const adaptToRows = useCallback(
    (responses: Map<string, RAQIV2QueryResponses | null>) => {
      if (!baselineVariant) {
        return emptyArray;
      }

      const columnsByMetric = new Map<string, { [variantId: string]: CellDataType }>();
      responses.forEach((queryResponse, key) => {
        // Skip null responses and keys with no known descriptor completely.
        const resultsMetric = metricsByKey.get(key);
        if (!queryResponse || !resultsMetric) {
          return;
        }
        const raqiMetric = resultsMetricRaqiMetric(resultsMetric);

        const responseValues = queryResponse.response?.values ?? emptyArray;
        if (responseValues.length === 0) {
          orderedExperimentVariants.forEach((variant) => {
            updateCellValue({
              key,
              raqiMetric,
              variant,
              variantValue: Number.NaN,
              rows: columnsByMetric,
            });
          });
          return;
        }

        responseValues.forEach((metricValue) => {
          const resultType = metricValue.breakdownValue?.find(
            ({ dimension }) => dimension === RAQIV2Dimension.MetricResultType,
          )?.value;
          if (
            resultType !== undefined &&
            (!isValidEnumValue(RAQIV2MetricResultType, resultType) ||
              resultType !== RAQIV2MetricResultType.Mean)
          ) {
            return;
          }
          const breakdownValue = metricValue.breakdownValue?.find(
            ({ dimension }) => dimension === RAQIV2Dimension.ExperimentVariant,
          );

          const variant = orderedExperimentVariants.find(
            ({ label }) => label === breakdownValue?.value,
          );

          if (variant) {
            if (isSRMDetected) {
              // show N/A on all cells if srm detected
              updateCellValue({
                key,
                raqiMetric,
                variant,
                variantValue: Number.NaN,
                rows: columnsByMetric,
              });
            } else {
              const variantValue = metricValue.dataPoints?.[0]?.value ?? Number.NaN;
              updateCellValue({ key, raqiMetric, variant, variantValue, rows: columnsByMetric });
            }
          }
        });
      });

      return Array.from(columnsByMetric.entries())
        .sort(([rowA], [rowB]) => {
          if (metricsSortOrder) {
            return metricsSortOrder.indexOf(rowA) - metricsSortOrder.indexOf(rowB);
          }
          const resultsMetricA = metricsByKey.get(rowA);
          const resultsMetricB = metricsByKey.get(rowB);
          if (!resultsMetricA || !resultsMetricB) {
            return 0;
          }
          return metricLabel(resultsMetricA).localeCompare(metricLabel(resultsMetricB));
        })
        .flatMap(([key, variantCellData]) => {
          const resultsMetric = metricsByKey.get(key);
          if (!resultsMetric) {
            return [];
          }
          const raqiMetric = resultsMetricRaqiMetric(resultsMetric);
          const builtInMetric = resultsMetric.type === 'builtIn' ? resultsMetric.metric : undefined;
          const { isPositiveGood } = getAnalyticsMetricDisplayConfig(raqiMetric);
          const hasResultsApiMetric =
            builtInMetric !== undefined &&
            Array.from(experimentVariantsResults?.variantResults.values() ?? []).some(
              (metricResults) => metricResults.has(builtInMetric),
            );
          // During the early-harm period, a metric is unavailable when it has no
          // results-API data: every custom metric (early harm is built-in only)
          // and any built-in metric absent from the EHD result set.
          const isUnavailableEarlyHarmMetric = isEarlyHarmAnalysisPeriod && !hasResultsApiMetric;
          const unavailableEarlyHarmCellProps = isUnavailableEarlyHarmMetric
            ? { rowDisabled: true }
            : undefined;

          const metricTitle = metricLabel(resultsMetric);

          // The users this metric's result is based on, shown while the row is hovered.
          const metricSampleSize = metricSampleSizes?.get(key);
          let metricSampleSizeText: string | undefined;
          if (metricSampleSize !== undefined) {
            const count = formatSampleSize(metricSampleSize, { locale, translate });
            metricSampleSizeText = isPayingUsersSampleSize(resultsMetric)
              ? translate(
                  translationKey(
                    'Label.ExperimentResultTable.MetricPayingUsersSampleSize',
                    TranslationNamespace.UniverseConfigAndExperimentation,
                  ),
                  { count },
                )
              : translate(
                  translationKey(
                    'Label.ExperimentResultTable.MetricSampleSize',
                    TranslationNamespace.UniverseConfigAndExperimentation,
                  ),
                  { count },
                );
          }

          // A custom metric can legitimately return rows for only some variants
          // (e.g. the tracked event never fired for the baseline), so the
          // baseline cell may be absent — guard the access to avoid crashing the
          // whole results tab.
          const baselineCellData = variantCellData[baselineVariant.variantId];
          const baselineValue =
            baselineCellData?.type === ColumnType.Number ? baselineCellData.value : Number.NaN;

          // The early-harm response is built from the results API (no
          // MetricResultType rows), so built-ins read their CI from it there.
          const usesRaqiInterval =
            resultsMetric.type === 'custom' ||
            (!isEarlyHarmAnalysisPeriod && hasRaqiConfidenceInterval(resultsMetric, useV2Metrics));
          const hasRaqiInterval =
            usesRaqiInterval &&
            orderedExperimentVariants.some(
              (variant) =>
                !variant.isBaseline &&
                getRaqiConfidenceInterval(
                  responses.get(key),
                  resultsMetricExperimentMetricKey(resultsMetric),
                  variant.label,
                  baselineVariant.label,
                ) !== undefined,
            );

          const cellDataWithComparisonSpec = Object.entries(variantCellData).map(
            ([variantId, cellData]) => {
              if (cellData.type === ColumnType.Number && variantId !== baselineVariant.variantId) {
                const variantLabel = orderedExperimentVariants.find(
                  (variant) => variant.variantId === variantId,
                )?.label;
                // The CAaaS status covers custom and ads metrics too. Without one, fall back to the
                // results API, which only has built-ins.
                const raqiStatsSig =
                  useRaqiSignificance && usesRaqiInterval && variantLabel !== undefined
                    ? getRaqiSignificance(
                        responses.get(key),
                        resultsMetricExperimentMetricKey(resultsMetric),
                        variantLabel,
                      )
                    : undefined;
                const statsSig =
                  raqiStatsSig ??
                  (builtInMetric !== undefined &&
                    experimentVariantsResults?.variantResults.get(variantId)?.get(builtInMetric)
                      ?.isStatisticallySignificant) ??
                  false;

                const comparisonChipSpec = shouldShowComparisonChip({
                  cellData,
                  baselineValue,
                })
                  ? getComparisonChipSpec({
                      isPositiveGood,
                      current: cellData.value,
                      previous: baselineValue,
                      dimmedLabel: !statsSig,
                      maximumDecimals: 2,
                      useWarningBackgroundWhenNotGood: statsSig,
                      // A treatment value of 0 is a real result (e.g. the
                      // variant drove the metric to 0), so still show the
                      // −100% difference rather than suppressing the chip.
                      allowZeroCurrent: true,
                    })
                  : undefined;

                const cellBackground =
                  statsSig && !isSRMDetected
                    ? {
                        type: CellBackgroundType.ConstantFill,
                        color: comparisonChipSpec?.isGood
                          ? TableCellBackgroundColor.Positive
                          : TableCellBackgroundColor.Negative,
                      }
                    : undefined;
                const variantCellDataWithComparisonSpec: TableValueTypes[ColumnType.Number] = {
                  ...cellData,
                  comparisonChipSpec,
                  cellBackground,
                };
                return [variantId, variantCellDataWithComparisonSpec] as const;
              }
              return [variantId, cellData] as const;
            },
          );

          const row = new Map<string, CellDataType>();
          cellDataWithComparisonSpec.forEach(([variantId, cellData]) => {
            row.set(variantId, { ...cellData, ...unavailableEarlyHarmCellProps });
          });

          row.set(
            MetricColumnKey,
            isEarlyHarmAnalysisPeriod
              ? {
                  type: ColumnType.TextWithTooltip,
                  text: metricTitle,
                  tooltip: isUnavailableEarlyHarmMetric
                    ? translate(
                        translationKey(
                          'Description.ExperimentResultTable.MetricsUnavailable',
                          TranslationNamespace.UniverseConfigAndExperimentation,
                        ),
                        { durationHrs: String(DEFAULT_EARLY_HARM_DURATION_HRS) },
                      )
                    : translate(
                        translationKey(
                          'Description.ExperimentResultTable.EarlyHarmMetrics',
                          TranslationNamespace.UniverseConfigAndExperimentation,
                        ),
                        {
                          updateFrequencyMins: String(DEFAULT_EARLY_HARM_UPDATE_FREQUENCY_MINS),
                          durationHrs: String(DEFAULT_EARLY_HARM_DURATION_HRS),
                        },
                      ),
                  ...unavailableEarlyHarmCellProps,
                }
              : {
                  type: ColumnType.Text,
                  value: metricTitle,
                  hoverSubText: metricSampleSizeText,
                },
          );

          if (
            // A RAQI-sourced CI (custom/V2 built-in) is only offered when the response
            // has valid bounds; other built-ins always offer the results-API CI.
            (usesRaqiInterval ? hasRaqiInterval : builtInMetric !== undefined) &&
            !isSRMDetected &&
            !isUnavailableEarlyHarmMetric
          ) {
            row.set(ActionColumnKey, {
              type: ColumnType.Actions,
              actions: [
                {
                  actionType: 'confidence-interval',
                  onActionInvoked: () => {
                    onViewConfidenceIntervalActionInvoked({
                      metric: resultsMetric,
                      cellDataWithVariantId: cellDataWithComparisonSpec,
                    });
                  },
                  actionOn: builtInMetric ?? key,
                  renderedAsInNonCompactTable: 'dedicated-button',
                  displayLabel: translate(
                    translationKey(
                      'Label.ViewConfidenceInterval',
                      TranslationNamespace.UniverseConfigAndExperimentation,
                    ),
                  ),
                },
              ],
            });
          }
          return [row];
        });
    },
    [
      baselineVariant,
      experimentVariantsResults,
      isEarlyHarmAnalysisPeriod,
      isSRMDetected,
      locale,
      metricLabel,
      metricSampleSizes,
      metricsByKey,
      metricsSortOrder,
      onViewConfidenceIntervalActionInvoked,
      orderedExperimentVariants,
      shouldShowComparisonChip,
      translate,
      updateCellValue,
      useRaqiSignificance,
      useV2Metrics,
    ],
  );

  const rowsData = useMemo(
    () => adaptToRows(raqiResponseByMetric),
    [adaptToRows, raqiResponseByMetric],
  );

  const getRowKey = useCallback((rowInfo: Map<string, CellDataType>, rowIndex: number) => {
    const metricCell = rowInfo.get(MetricColumnKey);
    if (metricCell?.type === ColumnType.TextWithTooltip) {
      return metricCell.text;
    }
    if (metricCell?.type === ColumnType.Text) {
      return metricCell.value;
    }
    return String(rowIndex);
  }, []);

  return (
    <Grid container item>
      <Grid item XSmall={12} justifyContent='space-between' display='flex' marginBottom='8px'>
        <div>
          <Typography variant='h5'>{translate(titleKey)}</Typography>
          {tooltipKey && (
            <Tooltip title={translate(tooltipKey)} placement='top' arrow>
              <InfoOutlinedIcon fontSize='small' classes={{ root: tooltipIcon }} />
            </Tooltip>
          )}
        </div>
        {experimentVariantsResults && showResultsUpdatedAt && (
          <Typography variant='body2' component='div' alignContent='center'>
            {isEarlyHarmAnalysisPeriod
              ? translate(
                  translationKey(
                    'Description.ExperimentResultTable.MetricsUpdatedAt',
                    TranslationNamespace.UniverseConfigAndExperimentation,
                  ),
                  {
                    time: dateTimeFormatter(locale).getCustomDateTime(
                      experimentVariantsResults.resultsTime,
                      {
                        month: 'short',
                        day: 'numeric',
                        hour: 'numeric',
                        minute: '2-digit',
                      },
                    ),
                  },
                )
              : translate(
                  translationKey(
                    'Description.ExperimentResultTable.ResultsUpdatedAt',
                    TranslationNamespace.UniverseConfigAndExperimentation,
                  ),
                  {
                    time: dateTimeFormatter(locale).getCustomDateTime(
                      experimentVariantsResults.resultsTime,
                      {
                        month: 'short',
                        day: 'numeric',
                        // resultsTime is a UTC instant and the chart buckets metrics
                        // by UTC reporting day; format in UTC so the "updated on" date
                        // matches the chart instead of shifting a day in local time.
                        timeZone: 'UTC',
                      },
                    ),
                  },
                )}
          </Typography>
        )}
      </Grid>
      <GenericTableV2
        {...state}
        rowData={rowsData}
        columnConfigs={columnConfigs}
        tableConfig={tableConfig}
        getRowKey={getRowKey}
      />
      <ConfidenceIntervalDialog
        open={showConfidenceIntervalDialog}
        {...confidenceIntervalDialogProps}
        onClose={onCloseConfidenceIntervalDialog}
        isEarlyHarmAnalysisPeriod={isEarlyHarmAnalysisPeriod}
      />
    </Grid>
  );
};

export default ExperimentMetricsResultTable;
