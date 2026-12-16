'use memo';

import { lazy, Suspense } from 'react';
import { withTranslation } from '@rbx/intl';
import { CircularProgress } from '@rbx/ui';
import { isAnalyticsEngagementSduiEnabled } from '@generated/flags/creatorAnalytics';
import useFlagWithReadinessTimeout from '@modules/experience-analytics-shared/hooks/useFlagWithReadinessTimeout';
import { EmptyGrid } from '@modules/miscellaneous/components';
import { TranslationNamespace } from '@modules/miscellaneous/localization';

const EngagementConfiguredView = lazy(() => import('./EngagementConfiguredView'));
const EngagementSduiPage = lazy(() => import('./EngagementSduiPage'));

export const EngagementSduiFlagReadinessTimeoutMs = 5_000;

const EngagementPageRAQIV2 = () => {
  const { ready, value: isSduiEnabled } = useFlagWithReadinessTimeout(
    isAnalyticsEngagementSduiEnabled,
    EngagementSduiFlagReadinessTimeoutMs,
  );
  const loading = (
    <EmptyGrid>
      <CircularProgress />
    </EmptyGrid>
  );

  if (!ready) {
    return loading;
  }

  return (
    <Suspense fallback={loading}>
      {isSduiEnabled ? <EngagementSduiPage /> : <EngagementConfiguredView />}
    </Suspense>
  );
};
export default withTranslation(EngagementPageRAQIV2, [
  TranslationNamespace.Analytics,
  TranslationNamespace.Controls,
  TranslationNamespace.Error,
  TranslationNamespace.Navigation,
]);
