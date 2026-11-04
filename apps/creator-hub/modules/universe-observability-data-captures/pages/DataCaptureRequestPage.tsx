import type { FC } from 'react';
import { useCallback, useMemo } from 'react';
import { useRouter } from 'next/router';
import { PageLoading } from '@modules/miscellaneous/components';
import { creatorHub } from '@modules/miscellaneous/urls';
import DataCaptureRequestForm, {
  type DataCaptureRequestFormMode,
} from '../components/DataCaptureRequestForm';
import ObservabilityDataCapturesGate from '../components/ObservabilityDataCapturesGate';
import type { DataCaptureRequestFormValues } from '../types/dataCaptureRequestFormValues';

type DataCaptureRequestPageProps = {
  mode: DataCaptureRequestFormMode;
};

type DataCaptureRequestPageContentProps = {
  mode: DataCaptureRequestFormMode;
  universeId: number;
};

const DataCaptureRequestPageContent: FC<DataCaptureRequestPageContentProps> = ({
  mode,
  universeId,
}) => {
  const router = useRouter();
  const dataCaptureKey =
    typeof router.query.dataCaptureKey === 'string' ? router.query.dataCaptureKey : undefined;
  const isEditKeyPending = mode === 'edit' && (!router.isReady || dataCaptureKey === undefined);
  const defaultValues = useMemo<Partial<DataCaptureRequestFormValues> | undefined>(() => {
    if (mode !== 'edit' || dataCaptureKey === undefined) {
      return undefined;
    }
    return { key: dataCaptureKey };
  }, [dataCaptureKey, mode]);
  const leave = useCallback(() => {
    void router.push(creatorHub.dashboard.getObservabilityDataCapturesUrl(universeId));
  }, [router, universeId]);

  if (isEditKeyPending) {
    return <PageLoading />;
  }

  return (
    <DataCaptureRequestForm
      mode={mode}
      universeId={universeId}
      defaultValues={defaultValues}
      onCancel={leave}
      onDone={leave}
    />
  );
};

const DataCaptureRequestPage: FC<DataCaptureRequestPageProps> = ({ mode }) => (
  <ObservabilityDataCapturesGate>
    {(universeId) => <DataCaptureRequestPageContent mode={mode} universeId={universeId} />}
  </ObservabilityDataCapturesGate>
);

export default DataCaptureRequestPage;
