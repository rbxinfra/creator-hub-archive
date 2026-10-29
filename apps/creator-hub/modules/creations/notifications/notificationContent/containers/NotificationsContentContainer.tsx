import type { FC } from 'react';
import React, { useCallback, useEffect } from 'react';
import { StatusCodes } from '@rbx/core';
import { useTranslation } from '@rbx/intl';
import { CircularProgress, Grid } from '@rbx/ui';
import { EmptyGrid } from '@modules/miscellaneous/components/EmptyGrid';
import FailureView from '@modules/miscellaneous/components/FailureView/FailureView';
import { ErrorPage } from '@modules/miscellaneous/error';
import { useCurrentGame } from '@modules/providers/game/GameProvider';
import useUniverseId from '../../hooks/useUniverseId';
import NotificationsContentEmptyView from '../components/NotificationsContentEmptyView';
import NotificationsContentList from '../components/NotificationsContentList';
import { useNotificationsContent } from '../provider/NotificationsContentProvider';

const NotificationsContentContainer: FC<React.PropsWithChildren> = () => {
  const { translate } = useTranslation();
  const {
    notificationsContentList,
    isNotificationContentLoading,
    isGetNotificationsContentListFailed,
    notificationContentErrorStatus,
    initializeNotificationsContentList,
  } = useNotificationsContent();
  const { gameDetails, isLoadingGame, canConfigure, refreshGameDetails } = useCurrentGame();

  const universeId = useUniverseId();

  useEffect(() => {
    if (universeId) {
      void initializeNotificationsContentList(universeId);
    }
  }, [universeId, initializeNotificationsContentList]);

  const handlePageReload = useCallback(() => {
    if (universeId) {
      if (!gameDetails) {
        void refreshGameDetails();
      }
      if (isGetNotificationsContentListFailed) {
        void initializeNotificationsContentList(universeId);
      }
    }
  }, [
    universeId,
    gameDetails,
    isGetNotificationsContentListFailed,
    initializeNotificationsContentList,
    refreshGameDetails,
  ]);

  if (isLoadingGame || isNotificationContentLoading) {
    return (
      <EmptyGrid>
        <CircularProgress data-testid='loading' />
      </EmptyGrid>
    );
  }

  if (!canConfigure || notificationContentErrorStatus === StatusCodes.FORBIDDEN) {
    return <ErrorPage errorCode={StatusCodes.FORBIDDEN} />;
  }

  if (!gameDetails || isGetNotificationsContentListFailed) {
    return (
      <FailureView
        title={translate('Heading.FailedToLoadPage')}
        message={translate('Message.FailedToLoadPage')}
        buttonText={translate('Action.FailedToLoadPage')}
        onReload={handlePageReload}
      />
    );
  }

  if (!universeId) {
    return null;
  }

  return (
    <Grid item XSmall={12}>
      {notificationsContentList.length ? (
        <NotificationsContentList list={notificationsContentList} universeId={universeId} />
      ) : (
        <NotificationsContentEmptyView universeId={universeId} />
      )}
    </Grid>
  );
};

export default NotificationsContentContainer;
