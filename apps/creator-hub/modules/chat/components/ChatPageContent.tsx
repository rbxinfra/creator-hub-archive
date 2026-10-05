import type { FunctionComponent } from 'react';
import { useCallback, useState } from 'react';
import { StatusCodes } from '@rbx/core';
import { useFlag } from '@rbx/flags';
import { useTranslation, withTranslation } from '@rbx/intl';
import { CircularProgress } from '@rbx/ui';
import { presetChatEnabled } from '@generated/flags/presetChat';
import { uninitializedUniverseId } from '@modules/miscellaneous/common';
import { EmptyGrid } from '@modules/miscellaneous/components/EmptyGrid';
import { ErrorPage } from '@modules/miscellaneous/error';
import { useUnifiedLoggerProvider } from '@modules/miscellaneous/hooks/UnifiedLoggerProvider';
import { TranslationNamespace } from '@modules/miscellaneous/localization';
import { useCurrentGame } from '@modules/providers/game/GameProvider';
import ChatTabOptions from '../enums/ChatTabOptions';
import QuickWordsTab from '../preset-chat/components/QuickWordsTab';
import { logChatSelectTab } from '../utils/chatAnalytics';
import ChatNavigation, { CHAT_TABS } from './ChatNavigation';

const ChatPage: FunctionComponent = () => {
  const { gameDetails } = useCurrentGame();
  const { ready: flagReady, value: isPresetChatEnabled } = useFlag(presetChatEnabled, {
    universeId: gameDetails?.id ?? uninitializedUniverseId,
  });
  const { ready, translateWithNamespace } = useTranslation();
  const { unifiedLogger } = useUnifiedLoggerProvider();
  const [currentTab, setCurrentTab] = useState<ChatTabOptions>(ChatTabOptions.QuickWords);

  const handleSelectTab = useCallback(
    (value: ChatTabOptions) => {
      setCurrentTab(value);
      logChatSelectTab(unifiedLogger, { universeId: gameDetails?.id, tab: value });
    },
    [unifiedLogger, gameDetails?.id],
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

  const hasTabBar = CHAT_TABS.length > 1;

  return (
    <section className={`flex flex-col ${hasTabBar ? 'gap-xlarge' : 'gap-[var(--size-800)]'}`}>
      <div className='flex flex-col gap-medium'>
        <h1 className='text-heading-large margin-none'>
          {translateWithNamespace(TranslationNamespace.Navigation, 'Heading.Chat')}
        </h1>
        <ChatNavigation onSelectTab={handleSelectTab} currentTab={currentTab} />
      </div>
      {currentTab === ChatTabOptions.QuickWords && <QuickWordsTab />}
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
