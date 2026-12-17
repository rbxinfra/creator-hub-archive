import { Asset } from '@modules/miscellaneous/common';

export const PrivateAssetTypes = new Set<Asset>([
  Asset.Animation,
  Asset.Audio,
  Asset.Video,
  Asset.Model,
  Asset.Mesh,
  Asset.MeshPart,
  Asset.Image,
  Asset.Decal,
]);

const PrivateAssetTypesWithVoice = new Set<Asset>([...PrivateAssetTypes, Asset.Voice]);

/** The asset types an experience can be granted Use on. Voice is behind `isVoiceAssetEnabled`. */
export const getPrivateAssetTypes = (
  isVoiceAssetEnabled: boolean | undefined,
): ReadonlySet<Asset> =>
  isVoiceAssetEnabled === true ? PrivateAssetTypesWithVoice : PrivateAssetTypes;

export type TAssetDetails = {
  assetId: number;
  name: string;
  assetType: Asset | null;
  creatorName: string;
  alreadyAdded?: boolean;
};
