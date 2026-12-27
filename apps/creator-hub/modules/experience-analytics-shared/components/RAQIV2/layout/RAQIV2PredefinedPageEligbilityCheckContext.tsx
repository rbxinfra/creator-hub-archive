'use memo';

import type { FC, ReactNode } from 'react';
import React from 'react';
import { Grid, Typography } from '@rbx/ui';
import { AnalyticsPageLayout } from '@modules/charts-generic/layout/AnalyticsPageLayout';
import Link from '@modules/miscellaneous/components/CreatorDashboardLink';
import useIsPageContentEligible from '../../../hooks/useIsPageContentEligible';
import useRAQIV2TranslationDependencies from '../../../hooks/useRAQIV2TranslationDependencies';
import type { RAQIV2PageConfig } from '../../../types/RAQIV2PageConfig';
import PageLevelPreControlComponents from './PageLevelPreControlComponents';
import useRAQIV2PredefinedPageControlsBundle from './useRAQIV2PredefinedPageControlsBundle';

const RAQIV2PredefinedPageEligibilityCheckContext: FC<
  React.PropsWithChildren<{ config: RAQIV2PageConfig }>
> = ({ config, children }) => {
  const { eligibility } = config;
  const { title, description } = useRAQIV2PredefinedPageControlsBundle(config);
  const { translate, translateHTML } = useRAQIV2TranslationDependencies();

  const hasEligibilityConfig = !!eligibility;
  const isEligible = useIsPageContentEligible(eligibility) || !hasEligibilityConfig;

  if (eligibility && !isEligible) {
    const { key, link } = eligibility.ineligibleMessage;
    const heroElement =
      eligibility.ignorePreControlComponents && config.preControlCharts?.length ? (
        <PageLevelPreControlComponents preControlComponents={config.preControlCharts} />
      ) : undefined;
    const ineligibleMessage = link
      ? translateHTML(key, [
          {
            opening: 'linkStart',
            closing: 'linkEnd',
            content: (chunks: ReactNode) => (
              <Link href={link} color='inherit' underline='always'>
                {chunks}
              </Link>
            ),
          },
        ])
      : translate(key);
    return (
      <AnalyticsPageLayout title={title} description={description} heroElement={heroElement}>
        <Grid item key='ineligibleMessage'>
          <Typography>{ineligibleMessage}</Typography>
        </Grid>
      </AnalyticsPageLayout>
    );
  }
  return children;
};

export default RAQIV2PredefinedPageEligibilityCheckContext;
