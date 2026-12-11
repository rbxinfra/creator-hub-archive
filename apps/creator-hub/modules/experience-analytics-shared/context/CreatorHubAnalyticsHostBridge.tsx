'use memo';

import type { FunctionComponent, PropsWithChildren } from 'react';
import React, { useCallback, useMemo } from 'react';
import { AnalyticsHostProvider, type RichTranslationFormatter } from '@rbx/creator-analytics/core';
import { useTranslation, type TTranslationKey, type TTranslationNamespace } from '@rbx/intl';
import { analyticsQueryGatewayApi } from '@modules/clients/analytics/analyticsQueryGateway';
import { creatorHubAnalyticsLinks } from '../constants/creatorHubAnalyticsLinks';
import reportAnalyticsRequestError from '../hooks/reportAnalyticsRequestError';
import { useRAQIV2ExecutionScope } from '../hooks/useRAQIV2ExecutionScope';
import useRAQIV2TranslationDependencies from '../hooks/useRAQIV2TranslationDependencies';
import { toCoreTranslate, toCorePendingTranslation } from '../utils/descriptorToTranslationKey';

const CreatorHubAnalyticsHostBridge: FunctionComponent<PropsWithChildren> = ({ children }) => {
  const executionScope = useRAQIV2ExecutionScope();
  const { translateHTML, translateWithNamespaceHTML } = useTranslation();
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
  const translateRich = useCallback<RichTranslationFormatter>(
    ({ namespace, key }, tags, args) => {
      if (namespace === undefined) {
        return translateHTML(key, tags, args);
      }
      // SDUI descriptors are published independently of this build's static key registry.
      // oxlint-disable-next-line typescript/no-unsafe-type-assertion
      const ns = namespace as TTranslationNamespace;
      // oxlint-disable-next-line typescript/no-unsafe-type-assertion
      return translateWithNamespaceHTML(ns, key as TTranslationKey<typeof ns>, tags, args);
    },
    [translateHTML, translateWithNamespaceHTML],
  );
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
      translateHTML={translateRich}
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
