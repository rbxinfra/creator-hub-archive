import type { ReactNode } from 'react';
import type { NextLayoutPage } from 'next';
import { Translate } from '@rbx/intl';
import { isUpdatedSettingsNavigationEnabled } from '@generated/flags/creatorPlatform';
import getCreationsPageLayout from '@modules/creations/common/implementations/getCreationsPageLayout';

const ContentRating: NextLayoutPage = () => null;

ContentRating.getPageLayout = (page: ReactNode) =>
  getCreationsPageLayout(page, {
    flag: isUpdatedSettingsNavigationEnabled,
    title: (
      <Translate namespace='CreatorDashboard.Navigation' translationKey='Heading.ContentRatings' />
    ),
  });
ContentRating.loggerConfig = { rosId: RosTeams.Publishing };

export default ContentRating;
