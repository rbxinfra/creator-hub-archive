import type { FC, ReactNode } from 'react';
import { useRouter } from 'next/router';
import { StatusCodes } from '@rbx/core';
import { PageLoading } from '@modules/miscellaneous/components';
import { ErrorPage } from '@modules/miscellaneous/error';
import useObservabilityDataCapturesAccess from '../hooks/useObservabilityDataCapturesAccess';

type ObservabilityDataCapturesGateProps = {
  children?: (universeId: number) => ReactNode;
};

const ObservabilityDataCapturesGate: FC<ObservabilityDataCapturesGateProps> = ({ children }) => {
  const { canShow, isPermissionDenied, isUnavailable, universeId } =
    useObservabilityDataCapturesAccess();
  const router = useRouter();

  if (canShow) {
    return children?.(universeId) ?? null;
  }

  if (isUnavailable) {
    void router.replace('/404');
    return null;
  }

  if (isPermissionDenied) {
    return <ErrorPage errorCode={StatusCodes.FORBIDDEN} />;
  }

  return <PageLoading />;
};

export default ObservabilityDataCapturesGate;
