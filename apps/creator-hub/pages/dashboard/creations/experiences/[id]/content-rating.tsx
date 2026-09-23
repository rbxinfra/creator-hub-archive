import type { ReactNode } from 'react';
import type { NextLayoutPage } from 'next';
import { Translate } from '@rbx/intl';
import { isUpdatedSettingsNavigationEnabled } from '@generated/flags/creatorPlatform';
import getStaticFeatureFlaggedCreationsPageLayout from '@modules/creations/common/implementations/getStaticFeatureFlaggedCreationsPageLayout';

const ContentRating: NextLayoutPage = () => null;

ContentRating.getPageLayout = (page: ReactNode) =>
  getStaticFeatureFlaggedCreationsPageLayout(page, {
    flag: isUpdatedSettingsNavigationEnabled,
    title: (
      <Translate namespace='CreatorDashboard.Navigation' translationKey='Heading.ContentRatings' />
    ),
  });
ContentRating.loggerConfig = { rosId: RosTeams.Publishing };

export default ContentRating;
