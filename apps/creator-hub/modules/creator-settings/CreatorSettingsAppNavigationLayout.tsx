import type { ReactNode } from 'react';
import CreatorHubLayout from '@modules/creator-hub-layout/CreatorHubLayout';
import CreatorNotificationsSettingsProvider from './hooks/CreatorNotificationsSettingsContext';
import { CreatorSettingsLeftNavigation } from './leftNavigation/CreatorSettingsLeftNavigation';

type TLayoutProps = {
  title?: ReactNode;
  noBreadCrumbs?: boolean;
  beta?: boolean;
  omitPageTitle?: boolean;
};

export const getCreatorSettingsAppNavigationLayout = (
  page: ReactNode,
  props: TLayoutProps = {},
) => (
  <CreatorHubLayout
    {...props}
    PageProvider={CreatorNotificationsSettingsProvider}
    leftNavigationContents={<CreatorSettingsLeftNavigation />}
    secondarySize='small'>
    {page}
  </CreatorHubLayout>
);
