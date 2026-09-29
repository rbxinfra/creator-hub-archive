import type { FunctionComponent } from 'react';
import { useTranslation, withTranslation } from '@rbx/intl';
import CopyTextActionMenuItem from '@modules/creations/common/components/CopyTextActionMenuItem';
import OpenLinkActionMenuItem from '@modules/creations/common/components/OpenLinkActionMenuItem';
import StatusCardContextMenu from '@modules/creations/common/components/StatusCardContextMenu';
import { TranslationNamespace } from '@modules/miscellaneous/localization';
import { www } from '@modules/miscellaneous/urls';

type GroupHeaderContextMenuProps = {
  groupId: number;
};

const GroupHeaderContextMenu: FunctionComponent<GroupHeaderContextMenuProps> = ({ groupId }) => {
  const { translate, ready } = useTranslation();

  if (!ready) {
    return null;
  }

  return (
    <StatusCardContextMenu
      menuItems={[
        <CopyTextActionMenuItem
          actionName={translate('Action.CopyGroupId')}
          itemName={translate('Label.GroupId')}
          key='copy-group-id'
          actionKey='copyGroupId'
          textToCopy={groupId.toString()}
        />,
        <OpenLinkActionMenuItem
          key='view-on-roblox'
          actionKey='viewOnRoblox'
          url={www.getCommunitiesUrl(groupId)}
          actionName={translate('Heading.ViewOnRoblox')}
        />,
      ]}
    />
  );
};

export default withTranslation(GroupHeaderContextMenu, [
  TranslationNamespace.Organization,
  TranslationNamespace.Navigation,
  TranslationNamespace.Creations,
]);
