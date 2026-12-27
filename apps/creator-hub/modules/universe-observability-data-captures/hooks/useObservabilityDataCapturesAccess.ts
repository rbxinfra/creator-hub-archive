import { useFlag } from '@rbx/flags';
import { isObservabilityDataCapturesEnabled as isObservabilityDataCapturesEnabledFlag } from '@generated/flags/creatorAnalytics';
import { uninitializedUniverseId } from '@modules/miscellaneous/common';
import { useCurrentGame } from '@modules/providers/game/GameProvider';

const useObservabilityDataCapturesAccess = () => {
  const { canConfigure, gameDetails, isErrorLoadingGame, isLoadingGame } = useCurrentGame();
  const universeId = gameDetails?.id ?? uninitializedUniverseId;
  const { ready, value: isObservabilityDataCapturesEnabled } = useFlag(
    isObservabilityDataCapturesEnabledFlag,
    { universeId },
  );

  const isLoading = isLoadingGame || !ready;
  const isFlagEnabled = isObservabilityDataCapturesEnabled && universeId > 0;
  const canConfigureExperience = canConfigure === true;
  const hasGameError = isErrorLoadingGame === true;

  return {
    universeId,
    isLoading,
    isUnavailable: !isLoading && (hasGameError || !isFlagEnabled),
    isPermissionDenied: !isLoading && isFlagEnabled && !hasGameError && !canConfigureExperience,
    canShow: !isLoading && !hasGameError && isFlagEnabled && canConfigureExperience,
  };
};

export default useObservabilityDataCapturesAccess;
