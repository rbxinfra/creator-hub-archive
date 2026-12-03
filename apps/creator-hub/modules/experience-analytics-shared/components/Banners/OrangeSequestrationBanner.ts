import { ExperienceSafetyStatus } from '../../enums/ExperienceSafetyStatus';
import useGetExperienceSafetyStatus from '../../hooks/useGetExperienceSafetyStatus';

export const useIsOrangeSequestrationBannerOn = () => {
  const safetyStatus = useGetExperienceSafetyStatus();
  return safetyStatus === ExperienceSafetyStatus.Orange;
};
