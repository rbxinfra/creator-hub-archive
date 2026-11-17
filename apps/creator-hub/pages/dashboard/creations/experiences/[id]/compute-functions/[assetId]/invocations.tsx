import type { ReactNode } from 'react';
import type { NextLayoutPage } from 'next';
import Authenticated from '@modules/authentication/Authenticated';
import ComputeFunctionsGate from '@modules/compute-functions/components/ComputeFunctionsGate';
import ComputeFunctionsTitle from '@modules/compute-functions/components/ComputeFunctionsTitle';
import ComputeFunctionInvocationsContainer from '@modules/compute-functions/containers/ComputeFunctionInvocationsContainer';
import getCreationsPageLayout from '@modules/creations/common/implementations/getCreationsPageLayout';

const ComputeFunctionInvocations: NextLayoutPage = () => (
  <Authenticated>
    <ComputeFunctionsGate>
      <ComputeFunctionInvocationsContainer />
    </ComputeFunctionsGate>
  </Authenticated>
);

ComputeFunctionInvocations.getPageLayout = (page: ReactNode) =>
  getCreationsPageLayout(page, { title: <ComputeFunctionsTitle page='invocations' /> });
ComputeFunctionInvocations.loggerConfig = { rosId: RosTeams.ServerManagement };

export default ComputeFunctionInvocations;
