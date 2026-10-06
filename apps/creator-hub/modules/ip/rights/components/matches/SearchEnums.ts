import { brandUntranslatableText } from '@modules/analytics-translations/wrapperFunctions';

export enum SearchType {
  Text = 'text',
  Image = 'image',
}

export enum SearchSource {
  Experience = 'Experience',
  Development = 'Development',
  Avatar = 'Avatar',
}

export enum FilterGroups {
  Experience = 'Experience',
  Development = 'Development',
  Avatar = 'Avatar',
  Clothing = 'Clothing',
  Characters = 'Characters',
  Accessories = 'Accessories',
  BodyParts = 'BodyParts',
  AvatarAnimations = 'AvatarAnimations',
}

export enum FilterCategories {
  avatar_all = 'avatar_all',
  avatar_characters = 'avatar_characters',
  avatar_clothing = 'avatar_clothing',
  avatar_t_shirt_accessories = 'avatar_t_shirt_accessories',
  avatar_shirt_accessories = 'avatar_shirt_accessories',
  avatar_sweater_accessories = 'avatar_sweater_accessories',
  avatar_jacket_accessories = 'avatar_jacket_accessories',
  avatar_pants_accessories = 'avatar_pants_accessories',
  avatar_shorts_accessories = 'avatar_shorts_accessories',
  avatar_dress_skirt_accessories = 'avatar_dress_skirt_accessories',
  avatar_shoes_bundle = 'avatar_shoes_bundle',
  avatar_classic_shirts = 'avatar_classic_shirts',
  avatar_classic_t_shirts = 'avatar_classic_t_shirts',
  avatar_classic_pants = 'avatar_classic_pants',
  avatar_accessories = 'avatar_accessories',
  avatar_head_accessories = 'avatar_head_accessories',
  avatar_face_accessories = 'avatar_face_accessories',
  avatar_neck_accessories = 'avatar_neck_accessories',
  avatar_shoulder_accessories = 'avatar_shoulder_accessories',
  avatar_front_accessories = 'avatar_front_accessories',
  avatar_back_accessories = 'avatar_back_accessories',
  avatar_waist_accessories = 'avatar_waist_accessories',
  avatar_gear = 'avatar_gear',
  avatar_body_parts = 'avatar_body_parts',
  avatar_dynamic_heads = 'avatar_dynamic_heads',
  avatar_hair_accessories = 'avatar_hair_accessories',
  avatar_heads = 'avatar_heads',
  avatar_faces = 'avatar_faces',
  avatar_animations = 'avatar_animations',
  avatar_animation_bundles = 'avatar_animation_bundles',
  avatar_emote_animations = 'avatar_emote_animations',
  creator_all = 'creator_all',
  creator_models = 'creator_models',
  creator_images = 'creator_images',
  creator_meshes = 'creator_meshes',
}

// TODO translate
export const ENUM_GROUPS = [
  {
    groupName: brandUntranslatableText(FilterGroups.Development),
    enumOptions: [
      FilterCategories.creator_models,
      FilterCategories.creator_images,
      FilterCategories.creator_meshes,
    ],
    SearchSources: [SearchSource.Development],
    SearchTypes: [SearchType.Text, SearchType.Image],
  },
  {
    groupName: brandUntranslatableText(FilterGroups.Characters),
    enumOptions: [FilterCategories.avatar_characters],
    SearchSources: [SearchSource.Avatar],
    SearchTypes: [SearchType.Text],
  },
  {
    groupName: brandUntranslatableText(FilterGroups.Clothing),
    enumOptions: [
      FilterCategories.avatar_clothing,
      FilterCategories.avatar_t_shirt_accessories,
      FilterCategories.avatar_sweater_accessories,
      FilterCategories.avatar_jacket_accessories,
      FilterCategories.avatar_pants_accessories,
      FilterCategories.avatar_shorts_accessories,
      FilterCategories.avatar_dress_skirt_accessories,
      FilterCategories.avatar_shoes_bundle,
      FilterCategories.avatar_classic_shirts,
      FilterCategories.avatar_classic_t_shirts,
      FilterCategories.avatar_classic_pants,
    ],
    SearchSources: [SearchSource.Avatar],
    SearchTypes: [SearchType.Text],
  },
  {
    groupName: brandUntranslatableText(FilterGroups.Accessories),
    enumOptions: [
      FilterCategories.avatar_accessories,
      FilterCategories.avatar_head_accessories,
      FilterCategories.avatar_face_accessories,
      FilterCategories.avatar_neck_accessories,
      FilterCategories.avatar_shoulder_accessories,
      FilterCategories.avatar_front_accessories,
      FilterCategories.avatar_back_accessories,
      FilterCategories.avatar_waist_accessories,
      FilterCategories.avatar_gear,
    ],
    SearchSources: [SearchSource.Avatar],
    SearchTypes: [SearchType.Text],
  },
  {
    groupName: brandUntranslatableText(FilterGroups.BodyParts),
    enumOptions: [
      FilterCategories.avatar_body_parts,
      FilterCategories.avatar_dynamic_heads,
      FilterCategories.avatar_hair_accessories,
      FilterCategories.avatar_heads,
      FilterCategories.avatar_faces,
    ],
    SearchSources: [SearchSource.Avatar],
    SearchTypes: [SearchType.Text],
  },
  {
    groupName: brandUntranslatableText(FilterGroups.AvatarAnimations),
    enumOptions: [
      FilterCategories.avatar_animations,
      FilterCategories.avatar_animation_bundles,
      FilterCategories.avatar_emote_animations,
    ],
    SearchSources: [SearchSource.Avatar],
    SearchTypes: [SearchType.Text],
  },
];

const filterGroupTLKeys: Record<FilterGroups, string> = {
  [FilterGroups.Experience]: 'Heading.Experience',
  [FilterGroups.Development]: 'Heading.DevelopmentItems',
  [FilterGroups.Avatar]: 'Heading.AvatarItems',
  [FilterGroups.Clothing]: 'Label.Clothing',
  [FilterGroups.Characters]: 'Label.Characters',
  [FilterGroups.Accessories]: 'Label.Accessories',
  [FilterGroups.BodyParts]: 'Label.BodyParts',
  [FilterGroups.AvatarAnimations]: 'Label.Animations',
};

const filterCategoryTLKeys: Record<FilterCategories, string> = {
  [FilterCategories.avatar_all]: 'Label.AllAvatarItems',
  [FilterCategories.avatar_characters]: 'Label.AllCharacters',
  [FilterCategories.avatar_clothing]: 'Label.AllClothing',
  [FilterCategories.avatar_t_shirt_accessories]: 'Label.TShirts',
  [FilterCategories.avatar_shirt_accessories]: 'Label.Shirts',
  [FilterCategories.avatar_sweater_accessories]: 'Label.Sweaters',
  [FilterCategories.avatar_jacket_accessories]: 'Label.Jackets',
  [FilterCategories.avatar_pants_accessories]: 'Label.Pants',
  [FilterCategories.avatar_shorts_accessories]: 'Label.Shorts',
  [FilterCategories.avatar_dress_skirt_accessories]: 'Label.DressesAndSkirts',
  [FilterCategories.avatar_shoes_bundle]: 'Label.Shoes',
  [FilterCategories.avatar_classic_shirts]: 'Label.ClassicShirts',
  [FilterCategories.avatar_classic_t_shirts]: 'Label.ClassicTShirts',
  [FilterCategories.avatar_classic_pants]: 'Label.ClassicPants',
  [FilterCategories.avatar_accessories]: 'Label.AllAccessories',
  [FilterCategories.avatar_head_accessories]: 'Label.Head',
  [FilterCategories.avatar_face_accessories]: 'Label.Face',
  [FilterCategories.avatar_neck_accessories]: 'Label.Neck',
  [FilterCategories.avatar_shoulder_accessories]: 'Label.Shoulder',
  [FilterCategories.avatar_front_accessories]: 'Label.Front',
  [FilterCategories.avatar_back_accessories]: 'Label.BackAccessories',
  [FilterCategories.avatar_waist_accessories]: 'Label.Waist',
  [FilterCategories.avatar_gear]: 'Label.Gear',
  [FilterCategories.avatar_body_parts]: 'Label.BodyParts',
  [FilterCategories.avatar_dynamic_heads]: 'Label.DynamicHeads',
  [FilterCategories.avatar_hair_accessories]: 'Label.HairAccessories',
  [FilterCategories.avatar_heads]: 'Label.Heads',
  [FilterCategories.avatar_faces]: 'Label.Faces',
  [FilterCategories.avatar_animations]: 'Label.AllAnimations',
  [FilterCategories.avatar_animation_bundles]: 'Label.AnimationBundles',
  [FilterCategories.avatar_emote_animations]: 'Label.EmoteAnimations',
  [FilterCategories.creator_all]: 'Label.AllDevelopmentItems',
  [FilterCategories.creator_models]: 'Label.Models',
  [FilterCategories.creator_images]: 'Label.Images',
  [FilterCategories.creator_meshes]: 'Label.Meshes',
};

const isFilterGroup = (value: string): value is FilterGroups =>
  Object.values<string>(FilterGroups).includes(value);

const isFilterCategory = (value: string): value is FilterCategories =>
  Object.values<string>(FilterCategories).includes(value);

export function getCategoryTLKey(category: string) {
  if (isFilterGroup(category)) {
    return filterGroupTLKeys[category];
  }
  if (isFilterCategory(category)) {
    return filterCategoryTLKeys[category];
  }
  return category;
}
