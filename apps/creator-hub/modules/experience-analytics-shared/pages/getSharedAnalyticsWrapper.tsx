import type { ReactNode } from 'react';
import React from 'react';
import CreatorHubConfiguredRenderersProvider from '../components/RAQIV2/layout/CreatorHubConfiguredRenderersProvider';
import AnalyticsBenchmarkProvider from '../context/AnalyticsBenchmarkProvider';
import AnalyticsTabLayoutBundleProvider from '../context/AnalyticsTabLayoutBundleProvider';
import CreatorHubAnalyticsHostBridge from '../context/CreatorHubAnalyticsHostBridge';
import RAQIV2ClientProvider from '../context/RAQIV2ClientProvider';
import { toCorePendingTranslation, toCoreTranslate } from '../utils/descriptorToTranslationKey';
import AnalyticsEntityMapProviders from './AnalyticsEntityMapProviders';

export const SharedAnalyticsPageProviders = ({ children }: { children: React.ReactNode }) => {
  'use memo';

  return (
    <AnalyticsEntityMapProviders>
      <RAQIV2ClientProvider>
        <CreatorHubAnalyticsHostBridge
          mode='configured'
          toCoreTranslate={toCoreTranslate}
          toCorePendingTranslation={toCorePendingTranslation}>
          <CreatorHubConfiguredRenderersProvider>
            <AnalyticsBenchmarkProvider>
              <AnalyticsTabLayoutBundleProvider>{children}</AnalyticsTabLayoutBundleProvider>
            </AnalyticsBenchmarkProvider>
          </CreatorHubConfiguredRenderersProvider>
        </CreatorHubAnalyticsHostBridge>
      </RAQIV2ClientProvider>
    </AnalyticsEntityMapProviders>
  );
};

export default function getSharedAnalyticsWrapper(page: NonNullable<ReactNode>) {
  return <SharedAnalyticsPageProviders>{page}</SharedAnalyticsPageProviders>;
}
