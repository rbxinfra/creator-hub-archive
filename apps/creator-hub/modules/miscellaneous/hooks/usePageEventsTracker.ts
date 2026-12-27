import { useCallback, useEffect } from 'react';
import Router from 'next/router';
import { loadPageEventModel } from '@modules/eventStream/constants/eventConstants';
import { useEventTrackerProvider } from '@modules/eventStream/eventTrackerProvider';
import unifiedLoggerClient from '@modules/eventStream/unifiedLoggerClient';
import useRouteChange from './useRouteChange';

/**
 * send the standard event streams for all page needed
 */
const usePageEventsTracker = () => {
  const { trackerClient } = useEventTrackerProvider();
  const handleRouteChangeComplete = useCallback(() => {
    const event = loadPageEventModel();
    trackerClient.sendEvent(event);
  }, [trackerClient]);
  useRouteChange(undefined, handleRouteChangeComplete);
  // log initial page load
  useEffect(() => handleRouteChangeComplete(), [handleRouteChangeComplete]);

  useEffect(() => {
    unifiedLoggerClient.trackPageLoad();
  }, []);

  useEffect(() => {
    // Register globally so client timing starts before the destination page mounts.
    const { pageSettledTracker } = unifiedLoggerClient;
    pageSettledTracker.getSnapshot();
    Router.events.on('routeChangeStart', pageSettledTracker.start);
    Router.events.on('routeChangeComplete', pageSettledTracker.complete);
    Router.events.on('routeChangeError', pageSettledTracker.cancel);
    return () => {
      Router.events.off('routeChangeStart', pageSettledTracker.start);
      Router.events.off('routeChangeComplete', pageSettledTracker.complete);
      Router.events.off('routeChangeError', pageSettledTracker.cancel);
    };
  }, []);
};

export default usePageEventsTracker;
