export const DocsSitePathPrefix = '/docs';

// TODO (@ahua, CRK-3699): enforce that path has a leading slash by default;
// eventually fix trailing slash handling (dedupe pages with trailing slash and without)
export type LeadingSlashPath = `/${string}`;
type LeadingSlashPathWithTrailingSlash = `/${string}/`;
export type LeadingSlashPathWithoutTrailingSlash = Exclude<
  `/${string}`,
  LeadingSlashPathWithTrailingSlash
>;
const isLeadingSlashPath = (str: string): str is LeadingSlashPath => str.startsWith('/');

const delimiter = '/';

const LOCALE_SLUG_REGEXP = new RegExp('^[a-z]{2}-[a-z]{2}$');

export function isLocalePathSlug(path: string) {
  return LOCALE_SLUG_REGEXP.test(path);
}

export function isAbsolutePath(path: string) {
  return path.startsWith('//') || /https?:\/\//.test(path) || path.includes('roblox://');
}

// TODO (@ahua, CRK-3699): replace in the future with a more robust solution
export function removeTrailingSlash(path: string) {
  // for single char '/' we dont remove;
  if (path.endsWith(delimiter) && path.length > 1) {
    return path.slice(0, path.length - 1);
  }
  return path;
}

export function addLeadingSlash(path: string): LeadingSlashPath {
  if (isLeadingSlashPath(path)) {
    return path;
  }
  return `${delimiter}${path}`;
}
