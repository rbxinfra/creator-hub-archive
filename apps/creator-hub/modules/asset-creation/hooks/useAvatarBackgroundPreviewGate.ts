import { useFlag } from '@rbx/flags';
import { isAvatarBackgroundPreviewEnabled } from '@generated/flags/avatarMarketplace';

export type AvatarBackgroundPreviewGate = {
  /** False until the flag is evaluated. */
  ready: boolean;
  isEnabled: boolean;
};

const useAvatarBackgroundPreviewGate = (): AvatarBackgroundPreviewGate => {
  const { ready, value } = useFlag(isAvatarBackgroundPreviewEnabled);

  return { ready, isEnabled: ready && value };
};

export default useAvatarBackgroundPreviewGate;
