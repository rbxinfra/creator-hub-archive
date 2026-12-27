import type { FC, ReactNode } from 'react';
import { useRouter } from 'next/router';
import { StatusCodes } from '@rbx/core';
import { useTranslation, withTranslation } from '@rbx/intl';
import { PageLoading } from '@modules/miscellaneous/components';
import FailureView from '@modules/miscellaneous/components/FailureView/FailureView';
import { ErrorPage } from '@modules/miscellaneous/error';
import { TranslationNamespace } from '@modules/miscellaneous/localization';
import { useDataCapturePublishAccess } from '../hooks/useDataCapturePublishAccess';
import useObservabilityDataCapturesAccess from '../hooks/useObservabilityDataCapturesAccess';

type ObservabilityDataCapturesGateProps = {
  /** Saving publishes the config repository, so the pages that save also need publish permission. */
  requirePublish?: boolean;
  children?: (universeId: number) => ReactNode;
};

const ObservabilityDataCapturesGate: FC<ObservabilityDataCapturesGateProps> = ({
  children,
  requirePublish = false,
}) => {
  const { canShow, isPermissionDenied, isUnavailable, universeId } =
    useObservabilityDataCapturesAccess();
  const {
    canPublish,
    hasData: hasPublishData,
    isLoading: isLoadingPublish,
    isError: isPublishLookupError,
    refetch: refetchPublishAccess,
  } = useDataCapturePublishAccess(universeId);
  const { translate } = useTranslation();
  const router = useRouter();

  if (canShow) {
    if (requirePublish && isLoadingPublish) {
      return <PageLoading />;
    }
    // A lookup that never returned says nothing about permission, so it gets a retry instead of a
    // 403. A failed refetch still has the previous answer, and replacing the page with the retry
    // view would throw away the open form.
    if (requirePublish && isPublishLookupError && !hasPublishData) {
      return (
        <FailureView
          title={translate('Heading.FailedToLoadPage')}
          message={translate('Message.FailedToLoadPage')}
          buttonText={translate('Action.FailedToLoadPage')}
          onReload={refetchPublishAccess}
        />
      );
    }
    if (requirePublish && !canPublish) {
      return <ErrorPage errorCode={StatusCodes.FORBIDDEN} />;
    }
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

export default withTranslation(ObservabilityDataCapturesGate, [TranslationNamespace.Error]);
