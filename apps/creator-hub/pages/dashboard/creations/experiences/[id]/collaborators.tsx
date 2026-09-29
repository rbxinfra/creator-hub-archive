import type { NextLayoutPage } from 'next';
import { Translate } from '@rbx/intl';
import getCreationsPageLayout from '@modules/creations/common/implementations/getCreationsPageLayout';
import CollaboratorPermissionsAccessContainer from '@modules/creations/permissions/containers/CollaboratorPermissionsAccessContainer';

const Permissions: NextLayoutPage = () => {
  return <CollaboratorPermissionsAccessContainer />;
};

Permissions.getPageLayout = (page) =>
  getCreationsPageLayout(page, {
    title: <Translate namespace='CreatorDashboard.Creations' translationKey='Tab.Collaborators' />,
  });
Permissions.loggerConfig = { rosId: RosTeams.CollaborativeTools };

export default Permissions;
