import { useFlag } from '@rbx/flags';
import { isVoiceAssetEnabled } from '@generated/flags/creatorCreations';

const useVoiceAssetGate = (): boolean | undefined => {
  const { ready, value } = useFlag(isVoiceAssetEnabled);

  if (!ready) {
    return undefined;
  }

  return value;
};

export default useVoiceAssetGate;
