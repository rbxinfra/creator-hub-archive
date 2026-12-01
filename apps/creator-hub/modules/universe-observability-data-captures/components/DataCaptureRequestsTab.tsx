import { useCallback, type FC } from 'react';
import { useTranslation } from '@rbx/intl';
import useTranslationWrapper from '@modules/analytics-translations/useTranslationWrapper';
import { translationKey } from '@modules/analytics-translations/wrapperFunctions';
import { EmptyState, PageLoading } from '@modules/miscellaneous/components';
import FailureView from '@modules/miscellaneous/components/FailureView/FailureView';
import { TranslationNamespace } from '@modules/miscellaneous/localization';
import {
  isDataCaptureRequestListEmpty,
  useGetDataCaptureRequests,
} from '../hooks/useDataCaptureClientRequests';
import DataCaptureCreateLink from './DataCaptureCreateLink';
import DataCaptureRequestsTable from './DataCaptureRequestsTable';

type DataCaptureRequestsTabProps = {
  universeId: number;
};

const DataCaptureRequestsTab: FC<DataCaptureRequestsTabProps> = ({ universeId }) => {
  const requests = useGetDataCaptureRequests(universeId);
  const { refetch } = requests;
  const { translate, tPendingTranslation } = useTranslationWrapper(useTranslation());
  const reloadRequests = useCallback(() => {
    void refetch();
  }, [refetch]);

  if (requests.isLoading) {
    return <PageLoading />;
  }

  if (requests.isError) {
    return (
      <FailureView
        title={translate(translationKey('Heading.FailedToLoadPage', TranslationNamespace.Error))}
        message={translate(translationKey('Message.FailedToLoadPage', TranslationNamespace.Error))}
        buttonText={translate(
          translationKey('Action.FailedToLoadPage', TranslationNamespace.Error),
        )}
        onReload={reloadRequests}
      />
    );
  }

  if (!isDataCaptureRequestListEmpty(requests)) {
    return <DataCaptureRequestsTable universeId={universeId} requests={requests.data ?? []} />;
  }

  return (
    <EmptyState
      title={tPendingTranslation(
        'No data capture requests',
        'Empty state heading on the Request tab when the experience has no data capture requests.',
        translationKey(
          'Title.EmptyDataCaptureRequests',
          TranslationNamespace.AnalyticsObservability,
        ),
      )}
      description={tPendingTranslation(
        'Create a request to start collecting diagnostic data from your experience.',
        'Empty state body on the Request tab when the experience has no data capture requests.',
        translationKey(
          'Description.EmptyDataCaptureRequests',
          TranslationNamespace.AnalyticsObservability,
        ),
      )}
      illustration='notifications'>
      <DataCaptureCreateLink universeId={universeId} />
    </EmptyState>
  );
};

export default DataCaptureRequestsTab;
