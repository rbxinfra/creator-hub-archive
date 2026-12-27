import type { ReactNode } from 'react';
import type { NextLayoutPage } from 'next';
import Authenticated from '@modules/authentication/Authenticated';
import ComputeFunctionsGate from '@modules/compute-functions/components/ComputeFunctionsGate';
import ComputeFunctionsTitle from '@modules/compute-functions/components/ComputeFunctionsTitle';
import ComputeFunctionsContainer from '@modules/compute-functions/containers/ComputeFunctionsContainer';
import getCreationsPageLayout from '@modules/creations/common/implementations/getCreationsPageLayout';

const ComputeFunctions: NextLayoutPage = () => (
  <Authenticated>
    <ComputeFunctionsGate>
      <ComputeFunctionsContainer />
    </ComputeFunctionsGate>
  </Authenticated>
);

ComputeFunctions.getPageLayout = (page: ReactNode) =>
  getCreationsPageLayout(page, { title: <ComputeFunctionsTitle /> });
ComputeFunctions.loggerConfig = { rosId: RosTeams.ServerManagement };

export default ComputeFunctions;
