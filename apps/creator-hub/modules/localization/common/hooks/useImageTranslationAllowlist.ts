import { useFlag } from '@rbx/flags';
import { imageTranslationAllowlist } from '@generated/flags/localization';

export type ImageTranslationAllowlist = {
  // Whether the current user is allowlisted for image translation.
  inAllowlist: boolean;
};

const useImageTranslationAllowlist = (): ImageTranslationAllowlist => {
  const { value } = useFlag(imageTranslationAllowlist);
  return { inAllowlist: value ?? false };
};

export default useImageTranslationAllowlist;
