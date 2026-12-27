import type { NextLayoutPage } from 'next';
import Authenticated from '@modules/authentication/Authenticated';
import getCreationsPageLayout from '@modules/creations/common/implementations/getCreationsPageLayout';
import ServerListHeader from '../components/ServerListPage/ServerListHeader';
import ServerManagementRouteGate from '../components/ServerManagementRouteGate';
import UniversePlacesProvider from '../providers/UniversePlacesProvider';
import ServerListPageContainer from './ServerListPageContainer';

const ServerListRoute: NextLayoutPage = () => {
  return (
    <Authenticated>
      <ServerManagementRouteGate>
        <ServerListPageContainer />
      </ServerManagementRouteGate>
    </Authenticated>
  );
};

ServerListRoute.getPageLayout = (page) =>
  getCreationsPageLayout(page, {
    title: (
      <UniversePlacesProvider>
        <ServerListHeader />
      </UniversePlacesProvider>
    ),
  });
ServerListRoute.loggerConfig = { rosId: RosTeams.ServerManagement, priority: 'P0' };

export default ServerListRoute;
