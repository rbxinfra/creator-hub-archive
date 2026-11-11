import { type FC, useMemo } from 'react';
import type { NextLayoutPage } from 'next';
import { Translate } from '@rbx/intl';
import Authenticated from '@modules/authentication/Authenticated';
import DevexContainer from '@modules/devex/global/pageContainer/components/DevexContainer';
import LuobuDevexContainer from '@modules/devex/luobu/devex/components/Devex';
import getFinanceLayout from '@modules/finance/getFinanceLayout';
import { PageLoading } from '@modules/miscellaneous/components';
import PageNotFound from '@modules/miscellaneous/error/components/PageNotFound';
import { useGroups } from '@modules/providers/groups/GroupsProvider';
import { useIsUserEligibleForDevEx } from '@modules/react-query/devex/useIsUserEligibleForDevEx';

const DevexContent: FC = () => {
  const { isUserEligibleForDevEx, isFetched } = useIsUserEligibleForDevEx();

  const content = useMemo(() => {
    if (process.env.buildTarget === 'global' && isFetched && isUserEligibleForDevEx) {
      return <DevexContainer />;
    }
    if (process.env.buildTarget === 'luobu') {
      return <LuobuDevexContainer />;
    }
    return <PageLoading />;
  }, [isFetched, isUserEligibleForDevEx]);

  return content;
};

const Devex: NextLayoutPage = () => {
  const { currentGroup, isFetched } = useGroups();
  const content = currentGroup ? <PageNotFound /> : <DevexContent />;

  return <Authenticated>{isFetched ? content : <PageLoading />}</Authenticated>;
};

Devex.getPageLayout = (page) =>
  getFinanceLayout(page, {
    title: <Translate namespace='CreatorDashboard.Features' translationKey='Label.DevEx' />,
  });
Devex.loggerConfig = { rosId: RosTeams.PaymentsAndFraud };

export default Devex;
