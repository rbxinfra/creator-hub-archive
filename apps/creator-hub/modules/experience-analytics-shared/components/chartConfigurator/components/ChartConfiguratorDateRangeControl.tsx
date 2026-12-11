'use memo';

import type { FC } from 'react';
import { useCallback } from 'react';
import { ConfiguredDateRangeControl } from '@rbx/creator-analytics/configured';
import { RAQIV2DateRangeType } from '@rbx/creator-hub-analytics-config';
import { useAnalyticsCurrentDateRangeBundle } from '@modules/charts-generic/context/AnalyticsQueryDateRangeBundleContext';
import useLocale from '@modules/charts-generic/context/useLocale';
import useAnalyticsDescriptorTranslate from '../../../hooks/useAnalyticsDescriptorTranslate';
import useRAQIV2TranslationDependencies from '../../../hooks/useRAQIV2TranslationDependencies';

type ChartConfiguratorDateRangeControlProps = {
  dateRangeOptions: readonly RAQIV2DateRangeType[];
  className?: string;
  hideCustomRange?: boolean;
  onChangePreset?: (rangeType: RAQIV2DateRangeType) => void;
  onChangeCustomRange?: (startDate: Date, endDate: Date) => void;
};

const ChartConfiguratorDateRangeControl: FC<ChartConfiguratorDateRangeControlProps> = ({
  dateRangeOptions,
  className,
  hideCustomRange = false,
  onChangePreset,
  onChangeCustomRange,
}) => {
  const locale = useLocale();
  const { translate } = useRAQIV2TranslationDependencies();
  const {
    rangeType,
    onChangeRangeType,
    startDate,
    endDate,
    minStartDate,
    maxEndDate,
    onChangeDateRangeParams,
    maxRangeDays,
  } = useAnalyticsCurrentDateRangeBundle();

  const translateLabel = useAnalyticsDescriptorTranslate(translate);

  const changeCustomRange = useCallback(
    (start: Date, end: Date) => onChangeDateRangeParams(start, end, RAQIV2DateRangeType.Custom),
    [onChangeDateRangeParams],
  );

  return (
    <ConfiguredDateRangeControl
      dateRangeOptions={dateRangeOptions}
      rangeType={rangeType}
      startDate={startDate}
      endDate={endDate}
      minStartDate={minStartDate}
      maxEndDate={maxEndDate}
      maxRangeDays={maxRangeDays}
      locale={locale}
      className={className}
      hideCustomRange={hideCustomRange}
      translateLabel={translateLabel}
      onChangeCustomRange={onChangeCustomRange ?? changeCustomRange}
      onChangeRangeType={onChangePreset ?? onChangeRangeType}
    />
  );
};

export default ChartConfiguratorDateRangeControl;
