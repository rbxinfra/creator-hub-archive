import type { NextLayoutPage } from 'next';
import getAnalyticsPageLayout from '@modules/experience-analytics-shared/pages/getUniverseAnalyticsPageLayout';
import CreatePlacementPageContent from '@modules/immersive-ads/pages/CreatePlacementPageContent';

const EditPlacementPage: NextLayoutPage = () => {
  return <CreatePlacementPageContent isTemplateEdit />;
};

EditPlacementPage.getPageLayout = (page) =>
  getAnalyticsPageLayout(page, { noNavigationItem: true });
EditPlacementPage.loggerConfig = { rosId: RosTeams.PublisherExperience };

export default EditPlacementPage;
