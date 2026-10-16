import type { FunctionComponent } from 'react';
import { useCallback } from 'react';
import { StatusCodes } from '@rbx/core';
import { useFlag } from '@rbx/flags';
import { useTranslation, withTranslation } from '@rbx/intl';
import { CircularProgress } from '@rbx/ui';
import { presetChatEnabled } from '@generated/flags/presetChat';
import CommunicationSettingsContainer from '@modules/communication-settings/CommunicationSettingsContainer';
import { EmptyGrid } from '@modules/miscellaneous/components/EmptyGrid';
import { ErrorPage } from '@modules/miscellaneous/error';
import { useUnifiedLoggerProvider } from '@modules/miscellaneous/hooks/UnifiedLoggerProvider';
import useQueryParams, {
  normalizeSingleQueryParam,
} from '@modules/miscellaneous/hooks/useQueryParams';
import { TranslationNamespace } from '@modules/miscellaneous/localization';
import { useCurrentGame } from '@modules/providers/game/GameProvider';
import ChatTabOptions from '../enums/ChatTabOptions';
import QuickWordsTab from '../preset-chat/components/QuickWordsTab';
import { logChatSelectTab } from '../utils/chatAnalytics';
import ChatNavigation, { getVisibleChatTabs, isChatTabOption } from './ChatNavigation';

const QUERY_PARAM_KEYS = ['activeTab'] as const;

/** Resolves the current tab from the `activeTab` query param, falling back to Quick Words. */
const getActiveTab = (activeTab: unknown): ChatTabOptions =>
  isChatTabOption(activeTab) && getVisibleChatTabs().some((tab) => tab.value === activeTab)
    ? activeTab
    : ChatTabOptions.QuickWords;

const ChatPage: FunctionComponent = () => {
  const { gameDetails } = useCurrentGame();
  const { ready: flagReady, value: isPresetChatEnabled } = useFlag(presetChatEnabled);
  const { ready, translateWithNamespace } = useTranslation();
  const { unifiedLogger } = useUnifiedLoggerProvider();
  const [query, setQueryParamValues] = useQueryParams(QUERY_PARAM_KEYS);
  const currentTab = getActiveTab(normalizeSingleQueryParam(query.activeTab));

  const handleSelectTab = useCallback(
    (value: ChatTabOptions) => {
      setQueryParamValues({ activeTab: value }, { skipHistory: true });
      logChatSelectTab(unifiedLogger, { universeId: gameDetails?.id, tab: value });
    },
    [setQueryParamValues, unifiedLogger, gameDetails?.id],
  );

  if (!flagReady) {
    return (
      <EmptyGrid>
        <CircularProgress data-testid='preset-chat-loading' />
      </EmptyGrid>
    );
  }

  if (!isPresetChatEnabled) {
    return <ErrorPage errorCode={StatusCodes.NOT_FOUND} />;
  }

  if (!ready) {
    return (
      <EmptyGrid>
        <CircularProgress data-testid='preset-chat-loading' />
      </EmptyGrid>
    );
  }

  return (
    <section className='flex flex-col gap-[var(--size-800)]'>
      <div className='flex flex-col gap-xlarge'>
        <h1 className='text-heading-large margin-none padding-top-xsmall'>
          {translateWithNamespace(TranslationNamespace.Navigation, 'Heading.Chat')}
        </h1>
        <ChatNavigation onSelectTab={handleSelectTab} currentTab={currentTab} />
      </div>
      {currentTab === ChatTabOptions.QuickWords && <QuickWordsTab />}
      {currentTab === ChatTabOptions.CommunicationSettings && (
        <CommunicationSettingsContainer isEmbedded />
      )}
    </section>
  );
};

const ChatPageContent: FunctionComponent = () => {
  const { gameDetails } = useCurrentGame();

  if (!gameDetails?.id) {
    return (
      <EmptyGrid>
        <CircularProgress data-testid='preset-chat-loading' />
      </EmptyGrid>
    );
  }

  return <ChatPage key={gameDetails.id} />;
};

export default withTranslation(ChatPageContent, [
  TranslationNamespace.Navigation,
  TranslationNamespace.PresetChat,
]);
