import type { ReactNode } from 'react';
import React from 'react';
import Authenticated from '@modules/authentication/Authenticated';
import CreatorHubConfiguredRenderersProvider from '../components/RAQIV2/layout/CreatorHubConfiguredRenderersProvider';
import AnalyticsBenchmarkProvider from '../context/AnalyticsBenchmarkProvider';
import AnalyticsTabLayoutBundleProvider from '../context/AnalyticsTabLayoutBundleProvider';
import { CountryMapProvider } from '../context/CountryMapProvider';
import CreatorHubAnalyticsHostBridge from '../context/CreatorHubAnalyticsHostBridge';
import { LocaleMapProvider } from '../context/LocaleMapProvider';
import { LocaleProvider } from '../context/LocaleProvider';
import RAQIV2ClientProvider from '../context/RAQIV2ClientProvider';
import { ThumbnailUrlsMapProvider } from '../context/ThumbnailUrlsMapProvider';
import { UniverseNameMapProvider } from '../context/UniverseNameMapProvider';

export const SharedAnalyticsPageProviders = ({ children }: { children: React.ReactNode }) => {
  'use memo';

  return (
    <Authenticated>
      <LocaleProvider>
        <LocaleMapProvider>
          <CountryMapProvider>
            <ThumbnailUrlsMapProvider>
              <UniverseNameMapProvider>
                <RAQIV2ClientProvider>
                  <CreatorHubAnalyticsHostBridge>
                    <CreatorHubConfiguredRenderersProvider>
                      <AnalyticsBenchmarkProvider>
                        <AnalyticsTabLayoutBundleProvider>
                          {children}
                        </AnalyticsTabLayoutBundleProvider>
                      </AnalyticsBenchmarkProvider>
                    </CreatorHubConfiguredRenderersProvider>
                  </CreatorHubAnalyticsHostBridge>
                </RAQIV2ClientProvider>
              </UniverseNameMapProvider>
            </ThumbnailUrlsMapProvider>
          </CountryMapProvider>
        </LocaleMapProvider>
      </LocaleProvider>
    </Authenticated>
  );
};

export default function getSharedAnalyticsWrapper(page: NonNullable<ReactNode>) {
  return <SharedAnalyticsPageProviders>{page}</SharedAnalyticsPageProviders>;
}
