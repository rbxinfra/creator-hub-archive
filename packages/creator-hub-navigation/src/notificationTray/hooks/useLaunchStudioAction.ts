import type { ReactElement } from 'react';
import { useCallback } from 'react';
import type { NotificationButtonAction } from '@rbx/client-creator-notification-streams-api/v1';
import { EStudioTaskType } from '@rbx/studio';
import useStudio from '../../studio/useStudio';

// Backend action types that map onto Studio launch tasks.
const StudioActionType = {
  OpenStudioDefault: 'OpenStudioDefault',
  OpenStudioReturnFromLogin: 'OpenStudioReturnFromLogin',
  OpenStudioViewAsset: 'OpenStudioViewAsset',
  OpenStudioEditPlace: 'OpenStudioEditPlace',
} as const;

type TUseLaunchStudioAction = {
  // Maps a notification action to a Studio launch.
  launchStudioAction: (action: NotificationButtonAction) => void;
  // The Studio launch dialog (loading/download/error). The caller must render it.
  dialog: ReactElement;
};

// Returns a callback that maps a notification action to a Studio launch, plus the Studio dialog the
// caller must render. Relies on the host's ambient `@rbx/studio` `StudioResourcesProvider`.
const useLaunchStudioAction = (): TUseLaunchStudioAction => {
  const { open: openStudio, dialog } = useStudio();

  const launchStudioAction = useCallback(
    (action: NotificationButtonAction) => {
      const { actionType, parameters } = action;
      switch (actionType) {
        case StudioActionType.OpenStudioDefault:
          void openStudio({ task: EStudioTaskType.Default });
          return;
        case StudioActionType.OpenStudioReturnFromLogin:
          void openStudio({ task: EStudioTaskType.ReturnFromLogin });
          return;
        case StudioActionType.OpenStudioViewAsset: {
          const assetId = parameters?.assetId;
          if (!assetId) {
            console.error('OpenStudioViewAsset notification action missing assetId', action);
            return;
          }
          void openStudio({ task: EStudioTaskType.ViewAsset, assetId });
          return;
        }
        case StudioActionType.OpenStudioEditPlace: {
          const placeId = parameters?.placeId;
          const universeId = parameters?.universeId;
          if (!placeId || !universeId) {
            console.error(
              'OpenStudioEditPlace notification action missing placeId/universeId',
              action,
            );
            return;
          }
          void openStudio({ task: EStudioTaskType.EditPlace, placeId, universeId });
          return;
        }
        default:
          console.error('Unsupported notification action type', actionType);
      }
    },
    [openStudio],
  );

  return { launchStudioAction, dialog };
};

export default useLaunchStudioAction;
