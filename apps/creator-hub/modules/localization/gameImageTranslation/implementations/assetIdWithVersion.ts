import type { AssetEntry } from '@modules/clients/localizationTables';

export interface AssetIdWithVersion {
  assetId: number;
  version: string;
}

/** Formats an asset as "{assetId}#{version}" ("" = bare). */
export const formatAssetIdWithVersion = (assetId: number, version: string): string =>
  `${assetId}#${version}`;

/** Parses "{assetId}#{version}"; returns null for any other format. */
export const parseAssetIdWithVersion = (
  value: string | null | undefined,
): AssetIdWithVersion | null => {
  const parts = value?.split('#');
  if (parts?.length !== 2 || !/^\d+$/.test(parts[0])) {
    return null;
  }
  return { assetId: Number(parts[0]), version: parts[1] };
};

/** Translated asset id from a "{id}#{version}" translation value (any version is viewed as bare), or null. */
export const getTranslatedAssetId = (translationText: string | null | undefined): number | null =>
  parseAssetIdWithVersion(translationText)?.assetId ?? null;

/** One entry per source asset (first occurrence); every version is viewed as bare. */
export const uniqueBySourceAssetId = (entries: AssetEntry[]): AssetEntry[] => {
  const seen = new Set<number>();
  return entries.filter((entry) => {
    if (entry.sourceAssetId == null || seen.has(entry.sourceAssetId)) {
      return false;
    }
    seen.add(entry.sourceAssetId);
    return true;
  });
};
