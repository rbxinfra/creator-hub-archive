import type { FC } from 'react';
import { useCallback, useMemo } from 'react';
import { useRouter } from 'next/router';
import { useRailContext } from '@rbx/creator-hub-navigation';
import { analyticsCreationOverviewNavigationItem } from '@modules/charts-generic/constants/analyticsNavigationItems';
import AnalyticsQueryParams from '@modules/charts-generic/enums/AnalyticsQueryParams';
import buildExperienceAnalyticsUrlWithParams from '@modules/charts-generic/utils/analyticsUrlBuilder';
import {
  useGetConversationFirstMessages,
  useGetConversations,
} from '@modules/react-query/analyticsAssistant/analyticsAssistantQueries';
import ConversationHistorySidebar from './ConversationHistorySidebar';

interface ConversationHistorySidebarContainerProps {
  activeConversationId?: string;
  universeId: number;
}

const ConversationHistorySidebarContainer: FC<ConversationHistorySidebarContainerProps> = ({
  activeConversationId,
  universeId,
}) => {
  const router = useRouter();
  const { drawerVariant, setPrimaryRailOpen } = useRailContext();
  const { data, error, fetchNextPage, hasNextPage, isFetchingNextPage, isLoading, refetch } =
    useGetConversations(universeId);

  const history = useMemo(() => data?.pages.flatMap((page) => page.data) ?? [], [data?.pages]);
  const untitledConversationIds = useMemo(
    () => history.filter((conversation) => !conversation.title?.trim()).map(({ id }) => id),
    [history],
  );
  const firstMessages = useGetConversationFirstMessages(untitledConversationIds, universeId);

  const conversations = useMemo(
    () =>
      history.map((conversation) => ({
        id: conversation.id,
        // Keep the generic title while a preview loads or if its request fails.
        title: conversation.title?.trim()
          ? conversation.title.trim()
          : firstMessages[untitledConversationIds.indexOf(conversation.id)]?.data,
        href: {
          pathname: router.pathname,
          query: {
            ...router.query,
            [AnalyticsQueryParams.ConversationId]: conversation.id,
          },
        },
      })),
    [history, firstMessages, untitledConversationIds, router.pathname, router.query],
  );

  const newConversationHref = useMemo(() => {
    const query = { ...router.query };
    delete query[AnalyticsQueryParams.ConversationId];
    return { pathname: router.pathname, query };
  }, [router.pathname, router.query]);

  const handleLoadMore = useCallback(() => {
    void fetchNextPage();
  }, [fetchNextPage]);

  const handleRetry = useCallback(() => {
    void refetch();
  }, [refetch]);

  const handleNavigate = useCallback(() => {
    if (drawerVariant === 'temporary') {
      setPrimaryRailOpen(false);
    }
  }, [drawerVariant, setPrimaryRailOpen]);

  return (
    <ConversationHistorySidebar
      activeConversationId={activeConversationId}
      backHref={buildExperienceAnalyticsUrlWithParams(
        analyticsCreationOverviewNavigationItem,
        {},
        universeId,
      )}
      conversations={conversations}
      error={conversations.length === 0 ? error : null}
      hasMore={hasNextPage}
      isLoading={isLoading}
      isLoadingMore={isFetchingNextPage}
      newConversationHref={newConversationHref}
      onLoadMore={handleLoadMore}
      onRetry={handleRetry}
      onNavigate={handleNavigate}
    />
  );
};

export default ConversationHistorySidebarContainer;
