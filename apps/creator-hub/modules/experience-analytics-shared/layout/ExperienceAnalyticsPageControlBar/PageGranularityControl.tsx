'use memo';

import type { FC } from 'react';
import { useCallback } from 'react';
import { ConfiguredGranularityControl } from '@rbx/creator-analytics/configured';
import type { PendingTranslationFormatter } from '@rbx/creator-analytics/core';
import { useTranslation } from '@rbx/intl';
import { Grid } from '@rbx/ui';
import useTranslationWrapper from '@modules/analytics-translations/useTranslationWrapper';
import useLocale from '@modules/charts-generic/context/useLocale';
import { useAnalyticsCurrentGranularityBundle } from '../../context/AnalyticsCurrentGranularityProvider';
import useAnalyticsDescriptorTranslate from '../../hooks/useAnalyticsDescriptorTranslate';
import type RAQIV2ChartContext from '../../types/RAQIV2ChartContext';
import { descriptorToTranslationKey } from '../../utils/descriptorToTranslationKey';
import type { PageGranularityOption } from '../../utils/getPageGranularityOptions';
import useAnalyticsPageControlBarStyles from './ExperienceAnalyticsPageControlBar.styles';

type PageGranularityControlProps = {
  options: PageGranularityOption[];
  chartContext?: RAQIV2ChartContext;
};

const PageGranularityControl: FC<PageGranularityControlProps> = ({ options, chartContext }) => {
  const { translate, tPendingTranslation: pendingTranslate } =
    useTranslationWrapper(useTranslation());
  const locale = useLocale();
  const { granularity: currentGranularityFromBundle, onChangeGranularity } =
    useAnalyticsCurrentGranularityBundle();
  const currentGranularity = chartContext?.granularity ?? currentGranularityFromBundle;
  const {
    classes: { foundationControlBarSelector },
  } = useAnalyticsPageControlBarStyles();

  const translateLabel = useAnalyticsDescriptorTranslate(translate);

  const translatePending = useCallback<PendingTranslationFormatter>(
    (english, description, descriptor, values) =>
      pendingTranslate(english, description, descriptorToTranslationKey(descriptor), values),
    [pendingTranslate],
  );

  return (
    <Grid item>
      <ConfiguredGranularityControl
        options={options}
        granularity={currentGranularity}
        onChangeGranularity={onChangeGranularity}
        locale={locale}
        translateLabel={translateLabel}
        translatePending={translatePending}
        className={foundationControlBarSelector}
      />
    </Grid>
  );
};

export default PageGranularityControl;
