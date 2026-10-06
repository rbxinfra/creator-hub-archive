import type { UnifiedLogger } from '@rbx/unified-logger';
import unifiedLoggerClient from '@modules/eventStream/unifiedLoggerClient';

enum AnalyticsKnownErrorEventName {
  UnknownCountryCode = 'analytics/errors/unknownCountryCode',
  UnknownLocaleCode = 'analytics/errors/unknownLocaleCode',
  CountryMapRetrievalFailure = 'analytics/errors/countryMapRetrievalFailure',
}

// NOTE(gperkins@20240614): DSA-2540, maybe we just remove this logging?
export const logCountryMapRetrievalFailure = (
  { locale }: { locale: string },
  client: UnifiedLogger = unifiedLoggerClient,
) => {
  const eventName = AnalyticsKnownErrorEventName.CountryMapRetrievalFailure;
  client.logErrorEvent({
    eventName,
    parameters: {
      locale_code: locale,
    },
  });
};
