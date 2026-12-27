import type { NextLayoutPage } from 'next';
import { Translate } from '@rbx/intl';
import Authenticated from '@modules/authentication/Authenticated';
import getCreationsPageLayout from '@modules/creations/common/implementations/getCreationsPageLayout';
import ServerManagementRouteGate from '../components/ServerManagementRouteGate';
import ServerManagementPage from './ServerManagementPageContainer';

const ServerManagementRoute: NextLayoutPage = () => {
  return (
    <Authenticated>
      <ServerManagementRouteGate>
        <ServerManagementPage />
      </ServerManagementRouteGate>
    </Authenticated>
  );
};

ServerManagementRoute.getPageLayout = (page) =>
  getCreationsPageLayout(page, {
    title: (
      <Translate
        namespace='CreatorDashboard.Navigation'
        translationKey='Heading.ServerManagement'
      />
    ),
  });
ServerManagementRoute.loggerConfig = { rosId: RosTeams.ServerManagement, priority: 'P0' };

export default ServerManagementRoute;
