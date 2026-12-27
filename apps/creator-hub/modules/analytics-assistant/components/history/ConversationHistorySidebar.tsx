import type { ComponentProps, FC, ReactNode } from 'react';
import { memo, useMemo } from 'react';
import NextLink from 'next/link';
import { useForm, useWatch } from 'react-hook-form';
import { Button, Divider, Icon, ProgressCircle, SearchInput } from '@rbx/foundation-ui';
import { useTranslation } from '@rbx/intl';
import useTranslationWrapper from '@modules/analytics-translations/useTranslationWrapper';
import { translationKey } from '@modules/analytics-translations/wrapperFunctions';
import { TranslationNamespace } from '@modules/miscellaneous/localization';
import ConversationHistoryActions from './ConversationHistoryActions';

type NextHref = ComponentProps<typeof NextLink>['href'];

export interface ConversationHistoryItem {
  id: string;
  title?: string | null;
  href: NextHref;
  canDelete?: boolean;
}

interface ConversationHistorySidebarProps {
  activeConversationId?: string;
  backHref?: NextHref;
  conversations: ConversationHistoryItem[];
  error?: Error | null;
  hasMore?: boolean;
  isLoading: boolean;
  isLoadingMore?: boolean;
  newConversationHref: NextHref;
  onDelete?: (conversation: ConversationHistoryItem) => void;
  onLoadMore?: () => void;
  onRetry?: () => void;
  onNavigate?: ComponentProps<typeof NextLink>['onNavigate'];
}

const ConversationHistorySidebar: FC<ConversationHistorySidebarProps> = ({
  activeConversationId,
  backHref,
  conversations,
  error,
  hasMore = false,
  isLoading,
  isLoadingMore = false,
  newConversationHref,
  onDelete,
  onLoadMore,
  onRetry,
  onNavigate,
}) => {
  const { translate } = useTranslationWrapper(useTranslation());
  const { register, control } = useForm({ defaultValues: { search: '' } });
  const search = useWatch({ control, name: 'search' }).trim().toLocaleLowerCase();

  const historyLabel = translate(
    translationKey('Heading.AIChat.History', TranslationNamespace.AnalyticsAssistant),
  );
  const assistantLabel = translate(
    translationKey('Label.AI.ChatAssistant', TranslationNamespace.Analytics),
  );
  const backLabel = translate(translationKey('Action.Back', TranslationNamespace.Controls));
  const newChatLabel = translate(
    translationKey('Action.AIChat.NewConversation', TranslationNamespace.AnalyticsAssistant),
  );
  const untitledConversationLabel = translate(
    translationKey('Label.AIChat.UntitledConversation', TranslationNamespace.AnalyticsAssistant),
  );
  const loadingLabel = translate(
    translationKey('Label.AIChat.HistoryLoading', TranslationNamespace.AnalyticsAssistant),
  );
  const historyErrorMessage = translate(
    translationKey('Message.AIChat.HistoryError', TranslationNamespace.AnalyticsAssistant),
  );
  const retryLabel = translate(
    translationKey('Action.AIChat.HistoryRetry', TranslationNamespace.AnalyticsAssistant),
  );
  const loadMoreLabel = translate(
    translationKey('Action.AIChat.HistoryLoadMore', TranslationNamespace.AnalyticsAssistant),
  );
  const searchLabel = translate(
    translationKey('Label.AIChat.SearchHistory', TranslationNamespace.AnalyticsAssistant),
  );
  const noMatchesMessage = translate(
    translationKey('Message.AIChat.NoHistoryMatches', TranslationNamespace.AnalyticsAssistant),
  );
  const filteredConversations = useMemo(
    () =>
      conversations
        .map((conversation) => ({
          ...conversation,
          title: conversation.title?.trim() ? conversation.title.trim() : untitledConversationLabel,
        }))
        .filter((conversation) => conversation.title.toLocaleLowerCase().includes(search)),
    [conversations, search, untitledConversationLabel],
  );

  let content: ReactNode;
  if (isLoading) {
    content = (
      <div className='flex grow-1 items-center justify-center padding-large'>
        <ProgressCircle variant='Indeterminate' size='Medium' ariaLabel={loadingLabel} />
      </div>
    );
  } else if (error) {
    content = (
      <div className='flex flex-col gap-small padding-medium'>
        <p className='margin-none text-body-small content-muted'>{historyErrorMessage}</p>
        {onRetry && (
          <Button variant='Utility' size='Small' onClick={onRetry}>
            {retryLabel}
          </Button>
        )}
      </div>
    );
  } else if (conversations.length === 0 && !search) {
    content = null;
  } else {
    content = (
      <div className='flex flex-col gap-large'>
        {filteredConversations.length === 0 && (
          <output className='padding-small text-body-small content-muted'>
            {noMatchesMessage}
          </output>
        )}
        <ul className='margin-none flex flex-col gap-xsmall padding-none [list-style:none]'>
          {filteredConversations.map((conversation) => {
            const isActive = conversation.id === activeConversationId;
            const { title } = conversation;
            return (
              <li
                key={conversation.id}
                className={`flex items-center gap-xsmall radius-small hover:bg-shift-100 focus-within:bg-shift-100 ${
                  isActive ? 'bg-shift-200' : ''
                }`}>
                <NextLink
                  href={conversation.href}
                  onNavigate={onNavigate}
                  title={title}
                  aria-current={isActive ? 'page' : undefined}
                  className='flex min-width-0 grow-1 items-center gap-small radius-small padding-small text-body-small content-emphasis no-underline focus-visible:outline-focus'>
                  <span className='min-width-0 grow-1 text-truncate-end text-no-wrap'>{title}</span>
                </NextLink>
                {onDelete && (
                  <ConversationHistoryActions conversation={conversation} onDelete={onDelete} />
                )}
              </li>
            );
          })}
        </ul>
        {hasMore && onLoadMore && (
          <Button
            variant='Utility'
            size='Small'
            isDisabled={isLoadingMore}
            isLoading={isLoadingMore}
            aria-label={loadMoreLabel}
            aria-busy={isLoadingMore}
            onClick={onLoadMore}>
            {loadMoreLabel}
          </Button>
        )}
      </div>
    );
  }

  return (
    <aside
      aria-label={historyLabel}
      className='flex min-height-0 height-full width-full flex-col gap-large'>
      <div className='flex height-1000 shrink-0 items-center gap-small'>
        {backHref && (
          <NextLink
            href={backHref}
            onNavigate={onNavigate}
            aria-label={backLabel}
            className='flex size-1000 shrink-0 items-center justify-center radius-small content-emphasis no-underline hover:bg-shift-100 focus-visible:outline-focus'>
            <Icon name='icon-regular-chevron-large-left' size='Medium' aria-hidden />
          </NextLink>
        )}
        <h2 className='margin-none text-label-large content-emphasis'>{assistantLabel}</h2>
      </div>
      <NextLink
        href={newConversationHref}
        onNavigate={onNavigate}
        className='flex height-1000 shrink-0 items-center radius-small padding-left-xsmall text-label-medium content-emphasis no-underline hover:bg-shift-100 focus-visible:outline-focus'>
        <span className='flex size-1000 shrink-0 items-center justify-center'>
          <Icon name='icon-regular-pencil-square' size='Large' aria-hidden />
        </span>
        {newChatLabel}
      </NextLink>
      <Divider />
      <SearchInput
        {...register('search')}
        size='Small'
        aria-label={searchLabel}
        placeholder={searchLabel}
        className='shrink-0'
      />
      <div className='min-height-0 grow-1 scroll-y'>{content}</div>
    </aside>
  );
};

export default memo(ConversationHistorySidebar);
