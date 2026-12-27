import type { TTailwindIconClass } from '@rbx/foundation-tailwind/classes';
import { Asset } from '@modules/miscellaneous/common';
import Look from '@modules/miscellaneous/common/enums/Look';
import { BundleType } from '../../avatarItem/constants/avatarItemConstants';

const ASSET_TYPE_ICONS: Partial<Record<Asset, TTailwindIconClass>> = {
  [Asset.Hat]: 'icon-filled-hat-fedora',
  [Asset.HairAccessory]: 'icon-filled-head-female',
  [Asset.FaceAccessory]: 'icon-filled-glasses',
  [Asset.NeckAccessory]: 'icon-filled-necklace',
  [Asset.ShoulderAccessory]: 'icon-filled-parrot',
  [Asset.FrontAccessory]: 'icon-filled-purse',
  [Asset.BackAccessory]: 'icon-filled-butterfly-wings',
  [Asset.WaistAccessory]: 'icon-filled-belt',
  [Asset.TShirt]: 'icon-filled-tshirt',
  [Asset.TShirtAccessory]: 'icon-filled-tshirt',
  [Asset.Shirt]: 'icon-filled-shirt',
  [Asset.ShirtAccessory]: 'icon-filled-shirt',
  [Asset.Pants]: 'icon-filled-pants',
  [Asset.PantsAccessory]: 'icon-filled-pants',
  [Asset.JacketAccessory]: 'icon-filled-jacket',
  [Asset.SweaterAccessory]: 'icon-filled-sweater',
  [Asset.ShortsAccessory]: 'icon-filled-shorts',
  [Asset.DressSkirtAccessory]: 'icon-filled-dress',
  [Asset.EyebrowAccessory]: 'icon-filled-eyebrows',
  [Asset.EyelashAccessory]: 'icon-filled-eyelashes',
  [Asset.EyeMakeup]: 'icon-filled-eye-with-eyeliner',
  [Asset.LipMakeup]: 'icon-filled-lips',
  [Asset.FaceMakeup]: 'icon-filled-head-blush',
  [Asset.EmoteAnimation]: 'icon-filled-square-face-waving-hand',
  [Asset.AvatarBackground]: 'icon-filled-image',
};

const BUNDLE_TYPE_ICONS: Partial<Record<BundleType, TTailwindIconClass>> = {
  [BundleType.Body]: 'icon-filled-person-standing',
  [BundleType.DynamicHead]: 'icon-filled-square-face-emoji',
  [BundleType.Shoes]: 'icon-filled-shoe',
  [BundleType.AvatarAnimations]: 'icon-filled-square-face-waving-hand',
};

const LOOK_TYPE_ICONS: Record<Look, TTailwindIconClass> = {
  [Look.Makeup]: 'icon-filled-compact-makeup-brush',
  [Look.Avatar]: 'icon-filled-person',
};

/** Shown when an avatar item type has no dedicated icon. */
export const GENERIC_AVATAR_ITEM_ICON: TTailwindIconClass = 'icon-filled-person-standing';

/** Foundation icon for an avatar asset or bundle type, or undefined if it has none. */
export function getItemTypeIcon(itemType: Asset | BundleType): TTailwindIconClass | undefined {
  return typeof itemType === 'number' ? BUNDLE_TYPE_ICONS[itemType] : ASSET_TYPE_ICONS[itemType];
}

/** Foundation icon for a look type; untyped looks use the makeup look icon. */
export function getLookTypeIcon(lookType: Look | undefined): TTailwindIconClass {
  return LOOK_TYPE_ICONS[lookType ?? Look.Makeup];
}
