import type { FC } from 'react';
import React, { useMemo } from 'react';
import { useTranslation } from '@rbx/intl';
import {
  makeStyles,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  useTheme,
} from '@rbx/ui';
import type { FormattedText } from '@modules/analytics-translations/types';
import useTranslationWrapper from '@modules/analytics-translations/useTranslationWrapper';
import { translationKey } from '@modules/analytics-translations/wrapperFunctions';
import useLocale from '@modules/charts-generic/context/useLocale';
import formatCellContent from '@modules/charts-generic/tables/formatCellContent';
import { formatCellBackgroundStyle } from '@modules/charts-generic/tables/formatCellStyles';
import {
  ColumnType,
  type TableColumnConfig,
} from '@modules/charts-generic/tables/types/GenericColumnType';
import type { TableValueTypes } from '@modules/charts-generic/tables/types/GenericTableType';
import getAnalyticsMetricDisplayConfig from '@modules/experience-analytics-shared/constants/AnalyticsMetricDisplayConfig';
import { TranslationNamespace } from '@modules/miscellaneous/localization';
import type { ResultsMetric } from '../utils/resultsMetric';
import { resultsMetricLabel, resultsMetricRaqiMetric } from '../utils/resultsMetric';
import { formatSampleSize } from '../utils/sampleSize';
import { ConfidenceIntervalCellContent, ConfidenceIntervalCellHeader } from './ConfidenceInterval';

enum ColumnKey {
  Variant = 'variant',
  Metric = 'metric',
  ConfidenceInterval = 'confidenceInterval',
}

const MetricColumnConfig: TableColumnConfig<ColumnKey> = {
  columnKey: ColumnKey.Metric,
  columnType: ColumnType.Number,
  titleKey: translationKey(
    'Title.Column.Metric',
    TranslationNamespace.UniverseConfigAndExperimentation,
  ),
};

export type CellDataWithConfidenceInterval = {
  cellData: TableValueTypes[ColumnType.Number];
  variantName: string;
  /**
   * The number of users in the variant (within the segment, for a segment's intervals), shown
   * under the variant name.
   */
  variantSampleSize?: number;
  confidenceInterval: [number, number];
  liftPercentage?: number;
};

export type ConfidenceIntervalTableProps = {
  metric: ResultsMetric;
  statSigThreshold: number;
  /** Set together when the intervals are for one segment of a segmentation breakdown. */
  dimension?: FormattedText;
  segment?: FormattedText;
  orderedCellDataWithConfidenceInterval: Array<[string, CellDataWithConfidenceInterval]>;
};

const confidenceIntervalPadding = '56px';
// Keep the percentage axis nonzero when all intervals and lifts are zero.
const MINIMUM_AXIS_STEP = 0.01;

const useStyles = makeStyles()((theme) => ({
  tableHeaderCell: {
    paddingTop: '0',
    paddingBottom: '0',
  },
  tableHeaderRow: {
    borderTop: '1px solid',
    borderTopColor: theme.palette.components.divider,
  },
  confidenceIntervalCell: {
    width: '80%',
    minWidth: '300px',
    position: 'relative',
    paddingLeft: confidenceIntervalPadding,
    paddingRight: confidenceIntervalPadding,
  },
  confidenceIntervalCellZeroIndicatorTrack: {
    position: 'absolute',
    top: '0',
    bottom: '0',
    left: confidenceIntervalPadding,
    right: confidenceIntervalPadding,
    pointerEvents: 'none',
  },
  confidenceIntervalCellZeroIndicator: {
    position: 'absolute',
    top: '0',
    height: '100%',
    borderLeft: `1px dotted ${theme.palette.content.disabled}`,
  },
}));

const ConfidenceIntervalTable: FC<ConfidenceIntervalTableProps> = ({
  metric,
  statSigThreshold,
  orderedCellDataWithConfidenceInterval,
}) => {
  const {
    classes: {
      tableHeaderCell,
      confidenceIntervalCell,
      tableHeaderRow,
      confidenceIntervalCellZeroIndicator,
      confidenceIntervalCellZeroIndicatorTrack,
    },
    cx,
  } = useStyles();
  const { translate } = useTranslationWrapper(useTranslation());
  const locale = useLocale();
  const theme = useTheme();
  const { isPositiveGood } = getAnalyticsMetricDisplayConfig(resultsMetricRaqiMetric(metric));

  const marks = useMemo(() => {
    let globalMax = Math.max(statSigThreshold, 0);
    let globalMin = Math.max(-statSigThreshold, 0);

    orderedCellDataWithConfidenceInterval.forEach(
      ([, { confidenceInterval, cellData, liftPercentage }]) => {
        const [localMin, localMax] = confidenceInterval;

        if (Number.isFinite(localMin)) {
          if (localMin < 0) {
            globalMin = Math.max(globalMin, -localMin);
          } else {
            globalMax = Math.max(globalMax, localMin);
          }
        }
        if (Number.isFinite(localMax)) {
          if (localMax > 0) {
            globalMax = Math.max(globalMax, localMax);
          } else {
            globalMin = Math.max(globalMin, -localMax);
          }
        }

        // Include the point-estimate lift so its marker stays inside the visible axis.
        if (liftPercentage !== undefined || cellData.comparisonChipSpec) {
          const chipLift = cellData.comparisonChipSpec;
          const liftSigned =
            liftPercentage ?? (chipLift?.isUp ? 1 : -1) * (chipLift?.percentage ?? 0);
          const liftMagnitude = Math.abs(liftSigned);
          if (liftSigned < 0) {
            globalMin = Math.max(globalMin, liftMagnitude);
          } else {
            globalMax = Math.max(globalMax, liftMagnitude);
          }
        }
      },
    );

    const maxNumberOfSteps = 2;
    const stepSize = Math.max(
      MINIMUM_AXIS_STEP,
      Math.ceil((Math.max(globalMax, globalMin) * 100) / maxNumberOfSteps) / 100,
    );
    const results = [0];
    if (stepSize > 0) {
      while (results[results.length - 1] <= globalMax) {
        results.push(results[results.length - 1] + stepSize);
      }
      while (results[0] >= -globalMin) {
        results.unshift(results[0] - stepSize);
      }
    }

    return results;
  }, [orderedCellDataWithConfidenceInterval, statSigThreshold]);

  const rows = useMemo(() => {
    const minMark = marks[0];
    const maxMark = marks[marks.length - 1];

    // Position of target threshold along the slider axis
    const targetAxisAlpha = (statSigThreshold - minMark) / (maxMark - minMark);

    return orderedCellDataWithConfidenceInterval.map(
      ([
        variantId,
        { cellData, variantName, variantSampleSize, confidenceInterval, liftPercentage },
      ]) => {
        let confidenceIntervalContent: React.ReactNode | null = null;

        // Clamp non-finite CI bounds
        const [rawMin, rawMax] = confidenceInterval;
        const isMinUnbounded = !Number.isFinite(rawMin);
        const isMaxUnbounded = !Number.isFinite(rawMax);
        const clampedInterval: [number, number] = [
          isMinUnbounded ? minMark : rawMin,
          isMaxUnbounded ? maxMark : rawMax,
        ];

        if (!cellData.comparisonChipSpec) {
          confidenceIntervalContent = Number.isNaN(cellData.value) ? null : (
            <ConfidenceIntervalCellContent
              marks={marks}
              metricValueLiftPercentage={liftPercentage ?? 0}
              isPositiveGood={isPositiveGood}
              interval={clampedInterval}
              isMinUnbounded={isMinUnbounded}
              isMaxUnbounded={isMaxUnbounded}
              statSigThreshold={statSigThreshold}
            />
          );
        } else {
          const metricValueLiftPercentage =
            liftPercentage ??
            (cellData.comparisonChipSpec.isUp
              ? cellData.comparisonChipSpec.percentage
              : -cellData.comparisonChipSpec.percentage);

          confidenceIntervalContent = (
            <ConfidenceIntervalCellContent
              marks={marks}
              metricValueLiftPercentage={metricValueLiftPercentage}
              isPositiveGood={isPositiveGood}
              interval={clampedInterval}
              isMinUnbounded={isMinUnbounded}
              isMaxUnbounded={isMaxUnbounded}
              statSigThreshold={statSigThreshold}
            />
          );
        }

        return (
          <TableRow key={variantId} data-testid={`variant-row-${variantId}`}>
            <TableCell data-testid={`variant-name-${variantId}`}>
              {variantName}
              {variantSampleSize !== undefined && (
                <div
                  className='text-caption-medium content-muted'
                  data-testid={`variant-sample-size-${variantId}`}>
                  {translate(
                    translationKey(
                      'Label.ConfidenceIntervalDialog.VariantSampleSize',
                      TranslationNamespace.UniverseConfigAndExperimentation,
                    ),
                    { count: formatSampleSize(variantSampleSize, { locale, translate }) },
                  )}
                </div>
              )}
            </TableCell>
            <TableCell
              data-testid={`metric-value-${variantId}`}
              style={formatCellBackgroundStyle(cellData, MetricColumnConfig, theme)}
              align='right'>
              {formatCellContent(cellData, MetricColumnConfig, locale, translate)}
            </TableCell>
            <TableCell
              classes={{ root: confidenceIntervalCell }}
              data-testid={`confidence-interval-${variantId}`}>
              {confidenceIntervalContent}
              {/** a dotted vertical line indicating where 0 percent is */}
              <span className={confidenceIntervalCellZeroIndicatorTrack}>
                <span
                  className={confidenceIntervalCellZeroIndicator}
                  style={{ left: `${targetAxisAlpha * 100}%` }}
                />
              </span>
            </TableCell>
          </TableRow>
        );
      },
    );
  }, [
    orderedCellDataWithConfidenceInterval,
    isPositiveGood,
    theme,
    locale,
    translate,
    confidenceIntervalCell,
    confidenceIntervalCellZeroIndicator,
    confidenceIntervalCellZeroIndicatorTrack,
    marks,
    statSigThreshold,
  ]);

  return (
    <TableContainer data-testid='confidence-interval-table-container'>
      <Table>
        <TableHead>
          <TableRow
            classes={{ root: tableHeaderRow }}
            data-testid='confidence-interval-table-header-row'>
            <TableCell classes={{ root: tableHeaderCell }} data-testid='header-variant'>
              {translate(
                translationKey(
                  'Title.Column.Variant',
                  TranslationNamespace.UniverseConfigAndExperimentation,
                ),
              )}
            </TableCell>
            <TableCell
              align='right'
              classes={{ root: tableHeaderCell }}
              data-testid='header-metric'>
              {resultsMetricLabel(metric, translate)}
            </TableCell>
            <TableCell
              classes={{ root: cx(tableHeaderCell, confidenceIntervalCell) }}
              data-testid='header-confidence-interval'>
              <ConfidenceIntervalCellHeader
                marks={marks}
                targetMark={statSigThreshold !== 0 ? statSigThreshold : undefined}
              />
            </TableCell>
          </TableRow>
        </TableHead>
        <TableBody data-testid='confidence-interval-table-body'>{rows}</TableBody>
      </Table>
    </TableContainer>
  );
};

export default ConfidenceIntervalTable;
