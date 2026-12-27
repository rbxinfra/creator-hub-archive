import type { FC } from 'react';
import { Fragment, useCallback, useMemo } from 'react';
import { ChartLegendSwatch, PieChart, SingleChartCardContainer } from '@rbx/analytics-ui';
import { RAQIV2Dimension } from '@rbx/creator-analytics/configured';
import { translationKey } from '@modules/analytics-translations/wrapperFunctions';
import {
  type NumericChartSummaryItemSpec,
  SummaryValueType,
} from '@modules/charts-generic/charts/ChartSummaryItem';
import useChartSummarySpecs from '@modules/charts-generic/charts/hooks/useChartSummarySpecs';
import {
  type TFormattingSpec,
  formatNumberWithSpec,
} from '@modules/charts-generic/charts/numberFormatters';
import {
  integerFormattingSpec,
  wholePercentageFormattingSpec,
} from '@modules/charts-generic/constants/analyticsNumberFormattingSpec';
import ChartSummaryType from '@modules/charts-generic/enums/ChartSummaryType';
import genericChartStateToChartAbnormalState from '@modules/experience-analytics-shared/components/RAQIV2/genericChartStateToChartAbnormalState';
import useRAQIV2TranslationDependencies from '@modules/experience-analytics-shared/hooks/useRAQIV2TranslationDependencies';
import type RAQIV2ChartContext from '@modules/experience-analytics-shared/types/RAQIV2ChartContext';
import { TranslationNamespace } from '@modules/miscellaneous/localization';
import useStartPlaceJoins from '../../hooks/useStartPlaceJoins';
import { getJoinsByPlace } from '../../utils/startPlaceChartData';

const PieChartHeight = 200;

// Significant digits keep a small place's share visible, like 0.4% for 4 joins in 1,000, and
// large shares whole, like 42%.
const ShareSignificantDigits = 2;

const ShareFormattingSpec: TFormattingSpec = {
  ...wholePercentageFormattingSpec,
  numberFormatOptions: { style: 'percent', maximumSignificantDigits: ShareSignificantDigits },
};

type JoinsByPlaceCardProps = {
  chartContext: RAQIV2ChartContext;
};

const JoinsByPlaceCard: FC<JoinsByPlaceCardProps> = ({ chartContext }) => {
  const translationDependencies = useRAQIV2TranslationDependencies();
  const { translate, tPendingTranslation } = translationDependencies;
  const { series, chartState, onChartDependencyStatus } = useStartPlaceJoins(
    chartContext,
    RAQIV2Dimension.Place,
  );

  const places = useMemo(
    () =>
      getJoinsByPlace(
        series,
        translate(translationKey('Label.Other', TranslationNamespace.Analytics)),
      ),
    [series, translate],
  );
  const totalJoins = places.reduce((sum, { joins }) => sum + joins, 0);

  const title = translate(
    translationKey('Label.Metric.StartPlaceOverrideJoins', TranslationNamespace.Matchmaking),
  );

  const summary: NumericChartSummaryItemSpec[] = useMemo(
    () => [
      {
        summaryValueType: SummaryValueType.Numeric,
        summaryType: ChartSummaryType.Total,
        value: totalJoins,
        formattingSpec: integerFormattingSpec,
        specificLabel: tPendingTranslation(
          'Total joins',
          'Label above the number of joins in the selected dates on the Joins by place chart',
          translationKey('Label.StartPlaceTotalJoins', TranslationNamespace.Matchmaking),
          undefined,
          { fallbackToEnglishWhenMissing: true },
        ),
        correspondingBreakdowns: [],
      },
    ],
    [tPendingTranslation, totalJoins],
  );
  const chartSummarySpecs = useChartSummarySpecs(summary);

  const abnormalState = useMemo(
    () =>
      genericChartStateToChartAbnormalState({
        state: chartState,
        hasNoData: totalJoins === 0,
        translate,
        tPendingTranslation,
      }),
    [chartState, tPendingTranslation, totalJoins, translate],
  );

  const formatJoinCount = useCallback(
    (joins: number) => {
      const count = formatNumberWithSpec(joins, integerFormattingSpec, translationDependencies);
      return joins === 1
        ? tPendingTranslation(
            '{count} join',
            'Number of joins that started in a place, in the Joins by place chart. {count} is 1.',
            translationKey('Label.StartPlaceJoinCount', TranslationNamespace.Matchmaking),
            { count },
            { fallbackToEnglishWhenMissing: true },
          )
        : tPendingTranslation(
            '{count} joins',
            'Number of joins that started in a place, in the Joins by place chart. {count} is a formatted number other than 1.',
            translationKey('Label.StartPlaceJoinCountPlural', TranslationNamespace.Matchmaking),
            { count },
            { fallbackToEnglishWhenMissing: true },
          );
    },
    [tPendingTranslation, translationDependencies],
  );

  const pieData = useMemo(
    () => ({
      series: {
        name: title,
        dataPoints: places.map(({ name, joins }): [string, number] => [name, joins]),
        dataPointColors: places.map(({ color }) => color),
      },
    }),
    [places, title],
  );

  const tooltipFormatters = useMemo(
    () => ({
      formatSeriesKeyForSlice: ({ sliceName }: { sliceName: string }) => sliceName,
      formatSeriesValueForSlice: ({ sliceValue }: { sliceValue: number }) =>
        formatJoinCount(sliceValue),
    }),
    [formatJoinCount],
  );

  return (
    <SingleChartCardContainer
      titleLabel={title}
      titleTooltipLabel={translate(
        translationKey('Description.StartPlaceOverrideJoins', TranslationNamespace.Matchmaking),
      )}
      chartSummarySpecs={chartSummarySpecs}
      abnormalState={abnormalState}
      fillHeight>
      <PieChart
        data={pieData}
        tooltipFormatters={tooltipFormatters}
        height={PieChartHeight}
        // The built-in legend shows only names, so the card draws its own below with each
        // place's share and joins. Temporary until the built-in legend can: WEBMATCH-8180.
        forceHideLegends
        onChartDependencyStatus={onChartDependencyStatus}
      />
      {abnormalState ? null : (
        <div className='grid [grid-template-columns:auto_minmax(0,1fr)_auto_auto] items-center gap-x-small gap-y-small padding-top-large padding-x-small'>
          {places.map(({ key, name, joins, color }) => (
            <Fragment key={key}>
              <ChartLegendSwatch color={color} />
              <span className='text-truncate-end text-body-medium content-default' title={name}>
                {name}
              </span>
              <span className='text-align-x-right text-label-medium content-emphasis'>
                {formatNumberWithSpec(
                  joins / totalJoins,
                  ShareFormattingSpec,
                  translationDependencies,
                )}
              </span>
              <span className='padding-left-medium text-align-x-right text-body-small content-muted'>
                {formatJoinCount(joins)}
              </span>
            </Fragment>
          ))}
        </div>
      )}
    </SingleChartCardContainer>
  );
};

export default JoinsByPlaceCard;
