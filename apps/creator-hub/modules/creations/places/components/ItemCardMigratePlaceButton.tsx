import type { FunctionComponent } from 'react';
import React from 'react';
import { useRouter } from 'next/router';
import { useTranslation } from '@rbx/intl';
import { Typography } from '@rbx/ui';
import { resolveServerManagementUrl } from '@modules/server-management/utils/serverManagementRoutes';
import TrackedMenuItem from '../../common/components/TrackedMenuItem';
import type CreationData from '../../common/interfaces/CreationData';

export interface ItemCardMigratePlaceButtonProps {
  creation: CreationData;
  handleClose: () => void;
  isDisabled?: boolean;
}

const ItemCardMigratePlaceButton: FunctionComponent<
  React.PropsWithChildren<ItemCardMigratePlaceButtonProps>
> = ({ creation, handleClose, isDisabled }) => {
  const { translate } = useTranslation();
  const router = useRouter();

  return (
    <TrackedMenuItem
      data-testid='experience-menu-item-migrate-server'
      onClick={() => {
        void resolveServerManagementUrl(creation.universeId ?? 0).then((serverManagementUrl) =>
          // oxlint-disable-next-line rbx/no-router-navigation-in-click-handler -- pre-existing router.push; the target depends on a flag resolved on click
          router.push(serverManagementUrl),
        );
        handleClose();
      }}
      itemKey='Action.RestartServers'
      disabled={isDisabled}>
      <Typography>{translate('Action.RestartServers')}</Typography>
    </TrackedMenuItem>
  );
};

export default ItemCardMigratePlaceButton;
