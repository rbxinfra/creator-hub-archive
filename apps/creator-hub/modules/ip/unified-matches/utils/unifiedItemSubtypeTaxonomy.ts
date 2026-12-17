import { UnifiedSearchContentItemSubtypeEnum } from '@rbx/client-rights/v1';
import type {
  TPendingTranslationFunction,
  TUseTranslationTranslateWithNamespaceFunction,
} from '@modules/analytics-translations/types';
import { translationKey } from '@modules/analytics-translations/wrapperFunctions';
import { TranslationNamespace } from '@modules/miscellaneous/localization';

interface ItemSubtypeTranslationDependencies {
  translateWithNamespace: TUseTranslationTranslateWithNamespaceFunction;
  tPendingTranslation: TPendingTranslationFunction;
}

interface UnifiedItemSubtypeDescriptor {
  resolveTypeLabel: (dependencies: ItemSubtypeTranslationDependencies) => string;
}

const itemSubtypeDescriptors: Record<
  UnifiedSearchContentItemSubtypeEnum,
  UnifiedItemSubtypeDescriptor
> = {
  [UnifiedSearchContentItemSubtypeEnum.AvatarCharacters]: {
    resolveTypeLabel: ({ translateWithNamespace }) =>
      translateWithNamespace(TranslationNamespace.AssetTypes, 'Label.Character'),
  },
  [UnifiedSearchContentItemSubtypeEnum.AvatarTShirtAccessories]: {
    resolveTypeLabel: ({ translateWithNamespace }) =>
      translateWithNamespace(TranslationNamespace.AssetTypes, 'Label.TShirtAccessory'),
  },
  [UnifiedSearchContentItemSubtypeEnum.AvatarShirtAccessories]: {
    resolveTypeLabel: ({ translateWithNamespace }) =>
      translateWithNamespace(TranslationNamespace.AssetTypes, 'Label.ShirtAccessory'),
  },
  [UnifiedSearchContentItemSubtypeEnum.AvatarSweaterAccessories]: {
    resolveTypeLabel: ({ translateWithNamespace }) =>
      translateWithNamespace(TranslationNamespace.AssetTypes, 'Label.SweaterAccessory'),
  },
  [UnifiedSearchContentItemSubtypeEnum.AvatarJacketAccessories]: {
    resolveTypeLabel: ({ translateWithNamespace }) =>
      translateWithNamespace(TranslationNamespace.AssetTypes, 'Label.JacketAccessory'),
  },
  [UnifiedSearchContentItemSubtypeEnum.AvatarPantsAccessories]: {
    resolveTypeLabel: ({ translateWithNamespace }) =>
      translateWithNamespace(TranslationNamespace.AssetTypes, 'Label.PantsAccessory'),
  },
  [UnifiedSearchContentItemSubtypeEnum.AvatarShortsAccessories]: {
    resolveTypeLabel: ({ translateWithNamespace }) =>
      translateWithNamespace(TranslationNamespace.AssetTypes, 'Label.ShortsAccessory'),
  },
  [UnifiedSearchContentItemSubtypeEnum.AvatarDressSkirtAccessories]: {
    resolveTypeLabel: ({ tPendingTranslation }) =>
      tPendingTranslation(
        'Dress or Skirt Accessory',
        'Singular type label for a matched dress or skirt accessory.',
        translationKey('Label.DressOrSkirtAccessory', TranslationNamespace.AssetTypes),
        undefined,
        { fallbackToEnglishWhenMissing: true },
      ),
  },
  [UnifiedSearchContentItemSubtypeEnum.AvatarShoesBundle]: {
    resolveTypeLabel: ({ tPendingTranslation }) =>
      tPendingTranslation(
        'Shoe Bundle',
        'Singular type label for a matched shoe bundle.',
        translationKey('Label.ShoeBundle', TranslationNamespace.AssetTypes),
        undefined,
        { fallbackToEnglishWhenMissing: true },
      ),
  },
  [UnifiedSearchContentItemSubtypeEnum.AvatarClassicShirts]: {
    resolveTypeLabel: ({ translateWithNamespace }) =>
      translateWithNamespace(TranslationNamespace.AssetTypes, 'Label.ClassicShirt'),
  },
  [UnifiedSearchContentItemSubtypeEnum.AvatarClassicTShirts]: {
    resolveTypeLabel: ({ translateWithNamespace }) =>
      translateWithNamespace(TranslationNamespace.AssetTypes, 'Label.ClassicTShirt'),
  },
  [UnifiedSearchContentItemSubtypeEnum.AvatarClassicPants]: {
    resolveTypeLabel: ({ translateWithNamespace }) =>
      translateWithNamespace(TranslationNamespace.AssetTypes, 'Label.ClassicPants'),
  },
  [UnifiedSearchContentItemSubtypeEnum.AvatarHeadAccessories]: {
    resolveTypeLabel: ({ tPendingTranslation }) =>
      tPendingTranslation(
        'Head Accessory',
        'Singular type label for a matched head accessory.',
        translationKey('Label.HeadAccessory', TranslationNamespace.AssetTypes),
        undefined,
        { fallbackToEnglishWhenMissing: true },
      ),
  },
  [UnifiedSearchContentItemSubtypeEnum.AvatarFaceAccessories]: {
    resolveTypeLabel: ({ tPendingTranslation }) =>
      tPendingTranslation(
        'Face Accessory',
        'Singular type label for a matched face accessory.',
        translationKey('Label.FaceAccessoryType', TranslationNamespace.AssetTypes),
        undefined,
        { fallbackToEnglishWhenMissing: true },
      ),
  },
  [UnifiedSearchContentItemSubtypeEnum.AvatarNeckAccessories]: {
    resolveTypeLabel: ({ translateWithNamespace }) =>
      translateWithNamespace(TranslationNamespace.AssetTypes, 'Label.NeckAccessory'),
  },
  [UnifiedSearchContentItemSubtypeEnum.AvatarShoulderAccessories]: {
    resolveTypeLabel: ({ translateWithNamespace }) =>
      translateWithNamespace(TranslationNamespace.AssetTypes, 'Label.ShoulderAccessory'),
  },
  [UnifiedSearchContentItemSubtypeEnum.AvatarFrontAccessories]: {
    resolveTypeLabel: ({ translateWithNamespace }) =>
      translateWithNamespace(TranslationNamespace.AssetTypes, 'Label.FrontAccessory'),
  },
  [UnifiedSearchContentItemSubtypeEnum.AvatarBackAccessories]: {
    resolveTypeLabel: ({ translateWithNamespace }) =>
      translateWithNamespace(TranslationNamespace.AssetTypes, 'Label.BackAccessory'),
  },
  [UnifiedSearchContentItemSubtypeEnum.AvatarWaistAccessories]: {
    resolveTypeLabel: ({ translateWithNamespace }) =>
      translateWithNamespace(TranslationNamespace.AssetTypes, 'Label.WaistAccessory'),
  },
  [UnifiedSearchContentItemSubtypeEnum.AvatarGear]: {
    resolveTypeLabel: ({ translateWithNamespace }) =>
      translateWithNamespace(TranslationNamespace.AssetTypes, 'Label.Gear'),
  },
  [UnifiedSearchContentItemSubtypeEnum.AvatarDynamicHeads]: {
    resolveTypeLabel: ({ translateWithNamespace }) =>
      translateWithNamespace(TranslationNamespace.AssetTypes, 'Label.DynamicHead'),
  },
  [UnifiedSearchContentItemSubtypeEnum.AvatarHairAccessories]: {
    resolveTypeLabel: ({ translateWithNamespace }) =>
      translateWithNamespace(TranslationNamespace.AssetTypes, 'Label.HairAccessory'),
  },
  [UnifiedSearchContentItemSubtypeEnum.AvatarHeads]: {
    resolveTypeLabel: ({ translateWithNamespace }) =>
      translateWithNamespace(TranslationNamespace.Taxonomy, 'Label.TaxonomyClassicHead'),
  },
  [UnifiedSearchContentItemSubtypeEnum.AvatarFaces]: {
    resolveTypeLabel: ({ translateWithNamespace }) =>
      translateWithNamespace(TranslationNamespace.Taxonomy, 'Label.TaxonomyClassicFace'),
  },
  [UnifiedSearchContentItemSubtypeEnum.AvatarAnimationBundles]: {
    resolveTypeLabel: ({ translateWithNamespace }) =>
      translateWithNamespace(TranslationNamespace.Taxonomy, 'Label.TaxonomyAnimationBundle'),
  },
  [UnifiedSearchContentItemSubtypeEnum.AvatarEmoteAnimations]: {
    resolveTypeLabel: ({ translateWithNamespace }) =>
      translateWithNamespace(TranslationNamespace.AssetTypes, 'Label.EmoteAnimation'),
  },
  [UnifiedSearchContentItemSubtypeEnum.CreatorModels]: {
    resolveTypeLabel: ({ translateWithNamespace }) =>
      translateWithNamespace(TranslationNamespace.AssetTypes, 'Label.Model'),
  },
  [UnifiedSearchContentItemSubtypeEnum.CreatorImages]: {
    resolveTypeLabel: ({ translateWithNamespace }) =>
      translateWithNamespace(TranslationNamespace.AssetTypes, 'Label.Image'),
  },
  [UnifiedSearchContentItemSubtypeEnum.CreatorMeshes]: {
    resolveTypeLabel: ({ translateWithNamespace }) =>
      translateWithNamespace(TranslationNamespace.AssetTypes, 'Label.Mesh'),
  },
};

const itemSubtypeValues: readonly string[] = Object.values(UnifiedSearchContentItemSubtypeEnum);
const isUnifiedItemSubtype = (value: string): value is UnifiedSearchContentItemSubtypeEnum =>
  itemSubtypeValues.includes(value);

const getUnifiedItemSubtypeDescriptor = (
  value: string | undefined,
): UnifiedItemSubtypeDescriptor | undefined => {
  if (!value || !isUnifiedItemSubtype(value)) {
    return undefined;
  }

  return itemSubtypeDescriptors[value];
};

export default getUnifiedItemSubtypeDescriptor;
