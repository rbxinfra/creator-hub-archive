import type { ReactNode } from 'react';
import type { NextLayoutPage } from 'next';
import Authenticated from '@modules/authentication/Authenticated';
import ComputeFunctionsGate from '@modules/compute-functions/components/ComputeFunctionsGate';
import ComputeFunctionsTitle from '@modules/compute-functions/components/ComputeFunctionsTitle';
import CreateComputeFunctionContainer from '@modules/compute-functions/containers/CreateComputeFunctionContainer';
import getCreationsPageLayout from '@modules/creations/common/implementations/getCreationsPageLayout';

const CreateComputeFunction: NextLayoutPage = () => (
  <Authenticated>
    <ComputeFunctionsGate>
      <CreateComputeFunctionContainer />
    </ComputeFunctionsGate>
  </Authenticated>
);

CreateComputeFunction.getPageLayout = (page: ReactNode) =>
  getCreationsPageLayout(page, { title: <ComputeFunctionsTitle page='create' /> });
CreateComputeFunction.loggerConfig = { rosId: RosTeams.ServerManagement };

export default CreateComputeFunction;
