/** Keep the host's translation locale; only map Roblox's JV alias at Intl formatting boundaries. */
export const normalizeIntlLocale = (locale: string): string =>
  locale.toLowerCase() === 'zh-cjv' ? 'zh-CN' : locale;
