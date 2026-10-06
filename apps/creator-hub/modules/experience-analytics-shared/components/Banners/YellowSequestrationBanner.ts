import { ExperienceSafetyStatus } from '../../enums/ExperienceSafetyStatus';
import useGetExperienceSafetyStatus from '../../hooks/useGetExperienceSafetyStatus';

export const useIsYellowSequestrationBannerOn = () => {
  const safetyStatus = useGetExperienceSafetyStatus();
  return safetyStatus === ExperienceSafetyStatus.Yellow;
};
