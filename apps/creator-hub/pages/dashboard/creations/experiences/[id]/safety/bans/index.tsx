import type { NextLayoutPage } from 'next';
import UserBansContainer from '@modules/safety-controls/bans/components/UserBansContainer';
import getUserBansPageLayout from '@modules/safety-controls/bans/layout/GetUserBansPageLayout';

const UserBans: NextLayoutPage = () => {
  return <UserBansContainer />;
};

UserBans.getPageLayout = getUserBansPageLayout;
UserBans.loggerConfig = { rosId: RosTeams.Safety, priority: 'P0' };

export default UserBans;
