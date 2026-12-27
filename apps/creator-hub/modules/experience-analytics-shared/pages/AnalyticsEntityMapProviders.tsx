import type { PropsWithChildren } from 'react';
import Authenticated from '@modules/authentication/Authenticated';
import { CountryMapProvider } from '../context/CountryMapProvider';
import { LocaleMapProvider } from '../context/LocaleMapProvider';
import { LocaleProvider } from '../context/LocaleProvider';
import { ThumbnailUrlsMapProvider } from '../context/ThumbnailUrlsMapProvider';
import { UniverseNameMapProvider } from '../context/UniverseNameMapProvider';

export default function AnalyticsEntityMapProviders({ children }: PropsWithChildren) {
  return (
    <Authenticated>
      <LocaleProvider>
        <LocaleMapProvider>
          <CountryMapProvider>
            <ThumbnailUrlsMapProvider>
              <UniverseNameMapProvider>{children}</UniverseNameMapProvider>
            </ThumbnailUrlsMapProvider>
          </CountryMapProvider>
        </LocaleMapProvider>
      </LocaleProvider>
    </Authenticated>
  );
}
