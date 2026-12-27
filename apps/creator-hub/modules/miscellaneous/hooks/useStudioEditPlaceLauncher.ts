import { useCallback } from 'react';
import gamejoinClient from '@modules/clients/gamejoin';
import useStudio, { EStudioTaskType } from './useStudio';

type StudioEditPlaceLaunchOptions = {
  adPlacementId?: number;
  referrerId?: string;
};

type StudioEditPlaceLauncherOptions = {
  /** Called when the Studio launch dialog closes, either dismissed or after Studio takes focus. */
  onDialogClose?: () => void;
};

type StudioEditPlaceLauncher = {
  launch: (universeId: number, placeId: number, options?: StudioEditPlaceLaunchOptions) => void;
  dialog: React.ReactElement;
  isCompatible: boolean;
};

const useStudioEditPlaceLauncher = (
  launcherOptions?: StudioEditPlaceLauncherOptions,
): StudioEditPlaceLauncher => {
  const { open, dialog, isCompatible } = useStudio(undefined, {
    onDialogClose: launcherOptions?.onDialogClose,
  });

  const launch = useCallback(
    (universeId: number, placeId: number, options?: StudioEditPlaceLaunchOptions) => {
      // Pre-launch the Team Create RCC server so it is ready by the time Studio finishes starting
      gamejoinClient.teamCreatePreemptive(placeId);

      open({
        task: EStudioTaskType.EditPlace,
        universeId: universeId.toString(),
        placeId: placeId.toString(),
        adPlacementId: options?.adPlacementId?.toString(),
        referrerId: options?.referrerId,
      });
    },
    [open],
  );

  return { launch, dialog, isCompatible };
};

export default useStudioEditPlaceLauncher;
