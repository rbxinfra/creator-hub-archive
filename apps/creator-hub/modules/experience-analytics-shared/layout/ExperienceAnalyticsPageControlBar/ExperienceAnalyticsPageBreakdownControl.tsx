'use memo';

import { useCallback } from 'react';
import { ConfiguredBreakdownControl } from '@rbx/creator-analytics/configured';
import type { TRAQIV2Dimension } from '@rbx/creator-hub-analytics-config';
import { Grid } from '@rbx/ui';
import getDimensionRenderer from '../../components/getDimensionRenderer';
import {
  useAnalyticsCurrentBreakdownBundle,
  useAnalyticsCurrentBreakdownBundleUnfiltered,
} from '../../context/AnalyticsCurrentBreakdownBundleProvider';
import useAnalyticsDescriptorTranslate from '../../hooks/useAnalyticsDescriptorTranslate';
import useRAQIV2TranslationDependencies from '../../hooks/useRAQIV2TranslationDependencies';
import useAnalyticsPageControlBarStyles from './ExperienceAnalyticsPageControlBar.styles';

const ExperienceAnalyticsPageBreakdownControl = ({
  dimensions: givenBreakdownOrdering,
}: {
  dimensions: ReadonlyArray<TRAQIV2Dimension>;
}) => {
  const { translate } = useRAQIV2TranslationDependencies();
  const {
    classes: { foundationControlBarSelector },
  } = useAnalyticsPageControlBarStyles();
  const { breakdown: pageBreakdownUnfiltered } = useAnalyticsCurrentBreakdownBundleUnfiltered();
  const { breakdown, setBreakdown } = useAnalyticsCurrentBreakdownBundle(givenBreakdownOrdering);

  const translateLabel = useAnalyticsDescriptorTranslate(translate);

  const resolveDimensionLabel = useCallback(
    (dimension: TRAQIV2Dimension) => translate(getDimensionRenderer(dimension).name),
    [translate],
  );

  return (
    <Grid item>
      <ConfiguredBreakdownControl
        dimensions={givenBreakdownOrdering}
        selectedBreakdown={breakdown}
        unfilteredBreakdown={pageBreakdownUnfiltered}
        onChangeBreakdown={setBreakdown}
        translateLabel={translateLabel}
        resolveDimensionLabel={resolveDimensionLabel}
        className={foundationControlBarSelector}
      />
    </Grid>
  );
};

export default ExperienceAnalyticsPageBreakdownControl;
