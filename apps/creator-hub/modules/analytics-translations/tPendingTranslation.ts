import formatEnglishWithArgs from './formatEnglishWithArgs';
import { decorateEnglishForEnv, getPendingTranslationEnv } from './pendingTranslationEnv';
import type { TPendingTranslationHelperFunction } from './types';

/**
 * Generates a helper function used until translation strings are registered.
 * Returns an English fallback (with `{argName}` interpolation) in development environments.
 * Sitetest prefers a loaded translation and uses a marked fallback only when the key is missing;
 * production delegates directly to `translate` by default. Callers can explicitly opt in
 * to an English fallback for missing production translations while a key is being published.
 *
 * Signature: tPendingTranslation(english, description, translationKey, args?, options?)
 */
const tPendingTranslation: TPendingTranslationHelperFunction = ({ ready, translate }) => {
  return (english, _description, translationKey, args, options) => {
    const env = getPendingTranslationEnv();
    if (!env.isAllowed) {
      const translated = translate(translationKey, args);
      return (
        translated ||
        (options?.fallbackToEnglishWhenMissing ? formatEnglishWithArgs(english, args) : translated)
      );
    }

    if (env.preferLoadedTranslations && ready) {
      const translated = translate(translationKey, args);
      if (translated.length > 0) {
        return translated;
      }
    }

    const decorated =
      env.preferLoadedTranslations && !ready ? english : decorateEnglishForEnv(english, env);
    return formatEnglishWithArgs(decorated, args);
  };
};
export default tPendingTranslation;
