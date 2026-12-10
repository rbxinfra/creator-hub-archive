'use memo';

import type { FunctionComponent, PropsWithChildren } from 'react';
import React, { useCallback, useMemo } from 'react';
import {
  AnalyticsHostProvider,
  type PendingTranslationFormatter,
  type TranslationDescriptor,
} from '@rbx/creator-analytics/core';
import { analyticsQueryGatewayApi } from '@modules/clients/analytics/analyticsQueryGateway';
import { creatorHubAnalyticsLinks } from '../constants/creatorHubAnalyticsLinks';
import { useRAQIV2ExecutionScope } from '../hooks/useRAQIV2ExecutionScope';
import useRAQIV2TranslationDependencies from '../hooks/useRAQIV2TranslationDependencies';
import { descriptorToTranslationKey } from '../utils/descriptorToTranslationKey';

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

  const translate = useCallback(
    (descriptor: TranslationDescriptor, params?: Readonly<Record<string, string>>): string =>
      translateAnalyticsKey(descriptorToTranslationKey(descriptor), params),
    [translateAnalyticsKey],
  );

  const pendingTranslate = useCallback<PendingTranslationFormatter>(
    (english, description, descriptor, params) =>
      pendingTranslateAnalyticsKey(
        english,
        description,
        descriptorToTranslationKey(descriptor),
        params,
      ),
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
      translate={translate}
      tPendingTranslation={pendingTranslate}
      {...creatorHubAnalyticsLinks}
      entityMaps={entityMaps}
      queryGatewayApi={analyticsQueryGatewayApi}
      queryScopeKey={executionScope}>
      {children}
    </AnalyticsHostProvider>
  );
};

export default CreatorHubAnalyticsHostBridge;
