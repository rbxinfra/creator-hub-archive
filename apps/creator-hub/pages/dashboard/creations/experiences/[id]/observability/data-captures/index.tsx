import type { NextLayoutPage } from 'next';
import getCreationsPageLayout from '@modules/creations/common/implementations/getCreationsPageLayout';
import ObservabilityDataCapturesPageTitle from '@modules/universe-observability-data-captures/components/ObservabilityDataCapturesPageTitle';
import ObservabilityDataCapturesPage from '@modules/universe-observability-data-captures/pages/ObservabilityDataCapturesPage';

const ObservabilityDataCapturesListPage: NextLayoutPage = () => {
  return <ObservabilityDataCapturesPage />;
};

ObservabilityDataCapturesListPage.getPageLayout = (page) =>
  getCreationsPageLayout(page, { title: <ObservabilityDataCapturesPageTitle variant='list' /> });
ObservabilityDataCapturesListPage.loggerConfig = { rosId: RosTeams.Analytics };

export default ObservabilityDataCapturesListPage;
