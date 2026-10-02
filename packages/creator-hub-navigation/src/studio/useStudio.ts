import { useRobloxAuthentication } from '@rbx/auth';
import { Locale, useLocalization, useTranslation } from '@rbx/intl';
import { useStudio as useRbxStudio } from '@rbx/studio';
import {
  downloadStudioOpenOrDownloadEventModel,
  studioStartAttemptEventModel,
  studioStartSuccessEventModel,
} from '../event/eventConstants';
import useNavigationConfigs from '../hooks/useNavigationConfigs';
import { getStudioDistributorType, getStudioProtocolScheme } from './studioHelpers';

type TUseRbxStudioParameters = Parameters<typeof useRbxStudio>;

/**
 * Package-local Studio launcher. Wraps `@rbx/studio`'s `useStudio`, sourcing the launch context
 * (user, locale, protocol scheme) from the navigation package's own providers so the notification
 * tray can open Studio without the host app injecting a launcher. Relies on the host's ambient
 * `@rbx/studio` `StudioResourcesProvider` for the Studio resources context (every consuming app
 * already renders one for its own `useStudio`).
 */
const useStudio = () => {
  const { user } = useRobloxAuthentication();
  const { locale } = useLocalization();
  const { translate } = useTranslation();
  const { target, robloxEnvironment, sendEvent } = useNavigationConfigs();

  const dialogEventHandlers: TUseRbxStudioParameters[1] = {
    startAttempt: (params) => sendEvent(studioStartAttemptEventModel(params.task)),
    startSuccess: (params, helpers) =>
      sendEvent(
        studioStartSuccessEventModel(params.task, helpers?.hasAuthCode, helpers?.authCodeHash),
      ),
    download: (_params, helpers) => {
      if (helpers?.getDownloadCode) {
        helpers
          .getDownloadCode()
          .then((downloadCode) => sendEvent(downloadStudioOpenOrDownloadEventModel(downloadCode)))
          .catch(() => sendEvent(downloadStudioOpenOrDownloadEventModel()));
      } else {
        sendEvent(downloadStudioOpenOrDownloadEventModel());
      }
    },
  };

  // First try the primary key (used by most sites)
  //  and then the secondary key (use by creator-marketplace-web).
  const translations: TUseRbxStudioParameters[0] = {
    'Action.DownloadStudio': translate('Action.DownloadStudio'),
    'Message.CheckingStudio':
      translate('Message.CheckingStudio') || translate('Label.CheckingForStudio'),
    'Message.OpenStudioError':
      translate('Message.OpenStudioError') || translate('Error.UnexpectedError'),
    'Message.StartYourCreation':
      translate('Message.StartYourCreation') || translate('Label.GetStartedWithStudio'),
  };

  const { isCompatible, open, dialog } = useRbxStudio(translations, dialogEventHandlers);

  type TOpenParameters = Parameters<typeof open>;

  return {
    isCompatible,
    dialog,
    open: (params: TOpenParameters[0]) =>
      open(params, {
        userId: user?.id,
        locale: locale ?? Locale.English,
        protocolScheme: getStudioProtocolScheme(target, robloxEnvironment),
        distributorType: getStudioDistributorType(),
      }),
  };
};

export default useStudio;
