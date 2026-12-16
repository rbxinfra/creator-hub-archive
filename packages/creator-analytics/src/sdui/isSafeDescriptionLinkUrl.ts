/** Allow HTTP(S) or root-relative paths, but not protocol-relative or backslash URLs. */
export const isSafeDescriptionLinkUrl = (url: string): boolean =>
  /^(?:https?:\/\/|\/(?!\/))/.test(url) && !/[\\\s]/.test(url);
