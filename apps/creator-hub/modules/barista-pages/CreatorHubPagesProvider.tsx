import type { PropsWithChildren } from 'react';
import { useCallback } from 'react';
import type { PageErrorProps, PageFallbacks } from '@rbx/barista-pages';
import { BaristaPagesProvider } from '@rbx/barista-pages';
import { StatusCodes } from '@rbx/core';
import PageLoading from '@modules/miscellaneous/components/PageLoading';
import ErrorPage from '@modules/miscellaneous/error/components/ErrorPage';
import PageNotFound from '@modules/miscellaneous/error/components/PageNotFound';
import LoadError from '@modules/miscellaneous/error/LoadError';

const Loading = () => <PageLoading />;
const Forbidden = () => <ErrorPage errorCode={StatusCodes.FORBIDDEN} />;

function PageError({ recovery }: PageErrorProps) {
  const retry = useCallback(() => {
    if (recovery.canRetry) {
      void recovery.retry();
    }
  }, [recovery]);
  return recovery.canRetry ? (
    <LoadError onReload={retry} />
  ) : (
    <ErrorPage errorCode={StatusCodes.BAD_REQUEST} />
  );
}

const fallbacks = {
  loading: Loading,
  paused: Loading,
  accessError: PageError,
  requiredError: PageError,
  forbidden: Forbidden,
  notFound: PageNotFound,
} satisfies PageFallbacks;

export default function CreatorHubPagesProvider({ children }: PropsWithChildren) {
  return <BaristaPagesProvider fallback={fallbacks}>{children}</BaristaPagesProvider>;
}
