'use memo';

import type { FunctionComponent, PropsWithChildren } from 'react';
import React, { useMemo } from 'react';
import { AnalyticsHostProvider } from '@rbx/creator-analytics/core';
import { analyticsQueryGatewayApi } from '@modules/clients/analytics/analyticsQueryGateway';
import { creatorHubAnalyticsLinks } from '../constants/creatorHubAnalyticsLinks';
import reportAnalyticsRequestError from '../hooks/reportAnalyticsRequestError';
import { useRAQIV2ExecutionScope } from '../hooks/useRAQIV2ExecutionScope';
import useRAQIV2TranslationDependencies from '../hooks/useRAQIV2TranslationDependencies';
import { toCoreTranslate, toCorePendingTranslation } from '../utils/descriptorToTranslationKey';

const CreatorHubAnalyticsHostBridge: FunctionComponent<PropsWithChildren> = ({ children }) => {
  const executionScope = useRAQIV2ExecutionScope();
  const {
    locale,
    translate: translateAnalyticsKey,
    tPendingTranslation: pendingTranslateAnalyticsKey,
    countryNamesMap,
    localesMap,
    thumbnailUrlsMap,
    universeNamesMap,
    avatarItemNamesMap,
    announcementNamesMap,
    developerProductNamesMap,
  } = useRAQIV2TranslationDependencies();

  const translate = useMemo(() => toCoreTranslate(translateAnalyticsKey), [translateAnalyticsKey]);
  const pendingTranslate = useMemo(
    () => toCorePendingTranslation(pendingTranslateAnalyticsKey),
    [pendingTranslateAnalyticsKey],
  );

  const entityMaps = useMemo(
    () => ({
      countryNamesMap,
      localesMap,
      thumbnailUrlsMap,
      universeNamesMap,
      avatarItemNamesMap,
      announcementNamesMap,
      developerProductNamesMap,
    }),
    [
      announcementNamesMap,
      avatarItemNamesMap,
      countryNamesMap,
      developerProductNamesMap,
      localesMap,
      thumbnailUrlsMap,
      universeNamesMap,
    ],
  );

  return (
    <AnalyticsHostProvider
      locale={locale}
      isLuobu={process.env.buildTarget === 'luobu'}
      translate={translate}
      tPendingTranslation={pendingTranslate}
      {...creatorHubAnalyticsLinks}
      entityMaps={entityMaps}
      onError={reportAnalyticsRequestError}
      queryGatewayApi={analyticsQueryGatewayApi}
      queryScopeKey={executionScope}>
      {children}
    </AnalyticsHostProvider>
  );
};

export default CreatorHubAnalyticsHostBridge;
