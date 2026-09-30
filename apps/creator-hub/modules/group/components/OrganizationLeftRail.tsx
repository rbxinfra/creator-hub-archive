import React, { useMemo } from 'react';
import { useRouter } from 'next/router';
import { useFlag } from '@rbx/flags';
import { useTranslation } from '@rbx/intl';
import { Thumbnail2d, ThumbnailTypes, GroupIconSize } from '@rbx/thumbnails';
import { makeStyles } from '@rbx/ui';
import { enableGroupModerationPage } from '@generated/flags/groups';
import LeftNavigationMenuV2 from '@modules/navigation/leftNavigation/components/LeftNavigationMenuV2';
import { useCurrentGroup } from '@modules/providers/groups/GroupsProvider';
import GroupHeaderContextMenu from './GroupHeaderContextMenu';

const useStyles = makeStyles()(() => ({
  avatar: {
    display: 'block',
    width: '100%',
    height: '100%',
    maxWidth: 32,
    maxHeight: 32,
  },
}));
const OrganizationLeftRail: React.FC = () => {
  const { translate } = useTranslation();
  const group = useCurrentGroup();
  const { value: isGroupModerationPageEnabled } = useFlag(enableGroupModerationPage);
  const {
    classes: { avatar },
  } = useStyles();
  const { pathname } = useRouter();

  const items = useMemo(() => {
    const menuItems = [];
    const groupBaseUrl = '/dashboard/group';
    menuItems.push({
      key: 'profile',
      href: `${groupBaseUrl}/profile`,
      label: translate('Label.GroupProfile'),
    });
    menuItems.push({
      key: 'members',
      href: `${groupBaseUrl}/members`,
      label: translate('Heading.Members'),
    });
    menuItems.push({
      key: 'roles',
      href: `${groupBaseUrl}/roles`,
      label: translate('Heading.Roles'),
    });
    if (isGroupModerationPageEnabled) {
      menuItems.push({
        key: 'moderation',
        href: `${groupBaseUrl}/moderation`,
        label: translate('Heading.Moderation'),
      });
    }
    menuItems.push({
      key: 'activity-history',
      href: `${groupBaseUrl}/activity-history`,
      label: translate('Label.ActivityHistory'),
    });

    return menuItems;
  }, [translate, isGroupModerationPageEnabled]);

  const activeKey = useMemo(() => {
    if (pathname.includes('roles')) {
      return 'roles';
    }
    return pathname.split('/').pop();
  }, [pathname]);

  return (
    <LeftNavigationMenuV2
      activeKey={activeKey}
      icon={
        <Thumbnail2d
          containerClass={avatar}
          type={ThumbnailTypes.groupIcon}
          // eslint-disable-next-line no-underscore-dangle -- imported for package
          size={GroupIconSize._150x150}
          targetId={group?.id ?? 0}
          alt={group?.name ?? ''}
        />
      }
      header={group?.name}
      headerAction={group?.id ? <GroupHeaderContextMenu groupId={group.id} /> : undefined}
      items={items}
    />
  );
};

export default OrganizationLeftRail;
