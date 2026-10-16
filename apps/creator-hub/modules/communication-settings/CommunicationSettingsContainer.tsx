import type { FunctionComponent } from 'react';
import { useCallback } from 'react';
import { useRouter } from 'next/router';
import { useQueryClient } from '@tanstack/react-query';
import { useTranslation, withTranslation } from '@rbx/intl';
import { CircularProgress, useSnackbar } from '@rbx/ui';
import atfsApiClient from '@modules/clients/assetTextFilterSettings';
import { updateUniverseChatUniverseSettings } from '@modules/clients/universeChatApi';
import { getResponseFromError } from '@modules/clients/utils';
import { toastDurationTime } from '@modules/miscellaneous/common';
import { EmptyGrid } from '@modules/miscellaneous/components/EmptyGrid';
import FailureView from '@modules/miscellaneous/components/FailureView/FailureView';
import { TranslationNamespace } from '@modules/miscellaneous/localization';
import type AtfsCommunicationSetting from './AtfsCommunicationSetting';
import CommunicationSettingsForm from './CommunicationSettingsForm';
import type { CommunicationSettingsData } from './hooks/useCommunicationSettingsQuery';
import useCommunicationSettingsQuery, {
  getCommunicationSettingsQueryKey,
} from './hooks/useCommunicationSettingsQuery';

type CommunicationSettingsContainerProps = {
  isEmbedded?: boolean;
};

const CommunicationSettingsContainer: FunctionComponent<CommunicationSettingsContainerProps> = ({
  isEmbedded = false,
}) => {
  const router = useRouter();
  const universeId = typeof router.query.id === 'string' ? router.query.id : '';
  const universeIdNumber = parseInt(universeId, 10);
  const { translate } = useTranslation();
  const queryClient = useQueryClient();
  const {
    data,
    isError,
    refetch: refetchCommunicationSettings,
  } = useCommunicationSettingsQuery(universeId);
  const { enqueue, close } = useSnackbar();

  const showBottomToast = useCallback(
    (msg: string) => {
      enqueue({
        message: msg,
        anchorOrigin: { vertical: 'bottom', horizontal: 'center' },
        autoHideDuration: toastDurationTime,
        autoHide: true,
        onClose: close,
      });
    },
    [enqueue, close],
  );

  const putCommunicationSettings = useCallback(
    async (desiredCommunicationSetting: AtfsCommunicationSetting) => {
      try {
        const result = await atfsApiClient.putUniverseSettings(
          universeId,
          'Profanity',
          desiredCommunicationSetting.optedOut,
        );
        if (result) {
          queryClient.setQueryData<CommunicationSettingsData>(
            getCommunicationSettingsQueryKey(universeId),
            (prev) =>
              prev
                ? {
                    ...prev,
                    communicationSetting: {
                      category: result.category ?? '',
                      optedOut: result.optedOut ?? false,
                    },
                  }
                : prev,
          );
          showBottomToast(translate('Message.ConfigureExperienceSuccess'));
        }
      } catch (e) {
        const erroredResponse = getResponseFromError(e);
        const message: unknown = await erroredResponse?.json();

        if (
          typeof message === 'object' &&
          message !== null &&
          'error' in message &&
          message.error === 'Error universe age recommendation is not 17+.'
        ) {
          showBottomToast(translate('Message.ConfigureExperienceFailAgeGuidelinesNotMet'));
        } else {
          showBottomToast(translate('Error.Unknown'));
        }
      }
    },
    [queryClient, showBottomToast, translate, universeId],
  );

  const saveCrossServerChat = useCallback(
    async (enabled: boolean) => {
      try {
        await updateUniverseChatUniverseSettings(universeId, {
          globalChatStatus: enabled ? 'Enabled' : 'Disabled',
        });
        queryClient.setQueryData<CommunicationSettingsData>(
          getCommunicationSettingsQueryKey(universeId),
          (prev) => (prev ? { ...prev, crossServerChatEnabled: enabled } : prev),
        );
        showBottomToast(translate('Message.ConfigureExperienceSuccess'));
      } catch {
        showBottomToast(translate('Error.Unknown'));
      }
    },
    [queryClient, showBottomToast, translate, universeId],
  );

  const handleTryAgain = () => {
    void refetchCommunicationSettings();
  };

  // Only show the failure view when there's no cached data to fall back on; a failed
  // background refetch keeps showing the previously loaded settings.
  if (isError && !data) {
    return (
      <FailureView
        title={translate('Heading.FailedToLoadPage')}
        message={translate('Message.FailedToLoadPage')}
        buttonText={translate('Action.FailedToLoadPage')}
        onReload={handleTryAgain}
      />
    );
  }

  if (!data) {
    return (
      <EmptyGrid>
        <CircularProgress data-testid='communication-settings-container-loading' />
      </EmptyGrid>
    );
  }

  return (
    <div>
      <CommunicationSettingsForm
        universeId={universeIdNumber}
        isEmbedded={isEmbedded}
        communicationSetting={data.communicationSetting}
        updateCommunicationSetting={putCommunicationSettings}
        showCrossServerChatSetting={data.showCrossServerChatSetting}
        crossServerChatEnabled={data.crossServerChatEnabled}
        updateCrossServerChat={data.showCrossServerChatSetting ? saveCrossServerChat : undefined}
      />
    </div>
  );
};

export default withTranslation(CommunicationSettingsContainer, [
  TranslationNamespace.CommunicationSettings,
  TranslationNamespace.Error,
]);
