import type { FC, ReactNode } from 'react';
import type { NextLayoutPage } from 'next';
import { StatusCodes } from '@rbx/core';
import { Translate } from '@rbx/intl';
import Authenticated from '@modules/authentication/Authenticated';
import CreatorHubLayout from '@modules/creator-hub-layout/CreatorHubLayout';
import usePersonalDevexContext from '@modules/devex/hooks/usePersonalDevexContext';
import LuobuCashOutContainer from '@modules/devex/luobu/cashOut/components/CashOut';
import { PageLoading } from '@modules/miscellaneous/components';
import { ErrorPage } from '@modules/miscellaneous/error';

const getCashOutPageLayout = (page: ReactNode) => (
  <CreatorHubLayout
    title={<Translate namespace='CreatorDashboard.Navigation' translationKey='Heading.DevEx' />}>
    {page}
  </CreatorHubLayout>
);

const LuobuCashOutContent: FC = () => {
  const isPersonalContextReady = usePersonalDevexContext();

  return isPersonalContextReady ? <LuobuCashOutContainer /> : <PageLoading />;
};

const CashOut: NextLayoutPage = () => {
  if (process.env.buildTarget === 'luobu') {
    return (
      <Authenticated>
        <LuobuCashOutContent />
      </Authenticated>
    );
  }
  return <ErrorPage errorCode={StatusCodes.NOT_FOUND} />;
};

CashOut.getPageLayout = getCashOutPageLayout;
CashOut.loggerConfig = { rosId: RosTeams.PaymentsAndFraud };

export default CashOut;
