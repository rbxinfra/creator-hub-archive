import { useCallback, useState, useEffect } from 'react';
import { useRouter } from 'next/router';
import { withTranslation } from '@rbx/intl';
import ItemMonetizationClientProvider from '@modules/experience-monetization/context/ItemMonetizationClientProvider';
import { TranslationNamespace } from '@modules/miscellaneous/localization';
import AnalyticsDataBanner from './components/AnalyticsDataBanner';
import AnalyticsPageContentV2 from './components/AnalyticsPageContentV2';
import { AnalyticsViewType } from './utils';

const isAnalyticsViewType = (value: unknown): value is AnalyticsViewType =>
  typeof value === 'string' && (Object.values(AnalyticsViewType) as string[]).includes(value);

const AdsAnalyticsPage = () => {
  const router = useRouter();
  const [analyticsViewType, setAnalyticsViewType] = useState<AnalyticsViewType>(
    AnalyticsViewType.Overview,
  );

  useEffect(() => {
    if (router.isReady) {
      const { adType } = router.query;
      if (isAnalyticsViewType(adType)) {
        // oxlint-disable-next-line react/set-state-in-effect -- pre-existing synchronization of local tab state after router hydration
        setAnalyticsViewType(adType);
      }
    }
  }, [router.isReady, router.query]);

  const handleAnalyticsViewTypeChange = useCallback(
    (newViewType: AnalyticsViewType) => {
      setAnalyticsViewType(newViewType);

      const newQuery = { ...router.query, adType: newViewType };
      void router.push(
        {
          pathname: router.pathname,
          query: newQuery,
        },
        undefined,
        { shallow: true },
      );
    },
    [router],
  );

  return (
    <>
      <AnalyticsDataBanner />
      <ItemMonetizationClientProvider>
        <AnalyticsPageContentV2
          analyticsViewType={analyticsViewType}
          setAnalyticsViewType={handleAnalyticsViewTypeChange}
        />
      </ItemMonetizationClientProvider>
    </>
  );
};

export default withTranslation(AdsAnalyticsPage, [
  TranslationNamespace.Analytics,
  TranslationNamespace.Controls,
  TranslationNamespace.Error,
  TranslationNamespace.ImmersiveAdsAnalytics,
]);
