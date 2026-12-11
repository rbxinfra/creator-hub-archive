import { ClaimContentContentTypeEnum } from '@rbx/client-rights/v1';

const contentIdRegex = /\d+/;
const assetVersionRegex = /^\d+$/;
// Asset page routes followed by the asset ID: the catalog, the legacy library, and the Creator Store under its
// current and old (Creator Marketplace) paths. Each can start with a locale, such as /es/, /pt-br/, /zh-hant/ or
// /es-419/.
// The capture group is the asset ID.
const assetRouteRegex =
  /^\/(?:[a-z]{2}(?:-(?:[a-z]{2,4}|\d{3}))?\/)?(?:catalog|library|store\/asset|marketplace\/asset)\/(\d+)(?:\/|$)/i;
// The legacy asset page, which names the asset in its id param: /asset/?id=123.
const legacyAssetPathRegex = /^\/asset\/?$/i;
// A bundle page. The capture group is the bundle ID.
const bundleRouteRegex = /^\/bundles\/(\d+)(?:\/|$)/i;
// An asset URI, as the Creator Store's "Copy Asset URI" copies it: rbxassetid://123&version=4. The capture groups are
// the asset ID and the params after it, which can also start with ?.
const assetUriSchemeRegex = /^rbxassetid:\/\//i;
const assetUriRegex = /^rbxassetid:\/\/(\d+)(?:[&?](.*))?$/i;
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

// Reads the asset ID from a legacy /asset/?id= page on Roblox. Returns undefined for other links.
const getLegacyAssetId = (url: URL): string | undefined => {
  const id = url.searchParams.get('id');
  return isRobloxHost(url.hostname) &&
    legacyAssetPathRegex.test(url.pathname) &&
    id &&
    assetVersionRegex.test(id)
    ? id
    : undefined;
};

// Parses an rbxassetid:// asset URI. Returns undefined when the link doesn't use that scheme.
const parseAssetUri = (contentUrl: string): ParsedContentUrl | undefined => {
  const assetUri = contentUrl.trim();
  if (!assetUriSchemeRegex.test(assetUri)) {
    return undefined;
  }
  const match = assetUri.match(assetUriRegex);
  if (!match) {
    return {
      contentId: -1,
      contentType: ClaimContentContentTypeEnum.Asset,
      originalLink: contentUrl,
      error: ContentUrlParseError,
    };
  }
  return {
    contentId: parseInt(match[1], 10),
    contentType: ClaimContentContentTypeEnum.Asset,
    originalLink: contentUrl,
    assetVersion: parseAssetVersion(new URLSearchParams(match[2] ?? '')),
    error: '',
  };
};

// Reads the asset a link names as an asset ID and version, for an rbxassetid:// asset URI, or for the legacy
// /asset/?id= page or an asset page route on Roblox. With storeLinksOnly, only the asset URI and the legacy page count,
// because they aren't pages a browser can show. Returns undefined for other links.
const readAssetLink = (
  link: string,
  { storeLinksOnly }: { storeLinksOnly: boolean },
): { assetId: number; assetVersion?: number } | undefined => {
  const assetUri = parseAssetUri(link);
  if (assetUri) {
    return assetUri.error
      ? undefined
      : { assetId: assetUri.contentId, assetVersion: assetUri.assetVersion };
  }
  let url: URL;
  try {
    url = new URL(link);
  } catch {
    return undefined;
  }
  const legacyAssetId = getLegacyAssetId(url);
  const assetId =
    legacyAssetId ??
    (!storeLinksOnly && isRobloxHost(url.hostname)
      ? url.pathname.match(assetRouteRegex)?.[1]
      : undefined);
  return assetId === undefined
    ? undefined
    : { assetId: parseInt(assetId, 10), assetVersion: parseAssetVersion(url.searchParams) };
};

// Turns an rbxassetid:// asset URI or a legacy /asset/?id= link into the Creator Store page for the same asset and
// version. A browser can't open the asset URI and the legacy link isn't a page, but the claim's url is shown as a
// link. Returns undefined for other links, including an asset URI without a numeric ID.
export const getCreatorStoreUrl = (link: string): string | undefined => {
  const asset = readAssetLink(link, { storeLinksOnly: true });
  if (!asset) {
    return undefined;
  }
  const version = asset.assetVersion === undefined ? '' : `?version=${asset.assetVersion}`;
  return `https://create.${process.env.robloxSiteDomain}/store/asset/${asset.assetId}${version}`;
};

// Returns the key two links must share to be duplicates. Links to a Roblox asset in any form (an asset page, the
// legacy asset page, or an asset URI) share a key when they name the same asset and the same version, and a link with
// no version only matches other links with no version. Bundle pages share a key by bundle ID. Any other link is keyed
// by its exact text.
export const getContentLinkKey = (link: string): string => {
  const asset = readAssetLink(link, { storeLinksOnly: false });
  if (asset) {
    return `${ClaimContentContentTypeEnum.Asset}:${asset.assetId}:${asset.assetVersion ?? 'none'}`;
  }
  try {
    const url = new URL(link);
    const bundleId = isRobloxHost(url.hostname)
      ? url.pathname.match(bundleRouteRegex)?.[1]
      : undefined;
    if (bundleId) {
      return `${ClaimContentContentTypeEnum.Bundle}:${parseInt(bundleId, 10)}`;
    }
  } catch {
    // Not a URL, so it is keyed by its text below.
  }
  return `text:${link}`;
};

// Extracts the content id and content type from a Roblox URL or an rbxassetid:// asset URI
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

  const parsedAssetUri = parseAssetUri(contentUrl);
  if (parsedAssetUri) {
    return parsedAssetUri;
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

    // An asset route names the asset ID, which can come after other digits such as a locale region, and the legacy
    // asset page names it in its id param. Other links fall back to the first number in the path.
    const assetRouteMatch = path.match(assetRouteRegex);
    const legacyAssetId = getLegacyAssetId(parsedUrl);
    const contentIdMatch = legacyAssetId ?? assetRouteMatch?.[1] ?? path.match(contentIdRegex)?.[0];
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
        legacyAssetId || (assetRouteMatch && isRobloxHost(parsedUrl.hostname))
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
