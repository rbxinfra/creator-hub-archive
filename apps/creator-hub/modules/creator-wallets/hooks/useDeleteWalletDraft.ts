import { useDeleteOnboardingDraft } from './useCreatorWalletsApi';
import { useResetWalletStatusAnnouncements } from './useWalletStatusAnnouncement';

/** Deletes the onboarding draft; a discarded application may show its status screens again. */
export const useDeleteWalletDraft = () => {
  const resetAnnouncements = useResetWalletStatusAnnouncements();
  return useDeleteOnboardingDraft({ onSuccess: resetAnnouncements });
};
