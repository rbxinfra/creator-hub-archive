import type { FC } from 'react';
import React, { useState } from 'react';
import { useFlag } from '@rbx/flags';
import { useTranslation } from '@rbx/intl';
import { Tabs, Tab, Typography } from '@rbx/ui';
import { enableEarlyTestersUserOwnedGame } from '@generated/flags/creatorGameops';
import { PageLoading } from '@modules/miscellaneous/components';
import { useCurrentGame } from '@modules/providers/game/GameProvider';
import AssetPermissionsContainer from '../../asset/components/asset-permissions/AssetPermissionsContainer';
import CollaboratorPermissionsAccessContainer from './CollaboratorPermissionsAccessContainer';
import CollaboratorPermissionsTabContainer from './CollaboratorPermissionsTabContainer';
import usePermissionsTabbedContainerStyles from './PermissionsTabbedContainer.style';

const PermissionsTabbedContainer: FC = () => {
  const { translate } = useTranslation();
  const { gameDetails } = useCurrentGame();
  const { ready: isEarlyTestersUserGameFlagReady, value: isEarlyTestersUserGameFlagEnabled } =
    useFlag(enableEarlyTestersUserOwnedGame);
  const isUserOwnedGame = gameDetails?.creator?.type === 'User';

  const {
    classes: { sectionHeader, permissionTabs },
  } = usePermissionsTabbedContainerStyles();
  const tabsList = [
    { label: translate('Tab.Collaborators'), key: 'collaborators' },
    { label: translate('Tab.Assets'), key: 'assets' },
  ];
  const [selectedTab, setSelectedTab] = useState('collaborators');
  const changeTab = (event: React.SyntheticEvent, newValue: string) => {
    setSelectedTab(newValue);
  };

  return (
    <div>
      <Typography classes={{ root: sectionHeader }} component='h1' variant='h1'>
        {translate('Title.Permissions')}
      </Typography>
      <Tabs value={selectedTab} onChange={changeTab} className={permissionTabs}>
        {tabsList.map((tab) => (
          <Tab key={tab.key} value={tab.key} label={tab.label} />
        ))}
      </Tabs>
      {selectedTab === 'assets' && <AssetPermissionsContainer asSubtab />}
      {selectedTab === 'collaborators' &&
        (!isEarlyTestersUserGameFlagReady ? (
          <PageLoading />
        ) : isEarlyTestersUserGameFlagEnabled && isUserOwnedGame ? (
          <CollaboratorPermissionsTabContainer />
        ) : (
          <CollaboratorPermissionsAccessContainer />
        ))}
    </div>
  );
};

export default PermissionsTabbedContainer;
