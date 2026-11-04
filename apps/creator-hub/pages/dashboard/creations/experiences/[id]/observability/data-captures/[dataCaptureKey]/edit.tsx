import type { NextLayoutPage } from 'next';
import getCreationsPageLayout from '@modules/creations/common/implementations/getCreationsPageLayout';
import ObservabilityDataCapturesPageTitle from '@modules/universe-observability-data-captures/components/ObservabilityDataCapturesPageTitle';
import DataCaptureRequestPage from '@modules/universe-observability-data-captures/pages/DataCaptureRequestPage';

const EditObservabilityDataCapturePage: NextLayoutPage = () => {
  return <DataCaptureRequestPage mode='edit' />;
};

EditObservabilityDataCapturePage.getPageLayout = (page) =>
  getCreationsPageLayout(page, { title: <ObservabilityDataCapturesPageTitle variant='edit' /> });
EditObservabilityDataCapturePage.loggerConfig = { rosId: RosTeams.Analytics };

export default EditObservabilityDataCapturePage;
