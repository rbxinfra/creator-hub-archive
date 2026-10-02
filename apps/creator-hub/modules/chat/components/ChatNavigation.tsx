import type { FunctionComponent } from 'react';
import { useCallback } from 'react';
import { Divider, Tabs, TabsList, TabsTrigger } from '@rbx/foundation-ui';
import { useTranslationWithNamespace } from '@rbx/intl';
import { TranslationNamespace } from '@modules/miscellaneous/localization';
import ChatTabOptions from '../enums/ChatTabOptions';

const isChatTabOption = (value: unknown): value is ChatTabOptions =>
  Object.values<unknown>(ChatTabOptions).includes(value);

export const CHAT_TABS = [
  { value: ChatTabOptions.QuickWords, labelKey: 'Label.QuickWords' },
] as const;

export interface ChatNavigationProps {
  onSelectTab: (value: ChatTabOptions) => void;
  currentTab: ChatTabOptions;
}

const ChatNavigation: FunctionComponent<ChatNavigationProps> = ({ onSelectTab, currentTab }) => {
  const { translate } = useTranslationWithNamespace(TranslationNamespace.PresetChat);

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
  if (CHAT_TABS.length <= 1) {
    return null;
  }

  return (
    <div>
      <Tabs
        value={currentTab}
        onValueChange={handleValueChange}
        size='Medium'
        variant='Inlined'
        fitBehavior='Fit'>
        <TabsList>
          {CHAT_TABS.map((tab) => (
            <TabsTrigger key={tab.value} value={tab.value} className='text-body-medium'>
              {translate(tab.labelKey)}
            </TabsTrigger>
          ))}
        </TabsList>
      </Tabs>
      <Divider />
    </div>
  );
};

export default ChatNavigation;
