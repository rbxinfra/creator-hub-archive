import type { FunctionComponent } from 'react';
import { useCallback, useEffect, useMemo } from 'react';
import { useRouter } from 'next/router';
import { Divider, Tabs, TabsContent, TabsList, TabsTrigger } from '@rbx/foundation-ui';
import { useTranslation } from '@rbx/intl';
import { useUnifiedLoggerProvider } from '@modules/miscellaneous/hooks/UnifiedLoggerProvider';
import ServerLogsList from './ServerLogsList/ServerLogsList';
import ServerPlayersList from './ServerPlayersList';

enum ServerDetailsTabs {
  Logs = 'Logs',
  Players = 'Players',
}

const isServerDetailsTab = (value: string): value is ServerDetailsTabs =>
  Object.values<string>(ServerDetailsTabs).includes(value);

const queryValueAsString = (value: string | string[] | undefined): string | undefined => {
  if (Array.isArray(value)) {
    return value[0];
  }
  return value;
};

const resolveActiveTab = (tabParam: string | undefined): ServerDetailsTabs => {
  if (tabParam === ServerDetailsTabs.Players) {
    return ServerDetailsTabs.Players;
  }
  return ServerDetailsTabs.Logs;
};

const ServerDetailsPage: FunctionComponent = () => {
  const { translate } = useTranslation();
  const router = useRouter();
  const { unifiedLogger } = useUnifiedLoggerProvider();

  const { placeId: queryPlaceId, jobId: queryJobId } = router.query;
  const rawPlaceId = Array.isArray(queryPlaceId) ? queryPlaceId[0] : queryPlaceId;
  const rawJobId = Array.isArray(queryJobId) ? queryJobId[0] : queryJobId;
  const placeId = rawPlaceId != null && rawPlaceId !== '' ? parseInt(rawPlaceId, 10) : undefined;
  const jobId = rawJobId != null && rawJobId !== '' ? rawJobId : undefined;

  const activeTab = resolveActiveTab(queryValueAsString(router.query.tab));

  useEffect(() => {
    if (activeTab !== ServerDetailsTabs.Players) {
      return;
    }
    unifiedLogger.logImpressionEvent({
      eventName: 'ServerDetails.PlayersTab.PageView',
      parameters: {
        placeId: placeId != null ? String(placeId) : '',
        jobId: jobId ?? '',
      },
    });
  }, [activeTab, placeId, jobId, unifiedLogger]);

  const handleTabChange = useCallback(
    (value: string) => {
      if (!isServerDetailsTab(value) || value === activeTab) {
        return;
      }
      void router.replace(
        { pathname: router.pathname, query: { ...router.query, tab: value } },
        undefined,
        { shallow: true },
      );
    },
    [activeTab, router],
  );

  const tabContents = useMemo(
    () => ({
      [ServerDetailsTabs.Logs]: <ServerLogsList placeId={placeId} jobId={jobId} />,
      [ServerDetailsTabs.Players]: <ServerPlayersList placeId={placeId} jobId={jobId} />,
    }),
    [placeId, jobId],
  );

  return (
    <Tabs
      value={activeTab}
      onValueChange={handleTabChange}
      fitBehavior='Fit'
      size='Medium'
      variant='Inlined'>
      <TabsList>
        {Object.values(ServerDetailsTabs).map((type) => (
          <TabsTrigger key={type} value={type} className='padding-medium'>
            {translate(`ServerDetailsPage.Label.${type}`)}
          </TabsTrigger>
        ))}
      </TabsList>
      <Divider className='margin-bottom-small' />
      {Object.values(ServerDetailsTabs).map((type) => {
        // keep Players mounted so deep links still seed status/type for the header
        const keepMounted = type === ServerDetailsTabs.Players;
        return (
          <TabsContent
            key={type}
            value={type}
            forceMount={keepMounted ? true : undefined}
            hidden={keepMounted ? activeTab !== type : undefined}>
            {tabContents[type]}
          </TabsContent>
        );
      })}
    </Tabs>
  );
};

export default ServerDetailsPage;
