'use memo';

import type { FC } from 'react';
import { useMemo } from 'react';
import { withTranslation } from '@rbx/intl';
import { Grid } from '@rbx/ui';
import { IXPLayers } from '@modules/clients/ixpExperiments';
import { useIXPParameters } from '@modules/miscellaneous/hooks';
import { TranslationNamespace } from '@modules/miscellaneous/localization';
import UnifiedAlertBanner from '@modules/unified-alerts/components/UnifiedAlertBanner';
import useGetDataIssueAlertItems from './hooks/useGetDataIssueAlertItems';
import useGetExperienceStatusAlertItem from './hooks/useGetExperienceStatusAlertItem';
import useGetModAssistRatingsReadyAlertItem from './hooks/useGetModAssistRatingsReadyAlertItem';
import useGetTcsTextSubmissionLimitAlertItem from './hooks/useGetTcsTextSubmissionLimitAlertItem';
import useGetUnratedExperienceAlertItem from './hooks/useGetUnratedExperienceAlertItem';

const OverviewPageBanners: FC = () => {
  const {
    params: { enableAudienceReachOnOverviewPage },
    isFetched: isIxpFetched,
  } = useIXPParameters(IXPLayers.CreatorHubCreationsPermission);

  const experienceStatusAlert = useGetExperienceStatusAlertItem();
  const dataIssueAlerts = useGetDataIssueAlertItems();
  const unratedExperienceAlert = useGetUnratedExperienceAlertItem();
  const modAssistRatingsReadyAlert = useGetModAssistRatingsReadyAlertItem();
  const tcsTextSubmissionLimitAlert = useGetTcsTextSubmissionLimitAlertItem();

  const allAlerts = useMemo(() => {
    const items = [...dataIssueAlerts];
    if (tcsTextSubmissionLimitAlert) {
      items.unshift(tcsTextSubmissionLimitAlert);
    }
    if (experienceStatusAlert) {
      items.unshift(experienceStatusAlert);
    }
    // Accepting the suggested ratings also rates the experience, so the ratings-ready alert stands
    // in for the unrated one rather than offering a second way to fill in the questionnaire.
    if (modAssistRatingsReadyAlert) {
      items.push(modAssistRatingsReadyAlert);
    } else if (!enableAudienceReachOnOverviewPage && isIxpFetched && unratedExperienceAlert) {
      items.push(unratedExperienceAlert);
    }
    return items;
  }, [
    experienceStatusAlert,
    dataIssueAlerts,
    unratedExperienceAlert,
    modAssistRatingsReadyAlert,
    tcsTextSubmissionLimitAlert,
    enableAudienceReachOnOverviewPage,
    isIxpFetched,
  ]);

  // The overview page lays out its sections as items of a WebBlox Grid container.
  return allAlerts.length > 0 ? (
    <Grid item XSmall={12}>
      <UnifiedAlertBanner alerts={allAlerts} />
    </Grid>
  ) : null;
};

export default withTranslation(OverviewPageBanners, [
  TranslationNamespace.Analytics,
  TranslationNamespace.RegionalPricing,
  TranslationNamespace.Creations,
  TranslationNamespace.DeveloperItem,
]);
