import type { ReactNode } from 'react';
import type { NextLayoutPage } from 'next';
import Authenticated from '@modules/authentication/Authenticated';
import ComputeFunctionsGate from '@modules/compute-functions/components/ComputeFunctionsGate';
import ComputeFunctionsTitle from '@modules/compute-functions/components/ComputeFunctionsTitle';
import ComputeFunctionInvocationLogsContainer from '@modules/compute-functions/containers/ComputeFunctionInvocationLogsContainer';
import getCreationsPageLayout from '@modules/creations/common/implementations/getCreationsPageLayout';

const ComputeFunctionInvocationLogs: NextLayoutPage = () => (
  <Authenticated>
    <ComputeFunctionsGate>
      <ComputeFunctionInvocationLogsContainer />
    </ComputeFunctionsGate>
  </Authenticated>
);

ComputeFunctionInvocationLogs.getPageLayout = (page: ReactNode) =>
  getCreationsPageLayout(page, { title: <ComputeFunctionsTitle page='invocationLogs' /> });
ComputeFunctionInvocationLogs.loggerConfig = { rosId: RosTeams.ServerManagement };

export default ComputeFunctionInvocationLogs;
