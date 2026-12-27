'use memo';

import { useMemo } from 'react';
import { useTranslation } from '@rbx/intl';
import useTranslationWrapper from '@modules/analytics-translations/useTranslationWrapper';
import { translationKey } from '@modules/analytics-translations/wrapperFunctions';
import {
  BannerCategory,
  resolveBannerTitle,
} from '@modules/charts-generic/components/StatusBanner';
import { useIsGeneralBreakglassBannerOn } from '@modules/experience-analytics-shared/components/Banners/GeneralBreakglassBanner';
import { useIsMonetizationBreakglassBannerOn } from '@modules/experience-analytics-shared/components/Banners/MonetizationBreakglassBanner';
import {
  BannerCustomTarget,
  generalDataDelayedTitle,
  monetizationDataDelayedTitle,
} from '@modules/experience-analytics-shared/constants/statusConfig';
import { useUniverseResource } from '@modules/experience-analytics-shared/hooks/useChartResourceProvider';
import { useAnalyticsBannerConfiguration } from '@modules/experience-analytics-shared/hooks/useStatusConfiguration';
import { TranslationNamespace } from '@modules/miscellaneous/localization';
import type { UnifiedAlertItem } from '@modules/unified-alerts/types';
import { ExperienceOverviewAlertId } from '../ExperienceOverviewAlertIds';
import mapBannerConfigToAlertItem from '../utils/mapBannerConfigToAlertItem';

const experienceOverviewBannerTargets = [BannerCustomTarget.AnalyticOverviews];

const useGetDataIssueAlertItems = (): UnifiedAlertItem[] => {
  const { id: universeId } = useUniverseResource();
  const { data: activeDataIssueBanners } = useAnalyticsBannerConfiguration(
    experienceOverviewBannerTargets,
    universeId,
    BannerCategory.DataIssue,
  );
  const isGeneralBreakglassBannerOn = useIsGeneralBreakglassBannerOn();
  const isMonetizationBreakglassBannerOn = useIsMonetizationBreakglassBannerOn();

  const { translate, tPendingTranslation } = useTranslationWrapper(useTranslation());

  return useMemo((): UnifiedAlertItem[] => {
    // Priority order: Backend-defined banners > General Breakglass > Monetization Breakglass
    if (activeDataIssueBanners.length > 0) {
      return activeDataIssueBanners.map((banner) =>
        mapBannerConfigToAlertItem(banner, translate, tPendingTranslation),
      );
    }

    if (isGeneralBreakglassBannerOn) {
      return [
        {
          id: ExperienceOverviewAlertId.GeneralBreakglass,
          title: resolveBannerTitle(generalDataDelayedTitle, translate, tPendingTranslation),
          description: translate(
            translationKey('Description.GeneralBreakglassBanner', TranslationNamespace.Analytics),
          ),
          dismissible: false,
        },
      ];
    }

    if (isMonetizationBreakglassBannerOn) {
      return [
        {
          id: ExperienceOverviewAlertId.MonetizationBreakglass,
          title: resolveBannerTitle(monetizationDataDelayedTitle, translate, tPendingTranslation),
          description: translate(
            translationKey(
              'Description.MonetizationBreakglassBanner',
              TranslationNamespace.Analytics,
            ),
          ),
          dismissible: false,
        },
      ];
    }

    return [];
  }, [
    activeDataIssueBanners,
    isGeneralBreakglassBannerOn,
    isMonetizationBreakglassBannerOn,
    translate,
    tPendingTranslation,
  ]);
};

export default useGetDataIssueAlertItems;
