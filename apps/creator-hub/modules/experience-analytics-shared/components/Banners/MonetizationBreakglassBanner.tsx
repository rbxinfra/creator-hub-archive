'use memo';

import React, { useMemo } from 'react';
import { useFlag } from '@rbx/flags';
import { useTranslation } from '@rbx/intl';
import { isMonetizationBreakGlassBannerEnabled as isMonetizationBreakGlassBannerEnabledFlag } from '@generated/flags/creatorAnalytics';
import useTranslationWrapper from '@modules/analytics-translations/useTranslationWrapper';
import { translationKey } from '@modules/analytics-translations/wrapperFunctions';
import { resolveBannerTitle } from '@modules/charts-generic/components/StatusBanner';
import { TranslationNamespace } from '@modules/miscellaneous/localization';
import { monetizationDataDelayedTitle } from '../../constants/statusConfig';
import GenericAnalyticsBreakglassBanner from './GenericAnalyticsBreakglassBanner';

export const useIsMonetizationBreakglassBannerOn = () => {
  const { ready, value: isMonetizationBreakGlassBannerEnabled } = useFlag(
    isMonetizationBreakGlassBannerEnabledFlag,
  );
  return ready && isMonetizationBreakGlassBannerEnabled;
};

const MonetizationBreakglassBanner: React.FC = () => {
  const { translate, tPendingTranslation } = useTranslationWrapper(useTranslation());
  const { titleText, contentText } = useMemo(
    () => ({
      titleText: resolveBannerTitle(monetizationDataDelayedTitle, translate, tPendingTranslation),
      contentText: translate(
        translationKey('Description.MonetizationBreakglassBanner', TranslationNamespace.Analytics),
      ),
    }),
    [translate, tPendingTranslation],
  );

  return <GenericAnalyticsBreakglassBanner titleText={titleText} contentText={contentText} />;
};

export default MonetizationBreakglassBanner;
