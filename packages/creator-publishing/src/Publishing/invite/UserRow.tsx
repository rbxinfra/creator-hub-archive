import type { FunctionComponent, ReactNode } from 'react';
import React from 'react';
import {
  Avatar,
  Badge,
  ListItem,
  ListItemTrailingIcon,
  Tooltip,
  TooltipTrigger,
} from '@rbx/foundation-ui';
import { useTranslationWithNamespace } from '@rbx/intl';
import type { UserProfile } from './types';

export type TUserRowProps = {
  user: UserProfile;
  onClick: () => void;
  isSelected: boolean;
  isDisabled?: boolean;
  isIneligible?: boolean;
};

const UserRow: FunctionComponent<TUserRowProps> = ({
  user,
  onClick,
  isSelected,
  isDisabled,
  isIneligible,
}) => {
  const { translate } = useTranslationWithNamespace('CreatorDashboard.Publishing');

  const cantInviteBadge: ReactNode = (
    <Tooltip title={translate('Tooltip.EarlyTesterIneligible')} position='top-end'>
      <TooltipTrigger asChild>
        <Badge label={translate('Tooltip.CantInvite')} shape='Box' />
      </TooltipTrigger>
    </Tooltip>
  );

  return (
    <ListItem
      isContained
      size='Small'
      divider='None'
      title={user.displayName}
      metadata={user.username}
      leading={
        <Avatar
          src={user.avatarHeadshotUrl}
          size='Small'
          alt=''
          className={isDisabled ? '[opacity:0.5]' : ''}
        />
      }
      trailing={
        isIneligible ? (
          cantInviteBadge
        ) : isSelected ? (
          <ListItemTrailingIcon name='icon-filled-check' />
        ) : undefined
      }
      onSelect={isDisabled ? undefined : onClick} // Note: onSelect being undefined disables the ListItem.
      // The padding on the inner containers is not exposed, so we do this to match the designs...
      // It's not natively possible to change the color on the text, and theres no disable styling for the ListItem so
      // we have this hack...
      className={`radius-medium padding-x-small [&_.padding-y-large]:padding-y-medium${isDisabled ? ' [&_.text-body-small]:[opacity:0.5] [&_.text-title-medium]:[opacity:0.5]' : ''}`}
    />
  );
};

export default UserRow;
