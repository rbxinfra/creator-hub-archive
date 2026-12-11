'use memo';

import type { FC } from 'react';
import { RAQIV2DateRangeType } from '@rbx/creator-analytics/configured';
import { Grid } from '@rbx/ui';
import ChartConfiguratorDateRangeControl from '../../components/chartConfigurator/components/ChartConfiguratorDateRangeControl';
import useAnalyticsPageControlBarStyles from './ExperienceAnalyticsPageControlBar.styles';

const defaultDateRangeOptions: readonly RAQIV2DateRangeType[] = [
  RAQIV2DateRangeType.Last7Days,
  RAQIV2DateRangeType.Last28Days,
  RAQIV2DateRangeType.Last56Days,
  RAQIV2DateRangeType.Last90Days,
  RAQIV2DateRangeType.Custom,
];

type AnalyticsPageDateRangeControlProps = {
  dateRangeOptions?: readonly RAQIV2DateRangeType[];
  hideCustomRange?: boolean;
};

const AnalyticsPageDateRangeControl: FC<AnalyticsPageDateRangeControlProps> = ({
  dateRangeOptions,
  hideCustomRange,
}) => {
  const {
    classes: { foundationControlBarSelector },
  } = useAnalyticsPageControlBarStyles();

  return (
    <Grid item>
      <ChartConfiguratorDateRangeControl
        dateRangeOptions={dateRangeOptions ?? defaultDateRangeOptions}
        hideCustomRange={hideCustomRange}
        className={foundationControlBarSelector}
      />
    </Grid>
  );
};

export default AnalyticsPageDateRangeControl;
