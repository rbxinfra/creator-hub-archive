import type { NextLayoutPage } from 'next';
import getCreationsPageLayout from '@modules/creations/common/implementations/getCreationsPageLayout';
import ObservabilityDataCapturesPageTitle from '@modules/universe-observability-data-captures/components/ObservabilityDataCapturesPageTitle';
import DataCaptureRequestPage from '@modules/universe-observability-data-captures/pages/DataCaptureRequestPage';

const CreateObservabilityDataCapturePage: NextLayoutPage = () => {
  return <DataCaptureRequestPage mode='create' />;
};

CreateObservabilityDataCapturePage.getPageLayout = (page) =>
  getCreationsPageLayout(page, { title: <ObservabilityDataCapturesPageTitle variant='create' /> });
CreateObservabilityDataCapturePage.loggerConfig = { rosId: RosTeams.Analytics };

export default CreateObservabilityDataCapturePage;
