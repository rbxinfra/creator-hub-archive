import { useFlag } from '@rbx/flags';
import { StatusBadge } from '@rbx/foundation-ui';
import { useTranslation } from '@rbx/intl';
import { isClientSessionsEnabled as isClientSessionsEnabledFlag } from '@generated/flags/creatorAnalytics';
import useTranslationWrapper from '@modules/analytics-translations/useTranslationWrapper';
import withNamespaceSwitchedTranslation from '@modules/analytics-translations/withNamespaceSwitchedTranslation';
import { translationKey } from '@modules/analytics-translations/wrapperFunctions';
import { uninitializedUniverseId } from '@modules/miscellaneous/common';
import { TranslationNamespace } from '@modules/miscellaneous/localization';
import useServerJobDetails from '../hooks/useServerJobDetails';
import useUniverseRelatedServerJob from '../hooks/useUniverseRelatedServerJob';

const ServerSessionPageTitle = () => {
  const { isErrorLoadingUniverse, isLoadingUniverse, jobId, universeId } =
    useUniverseRelatedServerJob();
  const { ready, value: isClientSessionsEnabled } = useFlag(isClientSessionsEnabledFlag, {
    universeId,
  });
  const { translate } = useTranslationWrapper(useTranslation());
  const {
    data: server,
    isError: isServerError,
    isPending: isServerPending,
  } = useServerJobDetails({ universeId, jobId });

  if (
    isLoadingUniverse ||
    isErrorLoadingUniverse ||
    !ready ||
    !isClientSessionsEnabled ||
    universeId === uninitializedUniverseId
  ) {
    return null;
  }

  const title = jobId
    ? translate(
        translationKey('ServerDetailsPage.Label.JobId', TranslationNamespace.ServerManagement),
        { jobId },
      )
    : translate(translationKey('Heading.ServerDetails', TranslationNamespace.ServerManagement));

  const status =
    !isServerPending && !isServerError && server !== undefined
      ? server.terminationTime === null
        ? {
            label: translate(
              translationKey('ServerStatus.Active', TranslationNamespace.ServerManagement),
            ),
            variant: 'Success' as const,
          }
        : {
            label: translate(
              translationKey('ServerStatus.ShutDown', TranslationNamespace.ServerManagement),
            ),
            variant: 'Standard' as const,
          }
      : undefined;

  return (
    <div className='flex gap-medium justify-between width-full'>
      <div className='flex items-center wrap gap-small'>
        <h1 className='text-heading-large margin-none'>{title}</h1>
        {status != null && (
          <StatusBadge label={status.label} variant={status.variant} size='Small' shape='Box' />
        )}
      </div>
    </div>
  );
};

export default withNamespaceSwitchedTranslation(ServerSessionPageTitle, [
  TranslationNamespace.ServerManagement,
]);
