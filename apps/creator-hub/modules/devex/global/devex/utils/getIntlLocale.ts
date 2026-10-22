import { Locale } from '@rbx/intl';

/**
 * The user's locale in a form `Intl` accepts, for formatting numbers such as Robux amounts.
 */
export function getIntlLocale(locale: Locale | null): string | undefined {
  // `zh-CJV` is not a valid BCP 47 tag, so `Intl` throws a RangeError for it.
  if (locale === Locale.SimplifiedChineseJV) {
    return Locale.SimplifiedChinese;
  }
  return locale ?? undefined;
}
