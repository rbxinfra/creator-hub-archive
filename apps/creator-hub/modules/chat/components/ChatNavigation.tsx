import type { FunctionComponent } from 'react';
import { useCallback } from 'react';
import { Tabs, TabsList, TabsTrigger } from '@rbx/foundation-ui';
import { useTranslation } from '@rbx/intl';
import { TranslationNamespace } from '@modules/miscellaneous/localization';
import ChatTabOptions from '../enums/ChatTabOptions';

export const isChatTabOption = (value: unknown): value is ChatTabOptions =>
  Object.values<unknown>(ChatTabOptions).includes(value);

export const CHAT_TABS = [
  {
    value: ChatTabOptions.QuickWords,
    labelKey: 'Label.QuickWords',
    namespace: TranslationNamespace.PresetChat,
  },
  {
    value: ChatTabOptions.CommunicationSettings,
    labelKey: 'Heading.Settings',
    namespace: TranslationNamespace.Navigation,
  },
] as const;

/**
 * Communication Settings is unavailable on luobu, matching the gating of the standalone
 * communication-settings left navigation feature.
 */
export const getVisibleChatTabs = () =>
  CHAT_TABS.filter(
    (tab) =>
      tab.value !== ChatTabOptions.CommunicationSettings || process.env.buildTarget !== 'luobu',
  );

export interface ChatNavigationProps {
  onSelectTab: (value: ChatTabOptions) => void;
  currentTab: ChatTabOptions;
}

const ChatNavigation: FunctionComponent<ChatNavigationProps> = ({ onSelectTab, currentTab }) => {
  const { translateWithNamespace } = useTranslation();
  const visibleTabs = getVisibleChatTabs();

  const handleValueChange = useCallback(
    (value: string) => {
      if (isChatTabOption(value)) {
        onSelectTab(value);
      }
    },
    [onSelectTab],
  );

  // With a single tab there is nothing to switch between, so don't render the tab
  // bar at all.
  if (visibleTabs.length <= 1) {
    return null;
  }

  return (
    <Tabs
      value={currentTab}
      onValueChange={handleValueChange}
      size='Medium'
      variant='Inlined'
      fitBehavior='Fit'>
      <TabsList>
        {visibleTabs.map((tab) => (
          <TabsTrigger key={tab.value} value={tab.value} className='padding-x-medium'>
            {translateWithNamespace(tab.namespace, tab.labelKey)}
          </TabsTrigger>
        ))}
      </TabsList>
    </Tabs>
  );
};

export default ChatNavigation;
