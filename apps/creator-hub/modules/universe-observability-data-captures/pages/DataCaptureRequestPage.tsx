import type { FC } from 'react';
import { useCallback, useMemo, useState } from 'react';
import { useRouter } from 'next/router';
import { useTranslation } from '@rbx/intl';
import useTranslationWrapper from '@modules/analytics-translations/useTranslationWrapper';
import withNamespaceSwitchedTranslation from '@modules/analytics-translations/withNamespaceSwitchedTranslation';
import { translationKey } from '@modules/analytics-translations/wrapperFunctions';
import { PageLoading } from '@modules/miscellaneous/components';
import FailureView from '@modules/miscellaneous/components/FailureView/FailureView';
import { TranslationNamespace } from '@modules/miscellaneous/localization';
import { creatorHub } from '@modules/miscellaneous/urls';
import { decodeDataCaptureKeyPathSegment } from '@modules/miscellaneous/urls/creatorHub';
import { dataCaptureApiClient, type DataCaptureApiClient } from '../clients/dataCaptureApiClient';
import DataCaptureClientProvider from '../components/DataCaptureClientProvider';
import DataCaptureRequestForm, {
  type DataCaptureRequestFormMode,
} from '../components/DataCaptureRequestForm';
import ObservabilityDataCapturesGate from '../components/ObservabilityDataCapturesGate';
import { useGetDataCaptureRequests } from '../hooks/useDataCaptureClientRequests';
import type { DataCaptureRequestFormValues } from '../types/dataCaptureRequestFormValues';
import { dataCaptureConfigToFormValues } from '../utils/dataCaptureConfigMapping';

type DataCaptureRequestPageProps = {
  mode: DataCaptureRequestFormMode;
  client?: DataCaptureApiClient;
};

type DataCaptureRequestPageContentProps = {
  universeId: number;
  onLeave: () => void;
};

type DataCaptureEditPageContentProps = DataCaptureRequestPageContentProps & {
  dataCaptureKey: string;
};

const DataCaptureCreatePageContent: FC<DataCaptureRequestPageContentProps> = ({
  universeId,
  onLeave,
}) => (
  <DataCaptureRequestForm
    mode='create'
    universeId={universeId}
    onCancel={onLeave}
    onDone={onLeave}
  />
);

/**
 * Loads the saved request so the form opens with its values. The form keeps the values it opens
 * with, so it waits for a read made after this mounts: a request cached by the list may be older
 * than the saved one, and saving it would overwrite the newer settings.
 */
const DataCaptureEditPageContent: FC<DataCaptureEditPageContentProps> = ({
  universeId,
  dataCaptureKey,
  onLeave,
}) => {
  const { translate } = useTranslationWrapper(useTranslation());
  const requests = useGetDataCaptureRequests(universeId);
  const { refetch } = requests;
  const reload = useCallback(() => {
    void refetch();
  }, [refetch]);
  const row = requests.data?.find((request) => request.key === dataCaptureKey);
  const defaultValues = useMemo<DataCaptureRequestFormValues | undefined>(
    () => (row === undefined ? undefined : dataCaptureConfigToFormValues(row.key, row.config)),
    [row],
  );
  const [openedValues, setOpenedValues] = useState<DataCaptureRequestFormValues>();
  const isFreshRead = requests.isFetchedAfterMount && !requests.isError;
  if (openedValues === undefined && isFreshRead && defaultValues !== undefined) {
    setOpenedValues(defaultValues);
  }

  if (openedValues === undefined && !requests.isFetchedAfterMount) {
    return <PageLoading />;
  }

  // No row to edit: the fresh read failed, or the key has no valid entry. Once the form is open it
  // stays open, so a failed background refetch does not unmount it.
  if (openedValues === undefined) {
    return (
      <FailureView
        title={translate(translationKey('Heading.FailedToLoadPage', TranslationNamespace.Error))}
        message={translate(translationKey('Message.FailedToLoadPage', TranslationNamespace.Error))}
        buttonText={translate(
          translationKey('Action.FailedToLoadPage', TranslationNamespace.Error),
        )}
        onReload={reload}
      />
    );
  }

  return (
    <DataCaptureRequestForm
      mode='edit'
      universeId={universeId}
      defaultValues={openedValues}
      onCancel={onLeave}
      onDone={onLeave}
    />
  );
};

const TranslatedDataCaptureEditPageContent = withNamespaceSwitchedTranslation(
  DataCaptureEditPageContent,
  [TranslationNamespace.Error],
);

const DataCaptureRequestPageContent: FC<
  DataCaptureRequestPageContentProps & { mode: DataCaptureRequestFormMode }
> = ({ mode, universeId, onLeave }) => {
  const router = useRouter();
  const dataCaptureKey =
    typeof router.query.dataCaptureKey === 'string'
      ? decodeDataCaptureKeyPathSegment(router.query.dataCaptureKey)
      : undefined;
  const isEditKeyPending = mode === 'edit' && (!router.isReady || dataCaptureKey === undefined);

  if (isEditKeyPending) {
    return <PageLoading />;
  }
  if (mode === 'edit' && dataCaptureKey !== undefined) {
    return (
      <TranslatedDataCaptureEditPageContent
        // Next.js keeps this page mounted when the route changes to another request, and the form
        // keeps the values and locked key it opened with.
        key={`${universeId}:${dataCaptureKey}`}
        universeId={universeId}
        dataCaptureKey={dataCaptureKey}
        onLeave={onLeave}
      />
    );
  }
  return <DataCaptureCreatePageContent universeId={universeId} onLeave={onLeave} />;
};

const DataCaptureRequestPage: FC<DataCaptureRequestPageProps> = ({
  mode,
  client = dataCaptureApiClient,
}) => {
  const router = useRouter();
  const renderPage = useCallback(
    (universeId: number) => {
      const onLeave = () => {
        void router.push(creatorHub.dashboard.getObservabilityDataCapturesUrl(universeId));
      };
      return (
        <DataCaptureClientProvider client={client}>
          <DataCaptureRequestPageContent mode={mode} universeId={universeId} onLeave={onLeave} />
        </DataCaptureClientProvider>
      );
    },
    [client, mode, router],
  );

  return <ObservabilityDataCapturesGate requirePublish>{renderPage}</ObservabilityDataCapturesGate>;
};

export default DataCaptureRequestPage;
