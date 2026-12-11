'use memo';

import type { FC } from 'react';
import { useCallback } from 'react';
import { AnalyticsSingleDateControl, AnalyticsSingleDateType } from '@rbx/creator-analytics/core';
import { Grid } from '@rbx/ui';
import { useAnalyticsCurrentSingleDateBundle } from '@modules/charts-generic/context/AnalyticsQuerySingleDateBundleContext';
import useLocale from '@modules/charts-generic/context/useLocale';
import SingleDateType from '@modules/charts-generic/enums/SingleDateType';
import useAnalyticsDescriptorTranslate from '../../hooks/useAnalyticsDescriptorTranslate';
import useRAQIV2TranslationDependencies from '../../hooks/useRAQIV2TranslationDependencies';
import useAnalyticsPageControlBarStyles from './ExperienceAnalyticsPageControlBar.styles';

type ExperienceAnalyticsPageSingleDateControlProps = {
  singleDateOptions: SingleDateType[];
};

const toSingleDateType = (value: AnalyticsSingleDateType): SingleDateType => {
  switch (value) {
    case AnalyticsSingleDateType.MostRecent:
      return SingleDateType.MostRecent;
    case AnalyticsSingleDateType.SevenDaysAgo:
      return SingleDateType.SevenDaysAgo;
    case AnalyticsSingleDateType.ThirtyDaysAgo:
      return SingleDateType.ThirtyDaysAgo;
    case AnalyticsSingleDateType.SixtyDaysAgo:
      return SingleDateType.SixtyDaysAgo;
    case AnalyticsSingleDateType.NinetyDaysAgo:
      return SingleDateType.NinetyDaysAgo;
    case AnalyticsSingleDateType.ThreeSixtyFiveDaysAgo:
      return SingleDateType.ThreeSixtyFiveDaysAgo;
    case AnalyticsSingleDateType.Custom:
      return SingleDateType.Custom;
    default: {
      const exhaustive: never = value;
      throw new Error(`Unknown single date type: ${String(exhaustive)}`);
    }
  }
};

const ExperienceAnalyticsPageSingleDateControl: FC<
  ExperienceAnalyticsPageSingleDateControlProps
> = ({ singleDateOptions }) => {
  const locale = useLocale();
  const { translate } = useRAQIV2TranslationDependencies();
  const { date, onChangeDate, minStartDate, maxEndDate, singleDateType, onChangeDateType } =
    useAnalyticsCurrentSingleDateBundle();
  const {
    classes: { foundationControlBarSelector },
  } = useAnalyticsPageControlBarStyles();

  const translateLabel = useAnalyticsDescriptorTranslate(translate);

  const handleDateTypeChange = useCallback(
    (nextType: AnalyticsSingleDateType) => {
      onChangeDateType(toSingleDateType(nextType));
    },
    [onChangeDateType],
  );

  if (singleDateOptions?.length === 1) {
    return null;
  }

  return (
    <Grid item>
      <AnalyticsSingleDateControl
        singleDateOptions={singleDateOptions}
        singleDateType={singleDateType}
        date={date}
        minStartDate={minStartDate}
        maxEndDate={maxEndDate}
        locale={locale}
        className={foundationControlBarSelector}
        translateLabel={translateLabel}
        onChangeDate={onChangeDate}
        onChangeDateType={handleDateTypeChange}
      />
    </Grid>
  );
};

export default ExperienceAnalyticsPageSingleDateControl;
