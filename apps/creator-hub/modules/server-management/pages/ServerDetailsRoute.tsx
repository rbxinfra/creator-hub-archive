import type { NextLayoutPage } from 'next';
import Authenticated from '@modules/authentication/Authenticated';
import getCreationsPageLayout from '@modules/creations/common/implementations/getCreationsPageLayout';
import ServerDetailsHeader from '../components/ServerDetailsPage/ServerDetailsHeader';
import ServerManagementRouteGate from '../components/ServerManagementRouteGate';
import ServerTypeProvider from '../providers/ServerTypeProvider';
import ServerDetailsPageContainer from './ServerDetailsPageContainer';

const ServerDetailsRoute: NextLayoutPage = () => {
  return (
    <Authenticated>
      <ServerManagementRouteGate>
        <ServerDetailsPageContainer />
      </ServerManagementRouteGate>
    </Authenticated>
  );
};

ServerDetailsRoute.getPageLayout = (page) => (
  <ServerTypeProvider>
    {getCreationsPageLayout(page, {
      title: <ServerDetailsHeader />,
    })}
  </ServerTypeProvider>
);
ServerDetailsRoute.loggerConfig = { rosId: RosTeams.ServerManagement, priority: 'P0' };

export default ServerDetailsRoute;
