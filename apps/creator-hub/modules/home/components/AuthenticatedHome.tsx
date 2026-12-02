import type { FunctionComponent } from 'react';
import React from 'react';
import type { TUser } from '@modules/authentication/types';
import getHomePageAnalyticsSectionProviders from '@modules/experience-analytics-shared/pages/getHomePageAnalyticsSectionProviders';
import { CreatorProvider } from '../providers/CreatorProvider';
import { BannerProvider } from './banners/BannerProvider';
import Home from './Home';

type TAuthenticatedHomeProps = {
  user: TUser;
};

// Entry point for the authenticated Home feature graph. HomeContainer only
// imports this on demand, so it must stay the single static owner of Home and
// its providers.
const AuthenticatedHome: FunctionComponent<TAuthenticatedHomeProps> = ({ user }) => (
  <CreatorProvider user={user}>
    <BannerProvider>{getHomePageAnalyticsSectionProviders(<Home />)}</BannerProvider>
  </CreatorProvider>
);

export default AuthenticatedHome;
