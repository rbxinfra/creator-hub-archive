import type { FC } from 'react';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useRouter, type NextRouter } from 'next/router';
import { useQueryClient } from '@tanstack/react-query';
import { useRailContext } from '@rbx/creator-hub-navigation';
import {
  analyticsAgentNavigationItem,
  analyticsCreationOverviewNavigationItem,
} from '@modules/charts-generic/constants/analyticsNavigationItems';
import AnalyticsQueryParams from '@modules/charts-generic/enums/AnalyticsQueryParams';
import buildExperienceAnalyticsUrlWithParams from '@modules/charts-generic/utils/analyticsUrlBuilder';
import getResponseFromError from '@modules/clients/utils/getResponseFromError';
import {
  useGetConversationFirstMessages,
  useGetConversations,
} from '@modules/react-query/analyticsAssistant/analyticsAssistantQueries';
import { useDeleteConversation } from '@modules/react-query/analyticsAssistant/useDeleteConversation';
import {
  getConversationHistoryQueryKey,
  type ConversationHistoryData,
} from '../../hooks/useGetConversationHistory';
import ConversationHistorySidebar, {
  type ConversationHistoryItem,
} from './ConversationHistorySidebar';
import DeleteConversationDialog from './DeleteConversationDialog';

const getActiveConversationId = (router: NextRouter) => {
  if (!router.pathname.endsWith(analyticsAgentNavigationItem.path)) {
    return undefined;
  }
  const id = router.query[AnalyticsQueryParams.ConversationId];
  return Array.isArray(id) ? id[0] : id;
};

const ConversationHistorySidebarContainer: FC<{ universeId: number }> = ({ universeId }) => {
  const router = useRouter();
  const currentRouter = useRef(router);
  useEffect(() => {
    currentRouter.current = router;
  }, [router]);
  const [deletingConversation, setDeletingConversation] = useState<ConversationHistoryItem | null>(
    null,
  );
  const queryClient = useQueryClient();
  const {
    mutate,
    isPending: isDeleting,
    isError: hasDeleteError,
    error: deleteError,
    reset,
  } = useDeleteConversation(universeId);
  const deleteErrorStatus = getResponseFromError(deleteError)?.status;
  const canDelete = deletingConversation?.canDelete !== false && deleteErrorStatus !== 403;
  const handleDelete = useCallback(
    (conversation: ConversationHistoryItem) => {
      reset();
      const cached = queryClient.getQueryData<ConversationHistoryData>(
        getConversationHistoryQueryKey(conversation.id, universeId),
      );
      setDeletingConversation({
        ...conversation,
        canDelete:
          cached?.conversationData.conversation.permissions?.canDelete ?? conversation.canDelete,
      });
    },
    [queryClient, reset, universeId],
  );
  const handleCancelDelete = useCallback(() => {
    if (!isDeleting) {
      setDeletingConversation(null);
    }
  }, [isDeleting]);
  const handleConfirmDelete = useCallback(() => {
    if (!deletingConversation || isDeleting || !canDelete) {
      return;
    }
    mutate(deletingConversation.id, {
      onSuccess: (_, deletedId) => {
        setDeletingConversation(null);
        // Read the current URL: the creator may have navigated while deletion was pending.
        const current = currentRouter.current;
        if (getActiveConversationId(current) === deletedId) {
          const query = { ...current.query };
          delete query[AnalyticsQueryParams.ConversationId];
          // Navigation follows a successful deletion, rather than a link click.
          void current.replace({ pathname: current.pathname, query });
        }
      },
    });
  }, [canDelete, deletingConversation, isDeleting, mutate]);
  const { drawerVariant, setPrimaryRailOpen } = useRailContext();
  const { data, error, fetchNextPage, hasNextPage, isFetchingNextPage, isLoading, refetch } =
    useGetConversations(universeId);

  const history = useMemo(() => data?.pages.flatMap((page) => page.data) ?? [], [data?.pages]);
  const untitledConversationIds = useMemo(
    () => history.filter((conversation) => !conversation.title?.trim()).map(({ id }) => id),
    [history],
  );
  const firstMessages = useGetConversationFirstMessages(untitledConversationIds, universeId);

  const newConversationHref = useMemo(() => {
    if (!router.pathname.endsWith(analyticsAgentNavigationItem.path)) {
      return {
        pathname: buildExperienceAnalyticsUrlWithParams(
          analyticsAgentNavigationItem,
          {},
          universeId,
        ),
        query: {},
      };
    }
    const query = { ...router.query };
    delete query[AnalyticsQueryParams.ConversationId];
    return { pathname: router.pathname, query };
  }, [router.pathname, router.query, universeId]);

  const conversations = useMemo(
    () =>
      history.map((conversation) => ({
        id: conversation.id,
        canDelete: conversation.permissions?.canDelete,
        // Keep the generic title while a preview loads or if its request fails.
        title: conversation.title?.trim()
          ? conversation.title.trim()
          : firstMessages[untitledConversationIds.indexOf(conversation.id)]?.data,
        href: {
          pathname: newConversationHref.pathname,
          query: {
            ...newConversationHref.query,
            [AnalyticsQueryParams.ConversationId]: conversation.id,
          },
        },
      })),
    [history, firstMessages, untitledConversationIds, newConversationHref],
  );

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
    <>
      <ConversationHistorySidebar
        activeConversationId={getActiveConversationId(router)}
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
        onDelete={handleDelete}
        onLoadMore={handleLoadMore}
        onRetry={handleRetry}
        onNavigate={handleNavigate}
      />
      {deletingConversation && (
        <DeleteConversationDialog
          key={deletingConversation.id}
          conversation={deletingConversation}
          canDelete={canDelete}
          isDeleting={isDeleting}
          hasDeleteError={hasDeleteError}
          deleteErrorStatus={deleteErrorStatus}
          onCancel={handleCancelDelete}
          onConfirm={handleConfirmDelete}
        />
      )}
    </>
  );
};

export default ConversationHistorySidebarContainer;
