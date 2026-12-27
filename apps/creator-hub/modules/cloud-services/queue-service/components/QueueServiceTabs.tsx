import type { FunctionComponent } from 'react';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { useRouter } from 'next/router';
import { ProgressCircle, Tabs, TabsList, TabsTrigger } from '@rbx/foundation-ui';
import { useTranslation, withTranslation } from '@rbx/intl';
import useTranslationWrapper from '@modules/analytics-translations/useTranslationWrapper';
import { translationKey } from '@modules/analytics-translations/wrapperFunctions';
import { useQueryParams } from '@modules/miscellaneous/hooks';
import { normalizeSingleQueryParam } from '@modules/miscellaneous/hooks/useQueryParams';
import { TranslationNamespace } from '@modules/miscellaneous/localization';
import { useCurrentGame } from '@modules/providers/game/GameProvider';
import type { QueueServiceDashboardFilters } from '../../insights/components/queueServiceChartConfigs';
import QueueServicePageContent from '../../insights/pages/QueueServicePageContent';
import ManageQueueTab from './ManageQueueTab';
import QueueListTab from './QueueListTab';
import QueueServiceDashboardFilterBar from './QueueServiceDashboardFilterBar';
import type { QueueSuccessMessage } from './QueueSuccessAlert';

enum QueueServiceTab {
  Queues = 'Queues',
  Manage = 'Manage',
  Dashboard = 'Dashboard',
}

const QUEUE_SERVICE_TAB_VALUES = new Set<string>(Object.values(QueueServiceTab));

const isQueueServiceTab = (value: unknown): value is QueueServiceTab =>
  typeof value === 'string' && QUEUE_SERVICE_TAB_VALUES.has(value);

const QUERY_PARAM_KEYS = ['activeTab', 'queue', 'consumerGroup'] as const;

const QueueServiceTabs: FunctionComponent = () => {
  const { tPendingTranslation } = useTranslationWrapper(useTranslation());
  const router = useRouter();
  const { gameDetails } = useCurrentGame();
  const [query, setQueryParamValues] = useQueryParams(QUERY_PARAM_KEYS);
  const [listSuccessMessage, setListSuccessMessage] = useState<QueueSuccessMessage>();

  const activeTab = isQueueServiceTab(query.activeTab) ? query.activeTab : QueueServiceTab.Queues;
  const queueName = normalizeSingleQueryParam(query.queue);
  const consumerGroup = normalizeSingleQueryParam(query.consumerGroup);

  useEffect(() => {
    if (!isQueueServiceTab(query.activeTab)) {
      setQueryParamValues({ activeTab: QueueServiceTab.Queues }, { skipHistory: true });
    }
  }, [query.activeTab, setQueryParamValues]);

  const getTabHref = useCallback(
    (tab: QueueServiceTab, queue?: string) => {
      const nextQuery: Record<string, string | string[] | undefined> = {
        ...router.query,
        activeTab: tab,
      };
      delete nextQuery.consumerGroup;
      if (queue == null) {
        delete nextQuery.queue;
      } else {
        nextQuery.queue = queue;
      }
      return { pathname: router.pathname, query: nextQuery };
    },
    [router.pathname, router.query],
  );

  const handleTabChange = useCallback(
    (value: string) => {
      if (isQueueServiceTab(value)) {
        setListSuccessMessage(undefined);
        setQueryParamValues({ activeTab: value, queue: undefined, consumerGroup: undefined });
      }
    },
    [setQueryParamValues],
  );

  const showQueueListWithMessage = useCallback(
    (message: QueueSuccessMessage) => {
      setListSuccessMessage(message);
      setQueryParamValues(
        { activeTab: QueueServiceTab.Queues, queue: undefined, consumerGroup: undefined },
        { skipHistory: true },
      );
    },
    [setQueryParamValues],
  );

  const handleQueueCreated = useCallback(
    (name: string) => showQueueListWithMessage({ type: 'created', queueName: name }),
    [showQueueListWithMessage],
  );

  const handleQueueDeleted = useCallback(
    (name: string) => showQueueListWithMessage({ type: 'deleted', queueName: name }),
    [showQueueListWithMessage],
  );

  const getManageQueueHref = useCallback(
    (name: string) => getTabHref(QueueServiceTab.Manage, name),
    [getTabHref],
  );

  const getQueueInsightsHref = useCallback(
    (name: string) => getTabHref(QueueServiceTab.Dashboard, name),
    [getTabHref],
  );

  const handleDashboardFiltersChange = useCallback(
    (filters: QueueServiceDashboardFilters) =>
      setQueryParamValues({ queue: filters.queueName, consumerGroup: filters.consumerGroup }),
    [setQueryParamValues],
  );

  const universeId = gameDetails?.id;
  const dashboardFilters = useMemo(
    () => ({ queueName, consumerGroup }),
    [consumerGroup, queueName],
  );
  const dashboardFilterBar = useMemo(
    () =>
      universeId == null ? undefined : (
        <QueueServiceDashboardFilterBar
          universeId={universeId}
          filters={dashboardFilters}
          onFiltersChange={handleDashboardFiltersChange}
        />
      ),
    [dashboardFilters, handleDashboardFiltersChange, universeId],
  );
  const loadingSpinner = (
    <ProgressCircle
      variant='Indeterminate'
      size='Large'
      ariaLabel={tPendingTranslation(
        'Loading queue',
        'Loading queue',
        translationKey('Label.QueueServiceLoadingQueue', TranslationNamespace.CloudServices),
      )}
    />
  );

  return (
    <div className='flex flex-col gap-large'>
      <Tabs
        value={activeTab}
        onValueChange={handleTabChange}
        size='Medium'
        variant='Inlined'
        fitBehavior='Fit'>
        <TabsList>
          <TabsTrigger value={QueueServiceTab.Queues} className='padding-x-medium'>
            {tPendingTranslation(
              'Queues',
              'Queues',
              translationKey('Label.QueueServiceQueuesTab', TranslationNamespace.CloudServices),
            )}
          </TabsTrigger>
          <TabsTrigger value={QueueServiceTab.Manage} className='padding-x-medium'>
            {tPendingTranslation(
              'Manage queue',
              'Manage queue',
              translationKey('Label.QueueServiceManageTab', TranslationNamespace.CloudServices),
            )}
          </TabsTrigger>
          <TabsTrigger value={QueueServiceTab.Dashboard} className='padding-x-medium'>
            {tPendingTranslation(
              'Dashboard',
              'Dashboard',
              translationKey('Label.QueueServiceDashboardTab', TranslationNamespace.CloudServices),
            )}
          </TabsTrigger>
        </TabsList>
      </Tabs>
      {activeTab === QueueServiceTab.Dashboard && (
        <QueueServicePageContent filters={dashboardFilters} filterBar={dashboardFilterBar} />
      )}
      {activeTab === QueueServiceTab.Queues &&
        (universeId == null ? (
          loadingSpinner
        ) : (
          <QueueListTab
            universeId={universeId}
            createQueueHref={getTabHref(QueueServiceTab.Manage)}
            getInsightsHref={getQueueInsightsHref}
            getManageQueueHref={getManageQueueHref}
            successMessage={listSuccessMessage}
            onSuccessMessageChange={setListSuccessMessage}
          />
        ))}
      {activeTab === QueueServiceTab.Manage &&
        (universeId == null ? (
          loadingSpinner
        ) : (
          <ManageQueueTab
            universeId={universeId}
            queueName={queueName}
            queueListHref={getTabHref(QueueServiceTab.Queues)}
            onQueueCreated={handleQueueCreated}
            onQueueDeleted={handleQueueDeleted}
          />
        ))}
    </div>
  );
};

export default withTranslation(QueueServiceTabs, [
  TranslationNamespace.Analytics,
  TranslationNamespace.CloudServices,
  TranslationNamespace.Controls,
]);
