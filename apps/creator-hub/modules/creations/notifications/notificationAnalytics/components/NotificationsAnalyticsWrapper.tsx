import React, { useEffect, useMemo } from 'react';
import { useAnalyticsCurrentDateRangeBundle as useExperienceAnalyticsCurrentDateRangeBundle } from '@modules/charts-generic/context/AnalyticsQueryDateRangeBundleContext';
import AnalyticsTabContentLayout from '@modules/experience-analytics-shared/layout/AnalyticsTabContentLayout';
import ExperienceAnalyticsPageDateRangeControl from '@modules/experience-analytics-shared/layout/ExperienceAnalyticsPageControlBar/AnalyticsPageDateRangeControl';
import useUniverseId from '../../hooks/useUniverseId';
import { useNotificationsContent } from '../../notificationContent/provider/NotificationsContentProvider';
import { useNotificationsAnalyticsContext } from '../provider/NotificationsAnalyticsProvider';
import CampaignsAnalyticsTable from './CampaignsAnalyticsTable';
import NotificationAnalyticsSummary from './NotificationAnalyticsSummary';
import NotificationsAnalyticsNullStateBanner from './NotificationsAnalyticsNullStateBanner';

const NotificationsAnalyticsWrapper: React.FC<React.PropsWithChildren> = () => {
  const {
    isNotificationAnalyticsLoading,
    isGetNotificationsAnalyticsFailed,
    isUserForbidden,
    initializeNotificationsContentAnalytics,
  } = useNotificationsAnalyticsContext();
  const controls = useMemo(() => [<ExperienceAnalyticsPageDateRangeControl key='date' />], []);
  const { startDate, endDate } = useExperienceAnalyticsCurrentDateRangeBundle();
  const universeId = useUniverseId();
  const {
    notificationsContentList,
    isNotificationContentLoading,
    isGetNotificationsContentListFailed,
    initializeNotificationsContentList,
  } = useNotificationsContent();
  const hasNoNotifications =
    !isNotificationContentLoading &&
    !isGetNotificationsContentListFailed &&
    notificationsContentList.length === 0;

  useEffect(() => {
    void initializeNotificationsContentAnalytics(startDate, endDate);
    // NOTE: re-initialize data on initial component load and when the date
    // filter changes only
    // eslint-disable-next-line react-hooks/exhaustive-deps -- re-initialize only on date change
  }, [startDate, endDate]);

  useEffect(() => {
    if (universeId) {
      void initializeNotificationsContentList(universeId);
    }
  }, [universeId, initializeNotificationsContentList]);

  return (
    <>
      {universeId && hasNoNotifications ? (
        <NotificationsAnalyticsNullStateBanner universeId={universeId} />
      ) : null}
      <AnalyticsTabContentLayout controls={controls}>
        <NotificationAnalyticsSummary
          isDataLoading={isNotificationAnalyticsLoading}
          // TODO: change to authentication based on notifications api response
          isUserForbidden={isUserForbidden}
          isResponseFailed={isGetNotificationsAnalyticsFailed}
        />
        <CampaignsAnalyticsTable
          isDataLoading={isNotificationAnalyticsLoading}
          // TODO: change to authentication based on notifications api response
          isUserForbidden={isUserForbidden}
          isResponseFailed={isGetNotificationsAnalyticsFailed}
        />
      </AnalyticsTabContentLayout>
    </>
  );
};

export default NotificationsAnalyticsWrapper;
