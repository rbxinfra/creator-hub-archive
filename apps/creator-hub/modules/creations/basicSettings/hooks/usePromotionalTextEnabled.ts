import { useFlag } from '@rbx/flags';
import { isPromotionalTextEnabled } from '@generated/flags/contentPublishing';

/**
 * Whether to show the Promotional Text field. Requires both the client flag and a
 * `promotionalText` key on the Develop API universe configuration. The API omits the key when
 * the backend flag is off; an empty string means the backend is on and no text is stored yet.
 */
const usePromotionalTextEnabled = (promotionalText?: string): boolean => {
  const { ready, value } = useFlag(isPromotionalTextEnabled);

  return ready && (value ?? false) && promotionalText !== undefined;
};

export default usePromotionalTextEnabled;
