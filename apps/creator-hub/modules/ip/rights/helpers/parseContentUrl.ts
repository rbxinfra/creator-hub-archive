import { ClaimContentContentTypeEnum } from '@rbx/client-rights/v1';

const contentIdRegex = /\d+/;
const assetVersionRegex = /^\d+$/;
// Asset page routes followed by the asset ID: the catalog, the legacy library, and the Creator Store under its
// current and old (Creator Marketplace) paths. Each can start with a locale, such as /es/, /pt-br/, /zh-hant/ or
// /es-419/.
// The capture group is the asset ID.
const assetRouteRegex =
  /^\/(?:[a-z]{2}(?:-(?:[a-z]{2,4}|\d{3}))?\/)?(?:catalog|library|store\/asset|marketplace\/asset)\/(\d+)(?:\/|$)/i;
const maxAssetVersion = 2 ** 31 - 1;
export const ContentUrlParseError = 'Link must be a valid Roblox creation URL';
export const ContentUrlDuplicateError = 'Link has already been added';

export enum ContentURLType {
  Infringing,
  Original,
}

export interface ParsedContentUrl {
  contentId: number;
  contentType: ClaimContentContentTypeEnum;
  originalLink?: string;
  assetVersion?: number;
  error: string;
}

// Reads the reported asset version from the `version` query param. Returns undefined when absent or
// not a positive int32, so the claim falls back to the latest version.
const parseAssetVersion = (searchParams: URLSearchParams): number | undefined => {
  const version = searchParams.get('version');
  if (!version || !assetVersionRegex.test(version)) {
    return undefined;
  }
  const assetVersion = parseInt(version, 10);
  if (assetVersion < 1 || assetVersion > maxAssetVersion) {
    return undefined;
  }
  return assetVersion;
};

// Reports whether a link is on Roblox: roblox.com or this environment's site domain, or a subdomain of either.
const isRobloxHost = (hostname: string): boolean =>
  ['roblox.com', process.env.robloxSiteDomain].some(
    (domain) => !!domain && (hostname === domain || hostname.endsWith(`.${domain}`)),
  );

// Extracts the content id and content type from a Roblox URL
const parseContentUrl = (contentUrl: string, type: ContentURLType): ParsedContentUrl => {
  const typeStr = type === ContentURLType.Infringing ? 'infringing' : 'original';
  if (!contentUrl || contentUrl.length === 0) {
    return {
      contentId: -1,
      contentType: ClaimContentContentTypeEnum.Asset,
      originalLink: contentUrl,
      error: `Please provide a link to the ${typeStr} creation`,
    };
  }

  try {
    const parsedUrl = new URL(contentUrl);
    const path = parsedUrl.pathname;
    if (path.includes('http://') || path.includes('https://')) {
      return {
        contentId: -1,
        contentType: ClaimContentContentTypeEnum.Asset,
        originalLink: contentUrl,
        error: ContentUrlParseError,
      };
    }
    if (
      path.startsWith('/game-pass/') ||
      path.startsWith('/badges/') ||
      path.startsWith('/groups/') ||
      path.startsWith('/communities/')
    ) {
      return {
        contentId: -1,
        contentType: ClaimContentContentTypeEnum.Asset,
        originalLink: contentUrl,
        error: ContentUrlParseError,
      };
    }

    // An asset route names the asset ID, which can come after other digits such as a locale region. Other links
    // fall back to the first number in the path.
    const assetRouteMatch = path.match(assetRouteRegex);
    const contentIdMatch = assetRouteMatch?.[1] ?? path.match(contentIdRegex)?.[0];
    if (!contentIdMatch) {
      throw new Error('Could not find content id');
    }
    const contentId = parseInt(contentIdMatch, 10);

    if (path.startsWith('/bundles/')) {
      return {
        contentId,
        contentType: ClaimContentContentTypeEnum.Bundle,
        originalLink: contentUrl,
        error: '',
      };
    }
    return {
      contentId,
      contentType: ClaimContentContentTypeEnum.Asset,
      originalLink: contentUrl,
      // Only a Roblox asset page's version param is an asset version. Other links can have digits in the path that
      // aren't an asset ID, such as a profile's user ID or another site's path, and a version param that means
      // something else.
      assetVersion:
        assetRouteMatch && isRobloxHost(parsedUrl.hostname)
          ? parseAssetVersion(parsedUrl.searchParams)
          : undefined,
      error: '',
    };
  } catch {
    return {
      contentId: -1,
      contentType: ClaimContentContentTypeEnum.Asset,
      originalLink: contentUrl,
      error: ContentUrlParseError,
    };
  }
};

export default parseContentUrl;
