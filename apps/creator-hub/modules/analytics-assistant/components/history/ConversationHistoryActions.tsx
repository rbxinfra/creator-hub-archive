import type { FC } from 'react';
import { useCallback, useState } from 'react';
import { useRailContext } from '@rbx/creator-hub-navigation';
import {
  IconButton,
  Menu,
  MenuItem,
  Popover,
  PopoverContent,
  PopoverTrigger,
} from '@rbx/foundation-ui';
import { useTranslation } from '@rbx/intl';
import useTranslationWrapper from '@modules/analytics-translations/useTranslationWrapper';
import { translationKey } from '@modules/analytics-translations/wrapperFunctions';
import { TranslationNamespace } from '@modules/miscellaneous/localization';
import type { ConversationHistoryItem } from './ConversationHistorySidebar';

interface ConversationHistoryActionsProps {
  conversation: ConversationHistoryItem;
  onDelete: (conversation: ConversationHistoryItem) => void;
}

const ConversationHistoryActions: FC<ConversationHistoryActionsProps> = ({
  conversation,
  onDelete,
}) => {
  const [isOpen, setIsOpen] = useState(false);
  const { drawerVariant } = useRailContext();
  // Match WorkplaceSelector: the temporary MUI drawer sits above Foundation portals.
  const portalClassName = drawerVariant === 'temporary' ? '[z-index:1300!important]' : undefined;
  const { translate } = useTranslationWrapper(useTranslation());
  const actionsLabel = translate(
    translationKey('Label.AIChat.ConversationActions', TranslationNamespace.AnalyticsAssistant),
    { name: conversation.title ?? '' },
  );
  const deleteLabel = translate(translationKey('Action.Delete', TranslationNamespace.Controls));
  const handleDelete = useCallback(() => {
    setIsOpen(false);
    onDelete(conversation);
  }, [conversation, onDelete]);

  return (
    <Popover open={isOpen} onOpenChange={setIsOpen}>
      <PopoverTrigger asChild>
        <IconButton
          icon='icon-regular-three-dots-vertical'
          ariaLabel={actionsLabel}
          variant='Utility'
          size='Small'
          isCircular
          isSelected={isOpen}
          className='shrink-0'
        />
      </PopoverTrigger>
      <PopoverContent align='end' ariaLabel={actionsLabel} className={portalClassName}>
        <Menu size='Small' className='width-[180px]'>
          <MenuItem
            value='delete'
            title={deleteLabel}
            className='[&_.foundation-web-menu-item-title]:content-action-alert'
            onSelect={handleDelete}
          />
        </Menu>
      </PopoverContent>
    </Popover>
  );
};

export default ConversationHistoryActions;
