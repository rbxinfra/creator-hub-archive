import type { FC, ReactNode } from 'react';
import React, { useCallback } from 'react';
import NextLink from 'next/link';
import { Button, Link } from '@rbx/foundation-ui';
import { useTranslation, withTranslation } from '@rbx/intl';
import useTranslationWrapper from '@modules/analytics-translations/useTranslationWrapper';
import { translationKey } from '@modules/analytics-translations/wrapperFunctions';
import { useAuthentication } from '@modules/authentication/providers';
import { useEventTrackerProvider } from '@modules/eventStream/eventTrackerProvider';
import { TranslationNamespace } from '@modules/miscellaneous/localization';
import { notificationContentExperienceNotificationDocUrl } from '../../constants/notificationContent';
import { initiateCreateNotificationContentEventModel } from '../../constants/notificationEventConstants';
import styles from './NotificationsAnalyticsNullStateBanner.module.css';

type NotificationsAnalyticsNullStateBannerProps = {
  universeId: number;
};

const renderLearnMoreLink = (chunks: ReactNode) => (
  <Link href={notificationContentExperienceNotificationDocUrl} target='_blank' size='Medium'>
    {chunks}
  </Link>
);

const NotificationsAnalyticsNullStateBanner: FC<NotificationsAnalyticsNullStateBannerProps> = ({
  universeId,
}) => {
  const { translate, translateHTML } = useTranslationWrapper(useTranslation());
  const { trackerClient } = useEventTrackerProvider();
  const { user } = useAuthentication();

  const handleCreateClick = useCallback(() => {
    trackerClient.sendEvent(initiateCreateNotificationContentEventModel(user?.id, universeId));
  }, [trackerClient, user?.id, universeId]);

  return (
    <div className={styles.expandIn}>
      <div className={styles.expandInContent}>
        <div className='flex items-center justify-between gap-large padding-x-xxlarge padding-y-xlarge bg-surface-200 radius-large'>
          <div className='flex flex-col gap-small'>
            <h2 className='text-heading-small content-emphasis margin-none'>
              {translate(
                translationKey(
                  'Heading.NotificationsNullState',
                  TranslationNamespace.Notifications,
                ),
              )}
            </h2>
            <p className='text-body-medium content-default max-width-[640px] margin-none'>
              {translateHTML(
                translationKey(
                  'Description.NotificationsNullState',
                  TranslationNamespace.Notifications,
                ),
                [{ opening: 'linkStart', closing: 'linkEnd', content: renderLearnMoreLink }],
              )}
            </p>
          </div>
          <Button asChild variant='Emphasis' size='Medium' className='shrink-0'>
            <NextLink
              href={`/dashboard/creations/experiences/${universeId}/notifications/content/create`}
              onClick={handleCreateClick}>
              {translate(
                translationKey('Action.CreateANotification', TranslationNamespace.Notifications),
              )}
            </NextLink>
          </Button>
        </div>
      </div>
    </div>
  );
};

export default withTranslation(NotificationsAnalyticsNullStateBanner, [
  TranslationNamespace.Notifications,
]);
