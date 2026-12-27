import type { FunctionComponent } from 'react';
import React, { useCallback, useState } from 'react';
import {
  IconButton,
  Menu,
  MenuItem,
  Popover,
  PopoverContent,
  PopoverTrigger,
} from '@rbx/foundation-ui';
import { useTranslation, useTranslationWithNamespace } from '@rbx/intl';
import unifiedLoggerClient from '@modules/eventStream/unifiedLoggerClient';
import { TranslationNamespace } from '@modules/miscellaneous/localization';
import type { ActivityFeedItemInfo } from '../hooks/useActivityFeedItemInfo';
import { getEventTypeName } from '../utils/eventTypeUtils';

interface ActivityFeedItemCardContainerProps {
  activityFeedItemInfo: ActivityFeedItemInfo;
}

const ActivityFeedItemCardContainer: FunctionComponent<
  React.PropsWithChildren<ActivityFeedItemCardContainerProps>
> = ({ activityFeedItemInfo }) => {
  const [isMenuOpen, setIsMenuOpen] = useState<boolean>(false);
  const { translate } = useTranslation();
  const { translate: translateCreations } = useTranslationWithNamespace(
    TranslationNamespace.Creations,
  );
  // The Creations namespace is not loaded on the routes that render the activity feed,
  // so fall back to the registered English string when the lookup is empty.
  const moreOptionsLabel = translateCreations('Action.MoreOptions') || 'More options';

  const handleClose = useCallback(() => {
    setIsMenuOpen(false);
  }, []);

  return (
    <Popover open={isMenuOpen} onOpenChange={setIsMenuOpen}>
      <PopoverTrigger asChild>
        <IconButton
          as='button'
          data-testid='experience-options-button'
          ariaLabel={moreOptionsLabel}
          className='!inline-flex !size-700 margin-left-[var(--size-100)]'
          icon='icon-filled-three-dots-horizontal'
          variant='Utility'
          size='Small'
          isCircular
          isSelected={isMenuOpen}
        />
      </PopoverTrigger>
      <PopoverContent side='bottom' align='start' ariaLabel={moreOptionsLabel}>
        <Menu data-testid='experience-options-menu' size='Medium'>
          {activityFeedItemInfo.viewBasicSettingsLink && (
            <MenuItem
              data-testid='experience-menu-item-migrate-server'
              onSelect={() => {
                handleClose();
                window.open(activityFeedItemInfo.viewBasicSettingsLink, '_blank')?.focus();
                // Log click event for "View Basic Settings" button
                unifiedLoggerClient.logClickEvent({
                  eventName: 'clickActivityFeedEvent.viewBasicSettings',
                  parameters: {
                    eventType: getEventTypeName(activityFeedItemInfo.filters.eventType),
                  },
                });
              }}
              disabled={false}
              title={translate('Action.ViewBasicSettings')}
              value='view-basic-settings'
            />
          )}
          {activityFeedItemInfo.viewOnRobloxLink && (
            <MenuItem
              data-testid='experience-menu-item-migrate-server'
              onSelect={() => {
                handleClose();
                window.open(activityFeedItemInfo.viewOnRobloxLink, '_blank')?.focus();
                // Log click event for "View On Roblox" button
                unifiedLoggerClient.logClickEvent({
                  eventName: 'clickActivityFeedEvent.viewOnRoblox',
                  parameters: {
                    eventType: getEventTypeName(activityFeedItemInfo.filters.eventType),
                  },
                });
              }}
              disabled={false}
              title={translate('Action.ViewOnRoblox')}
              value='view-on-roblox'
            />
          )}
        </Menu>
      </PopoverContent>
    </Popover>
  );
};

export default ActivityFeedItemCardContainer;
