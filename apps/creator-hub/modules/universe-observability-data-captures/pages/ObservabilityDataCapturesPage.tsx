import { useCallback, type FC } from 'react';
import { useRouter } from 'next/router';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@rbx/foundation-ui';
import { useTranslation } from '@rbx/intl';
import useTranslationWrapper from '@modules/analytics-translations/useTranslationWrapper';
import withNamespaceSwitchedTranslation from '@modules/analytics-translations/withNamespaceSwitchedTranslation';
import { translationKey } from '@modules/analytics-translations/wrapperFunctions';
import { PageLoading } from '@modules/miscellaneous/components';
import { TranslationNamespace } from '@modules/miscellaneous/localization';
import { dataCaptureApiClient, type DataCaptureApiClient } from '../clients/dataCaptureApiClient';
import DataCaptureClientProvider from '../components/DataCaptureClientProvider';
import DataCaptureRequestsTab from '../components/DataCaptureRequestsTab';
import DataCollectedTab from '../components/DataCollectedTab';
import ObservabilityDataCapturesGate from '../components/ObservabilityDataCapturesGate';
import { DataCaptureHomeTabs, resolveDataCaptureHomeTab } from '../constants/dataCaptureHomeTabs';

const DATA_CAPTURE_HOME_TABS = [
  DataCaptureHomeTabs.Requests,
  DataCaptureHomeTabs.Collected,
] as const;

type ObservabilityDataCapturesPageContentProps = {
  universeId: number;
};

const ObservabilityDataCapturesPageContent: FC<ObservabilityDataCapturesPageContentProps> = ({
  universeId,
}) => {
  const router = useRouter();
  const { ready, tPendingTranslation } = useTranslationWrapper(useTranslation());
  const activeTab = resolveDataCaptureHomeTab(router.query.tab);
  const requestTabLabel = tPendingTranslation(
    'Requests',
    'Tab label for the list of data capture requests on the Data captures page.',
    translationKey('Label.DataCaptureRequestTab', TranslationNamespace.AnalyticsObservability),
  );
  const collectedTabLabel = tPendingTranslation(
    'Data collected',
    'Tab label for the list of data collected by data capture requests on the Data captures page.',
    translationKey('Label.DataCollectedTab', TranslationNamespace.AnalyticsObservability),
  );
  const tabsLabel = tPendingTranslation(
    'Data capture sections',
    'Accessible name for the tab list on the Data captures page.',
    translationKey('Label.DataCaptureTabs', TranslationNamespace.AnalyticsObservability),
  );
  const tabLabels = {
    [DataCaptureHomeTabs.Requests]: requestTabLabel,
    [DataCaptureHomeTabs.Collected]: collectedTabLabel,
  } as const;

  const handleTabChange = useCallback(
    (value: string) => {
      if (resolveDataCaptureHomeTab(value) !== value || value === activeTab) {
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

  if (!ready) {
    return <PageLoading />;
  }

  return (
    <Tabs value={activeTab} onValueChange={handleTabChange} fitBehavior='Fit' variant='Contained'>
      <TabsList aria-label={tabsLabel}>
        {DATA_CAPTURE_HOME_TABS.map((tab) => (
          <TabsTrigger key={tab} value={tab} className='padding-medium'>
            {tabLabels[tab]}
          </TabsTrigger>
        ))}
      </TabsList>
      <TabsContent value={DataCaptureHomeTabs.Requests}>
        <DataCaptureRequestsTab universeId={universeId} />
      </TabsContent>
      <TabsContent value={DataCaptureHomeTabs.Collected}>
        <DataCollectedTab universeId={universeId} />
      </TabsContent>
    </Tabs>
  );
};

const TranslatedObservabilityDataCapturesPageContent = withNamespaceSwitchedTranslation(
  ObservabilityDataCapturesPageContent,
  [
    TranslationNamespace.Analytics,
    TranslationNamespace.AnalyticsObservability,
    TranslationNamespace.Error,
    TranslationNamespace.ServerManagement,
    TranslationNamespace.Controls,
    TranslationNamespace.Table,
  ],
);

type ObservabilityDataCapturesPageProps = {
  client?: DataCaptureApiClient;
};

const ObservabilityDataCapturesPage = ({
  client = dataCaptureApiClient,
}: ObservabilityDataCapturesPageProps) => {
  const renderPage = useCallback(
    (universeId: number) => (
      <DataCaptureClientProvider client={client}>
        <TranslatedObservabilityDataCapturesPageContent universeId={universeId} />
      </DataCaptureClientProvider>
    ),
    [client],
  );

  return <ObservabilityDataCapturesGate>{renderPage}</ObservabilityDataCapturesGate>;
};

export default ObservabilityDataCapturesPage;
