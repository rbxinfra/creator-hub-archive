'use memo';

import type { FunctionComponent, PropsWithChildren } from 'react';
import React, { useCallback, useMemo } from 'react';
import {
  AnalyticsHostProvider,
  type CoreAnnotationSource,
  type PendingTranslationFormatter,
  type RichTranslationFormatter,
  type TranslationDescriptor,
} from '@rbx/creator-analytics/core';
import { useTranslation, type TTranslationKey, type TTranslationNamespace } from '@rbx/intl';
import makePendingTranslation from '@modules/analytics-translations/tPendingTranslation';
import {
  brandPretranslatedText,
  translationKeyWithoutNamespace,
} from '@modules/analytics-translations/wrapperFunctions';
import { analyticsQueryGatewayApi } from '@modules/clients/analytics/analyticsQueryGatewayApi';
import { creatorHubAnalyticsLinks } from '../constants/creatorHubAnalyticsLinks';
import reportAnalyticsRequestError from '../hooks/reportAnalyticsRequestError';
import { useRAQIV2ExecutionScope } from '../hooks/useRAQIV2ExecutionScope';
import useRAQIV2TranslationDependencies from '../hooks/useRAQIV2TranslationDependencies';

// SDUI descriptors are published independently of this build's static key registry.
const intlKey = (namespace: string, key: string) => {
  // oxlint-disable-next-line typescript/no-unsafe-type-assertion
  const ns = namespace as TTranslationNamespace;
  // oxlint-disable-next-line typescript/no-unsafe-type-assertion
  return [ns, key as TTranslationKey<typeof ns>] as const;
};

// Describe the adapters by their input and output contracts. Only the configured
// page wrapper imports their implementation, which reads the installed catalog.
type HubTranslations = ReturnType<typeof useRAQIV2TranslationDependencies>;
type CoreTranslate = React.ComponentProps<typeof AnalyticsHostProvider>['translate'];
type HostBridgeProps = PropsWithChildren<
  | {
      mode: 'configured';
      annotationSources?: never;
      ChartActions?: never;
      toCoreTranslate: (translate: HubTranslations['translate']) => CoreTranslate;
      toCorePendingTranslation: (
        pending: HubTranslations['tPendingTranslation'],
      ) => PendingTranslationFormatter;
    }
  | {
      mode: 'sdui';
      annotationSources?: readonly CoreAnnotationSource[];
      ChartActions?: React.ComponentProps<typeof AnalyticsHostProvider>['ChartActions'];
      toCoreTranslate?: never;
      toCorePendingTranslation?: never;
    }
>;

const CreatorHubAnalyticsHostBridge: FunctionComponent<HostBridgeProps> = ({
  children,
  mode,
  annotationSources,
  ChartActions,
  toCoreTranslate,
  toCorePendingTranslation,
}) => {
  const executionScope = useRAQIV2ExecutionScope();
  const { translateWithNamespace, translateHTML, translateWithNamespaceHTML } = useTranslation();
  const {
    locale,
    ready,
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

  const translations = useMemo(() => {
    if (mode === 'configured') {
      return {
        translate: toCoreTranslate(translateAnalyticsKey),
        pendingTranslate: toCorePendingTranslation(pendingTranslateAnalyticsKey),
      };
    }

    const translate = (
      { namespace, key }: TranslationDescriptor,
      params?: Readonly<Record<string, string>>,
    ) =>
      namespace === undefined
        ? translateAnalyticsKey(translationKeyWithoutNamespace(key), params)
        : translateWithNamespace(...intlKey(namespace, key), params);
    // The legacy wrapper searches all bundles by key. Keep the SDUI namespace
    // even when switching between a loaded translation and its English fallback.
    const pendingTranslate: PendingTranslationFormatter = (
      english,
      description,
      descriptor,
      params,
    ) => {
      const pending = makePendingTranslation({
        ready,
        translate: () => brandPretranslatedText(translate(descriptor, params)),
      });
      return pending(english, description, translationKeyWithoutNamespace(descriptor.key), params);
    };
    return { translate, pendingTranslate };
  }, [
    mode,
    pendingTranslateAnalyticsKey,
    ready,
    toCorePendingTranslation,
    toCoreTranslate,
    translateAnalyticsKey,
    translateWithNamespace,
  ]);
  const translateRich = useCallback<RichTranslationFormatter>(
    ({ namespace, key }, tags, args) => {
      if (namespace === undefined) {
        return translateHTML(key, tags, args);
      }
      return translateWithNamespaceHTML(...intlKey(namespace, key), tags, args);
    },
    [translateHTML, translateWithNamespaceHTML],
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
      translate={translations.translate}
      translateHTML={translateRich}
      tPendingTranslation={translations.pendingTranslate}
      {...creatorHubAnalyticsLinks}
      entityMaps={entityMaps}
      annotationSources={annotationSources}
      ChartActions={ChartActions}
      onError={reportAnalyticsRequestError}
      queryGatewayApi={analyticsQueryGatewayApi}
      queryScopeKey={executionScope}>
      {children}
    </AnalyticsHostProvider>
  );
};

export default CreatorHubAnalyticsHostBridge;
