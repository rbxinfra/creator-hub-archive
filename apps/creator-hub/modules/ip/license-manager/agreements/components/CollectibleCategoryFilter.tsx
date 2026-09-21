import { useCallback, useMemo } from 'react';
import { useTranslation } from '@rbx/intl';
import { FormControlLabel, Radio, RadioGroup, Typography } from '@rbx/ui';
import useTranslationWrapper from '@modules/analytics-translations/useTranslationWrapper';
import { translationKey } from '@modules/analytics-translations/wrapperFunctions';
import { usePendingDialogState } from '@modules/charts-generic/components/FilterDrawer/DialogEventEmitter';
import { useFilterDrawerEventEmitterContext } from '@modules/charts-generic/context/FilterDrawerEventEmitterContext';
import { TranslationNamespace } from '@modules/miscellaneous/localization';

export enum CollectibleCategoryFilterValue {
  All = 'All',
  Body = 'Body',
  FullBodies = 'FullBodies',
  Hair = 'Hair',
  Heads = 'Heads',
  Clothing = 'Clothing',
  Shirts = 'Shirts',
  TShirts = 'TShirts',
  Sweaters = 'Sweaters',
  Jackets = 'Jackets',
  Pants = 'Pants',
  DressesAndSkirts = 'DressesAndSkirts',
  Bodysuits = 'Bodysuits',
  Shorts = 'Shorts',
  Shoes = 'Shoes',
  ClassicShirts = 'ClassicShirts',
  ClassicTShirts = 'ClassicTShirts',
  ClassicPants = 'ClassicPants',
  Accessories = 'Accessories',
  HeadAccessories = 'HeadAccessories',
  FaceAccessories = 'FaceAccessories',
  NeckAccessories = 'NeckAccessories',
  ShoulderAccessories = 'ShoulderAccessories',
  FrontAccessories = 'FrontAccessories',
  BackAccessories = 'BackAccessories',
  WaistAccessories = 'WaistAccessories',
  Gear = 'Gear',
  Backgrounds = 'Backgrounds',
  Animation = 'Animation',
  AnimationBundles = 'AnimationBundles',
  Emotes = 'Emotes',
  Makeup = 'Makeup',
  EyeMakeup = 'EyeMakeup',
  LipMakeup = 'LipMakeup',
  FaceMakeup = 'FaceMakeup',
  EyelashAccessory = 'EyelashAccessory',
  EyebrowAccessory = 'EyebrowAccessory',
}

interface CategoryOption {
  value: CollectibleCategoryFilterValue;
  fallback: string;
  children?: readonly CategoryOption[];
}

const CATEGORY_OPTIONS: readonly CategoryOption[] = [
  {
    value: CollectibleCategoryFilterValue.All,
    fallback: 'All',
  },
  {
    value: CollectibleCategoryFilterValue.Body,
    fallback: 'Body',
    children: [
      {
        value: CollectibleCategoryFilterValue.FullBodies,
        fallback: 'Full Bodies',
      },
      {
        value: CollectibleCategoryFilterValue.Hair,
        fallback: 'Hair',
      },
      {
        value: CollectibleCategoryFilterValue.Heads,
        fallback: 'Heads',
      },
    ],
  },
  {
    value: CollectibleCategoryFilterValue.Clothing,
    fallback: 'Clothing',
    children: [
      {
        value: CollectibleCategoryFilterValue.Shirts,
        fallback: 'Shirts',
      },
      {
        value: CollectibleCategoryFilterValue.TShirts,
        fallback: 'T-Shirts',
      },
      {
        value: CollectibleCategoryFilterValue.Sweaters,
        fallback: 'Sweaters',
      },
      {
        value: CollectibleCategoryFilterValue.Jackets,
        fallback: 'Jackets',
      },
      {
        value: CollectibleCategoryFilterValue.Pants,
        fallback: 'Pants',
      },
      {
        value: CollectibleCategoryFilterValue.DressesAndSkirts,
        fallback: 'Dresses & Skirts',
      },
      {
        value: CollectibleCategoryFilterValue.Bodysuits,
        fallback: 'Bodysuits',
      },
      {
        value: CollectibleCategoryFilterValue.Shorts,
        fallback: 'Shorts',
      },
      {
        value: CollectibleCategoryFilterValue.Shoes,
        fallback: 'Shoes',
      },
      {
        value: CollectibleCategoryFilterValue.ClassicShirts,
        fallback: 'Classic Shirts',
      },
      {
        value: CollectibleCategoryFilterValue.ClassicTShirts,
        fallback: 'Classic T-Shirts',
      },
      {
        value: CollectibleCategoryFilterValue.ClassicPants,
        fallback: 'Classic Pants',
      },
    ],
  },
  {
    value: CollectibleCategoryFilterValue.Accessories,
    fallback: 'Accessories',
    children: [
      {
        value: CollectibleCategoryFilterValue.HeadAccessories,
        fallback: 'Head',
      },
      {
        value: CollectibleCategoryFilterValue.FaceAccessories,
        fallback: 'Face',
      },
      {
        value: CollectibleCategoryFilterValue.NeckAccessories,
        fallback: 'Neck Accessory',
      },
      {
        value: CollectibleCategoryFilterValue.ShoulderAccessories,
        fallback: 'Shoulder Accessory',
      },
      {
        value: CollectibleCategoryFilterValue.FrontAccessories,
        fallback: 'Front Accessory',
      },
      {
        value: CollectibleCategoryFilterValue.BackAccessories,
        fallback: 'Back Accessory',
      },
      {
        value: CollectibleCategoryFilterValue.WaistAccessories,
        fallback: 'Waist Accessory',
      },
      {
        value: CollectibleCategoryFilterValue.Gear,
        fallback: 'Gear',
      },
    ],
  },
  {
    value: CollectibleCategoryFilterValue.Backgrounds,
    fallback: 'Backgrounds',
  },
  {
    value: CollectibleCategoryFilterValue.Animation,
    fallback: 'Animations',
    children: [
      {
        value: CollectibleCategoryFilterValue.AnimationBundles,
        fallback: 'Bundles',
      },
      {
        value: CollectibleCategoryFilterValue.Emotes,
        fallback: 'Emotes',
      },
    ],
  },
  {
    value: CollectibleCategoryFilterValue.Makeup,
    fallback: 'Makeup',
    children: [
      {
        value: CollectibleCategoryFilterValue.EyeMakeup,
        fallback: 'Eyes',
      },
      {
        value: CollectibleCategoryFilterValue.LipMakeup,
        fallback: 'Lips',
      },
      {
        value: CollectibleCategoryFilterValue.FaceMakeup,
        fallback: 'Face',
      },
      {
        value: CollectibleCategoryFilterValue.EyelashAccessory,
        fallback: 'Eyelashes',
      },
      {
        value: CollectibleCategoryFilterValue.EyebrowAccessory,
        fallback: 'Eyebrows',
      },
    ],
  },
];

const CATEGORY_VALUE_BY_STRING: ReadonlyMap<string, CollectibleCategoryFilterValue> = new Map(
  Object.values(CollectibleCategoryFilterValue).map((value) => [value, value]),
);

interface CollectibleCategoryFilterProps {
  value: CollectibleCategoryFilterValue;
  onChange: (value: CollectibleCategoryFilterValue) => void;
}

const CollectibleCategoryFilter = ({ value, onChange }: CollectibleCategoryFilterProps) => {
  const translation = useTranslation();
  const { tPendingTranslation } = useTranslationWrapper(translation);
  const emitter = useFilterDrawerEventEmitterContext();
  const initialValue = useMemo(() => [value], [value]);
  const handleChangeSubmit = useCallback(
    (newValues: CollectibleCategoryFilterValue[]) =>
      onChange(newValues[0] ?? CollectibleCategoryFilterValue.All),
    [onChange],
  );
  const [pendingValues, setPendingValues] = usePendingDialogState(
    initialValue,
    emitter,
    handleChangeSubmit,
    initialValue,
  );
  const selectedValue = pendingValues[0] ?? CollectibleCategoryFilterValue.All;

  const getLabel = (option: CategoryOption): string => {
    switch (option.value) {
      case CollectibleCategoryFilterValue.All:
        return tPendingTranslation(
          'All',
          'Label for an Avatar Marketplace item category or subcategory',
          translationKey('Label.AvatarCategoryAll', TranslationNamespace.Creations),
        );
      case CollectibleCategoryFilterValue.Body:
        return tPendingTranslation(
          'Body',
          'Label for an Avatar Marketplace item category or subcategory',
          translationKey('Label.AvatarCategoryBody', TranslationNamespace.Creations),
        );
      case CollectibleCategoryFilterValue.FullBodies:
        return tPendingTranslation(
          'Full Bodies',
          'Label for an Avatar Marketplace item category or subcategory',
          translationKey('Label.AvatarCategoryFullBodies', TranslationNamespace.Creations),
        );
      case CollectibleCategoryFilterValue.Hair:
        return tPendingTranslation(
          'Hair',
          'Label for an Avatar Marketplace item category or subcategory',
          translationKey('Label.AvatarCategoryHair', TranslationNamespace.Creations),
        );
      case CollectibleCategoryFilterValue.Heads:
        return tPendingTranslation(
          'Heads',
          'Label for an Avatar Marketplace item category or subcategory',
          translationKey('Label.AvatarCategoryHeads', TranslationNamespace.Creations),
        );
      case CollectibleCategoryFilterValue.Clothing:
        return tPendingTranslation(
          'Clothing',
          'Label for an Avatar Marketplace item category or subcategory',
          translationKey('Label.AvatarCategoryClothing', TranslationNamespace.Creations),
        );
      case CollectibleCategoryFilterValue.Shirts:
        return tPendingTranslation(
          'Shirts',
          'Label for an Avatar Marketplace item category or subcategory',
          translationKey('Label.AvatarCategoryShirts', TranslationNamespace.Creations),
        );
      case CollectibleCategoryFilterValue.TShirts:
        return tPendingTranslation(
          'T-Shirts',
          'Label for an Avatar Marketplace item category or subcategory',
          translationKey('Label.AvatarCategoryTShirts', TranslationNamespace.Creations),
        );
      case CollectibleCategoryFilterValue.Sweaters:
        return tPendingTranslation(
          'Sweaters',
          'Label for an Avatar Marketplace item category or subcategory',
          translationKey('Label.AvatarCategorySweaters', TranslationNamespace.Creations),
        );
      case CollectibleCategoryFilterValue.Jackets:
        return tPendingTranslation(
          'Jackets',
          'Label for an Avatar Marketplace item category or subcategory',
          translationKey('Label.AvatarCategoryJackets', TranslationNamespace.Creations),
        );
      case CollectibleCategoryFilterValue.Pants:
        return tPendingTranslation(
          'Pants',
          'Label for an Avatar Marketplace item category or subcategory',
          translationKey('Label.AvatarCategoryPants', TranslationNamespace.Creations),
        );
      case CollectibleCategoryFilterValue.DressesAndSkirts:
        return tPendingTranslation(
          'Dresses & Skirts',
          'Label for an Avatar Marketplace item category or subcategory',
          translationKey('Label.AvatarCategoryDressesAndSkirts', TranslationNamespace.Creations),
        );
      case CollectibleCategoryFilterValue.Bodysuits:
        return tPendingTranslation(
          'Bodysuits',
          'Label for an Avatar Marketplace item category or subcategory',
          translationKey('Label.AvatarCategoryBodysuits', TranslationNamespace.Creations),
        );
      case CollectibleCategoryFilterValue.Shorts:
        return tPendingTranslation(
          'Shorts',
          'Label for an Avatar Marketplace item category or subcategory',
          translationKey('Label.AvatarCategoryShorts', TranslationNamespace.Creations),
        );
      case CollectibleCategoryFilterValue.Shoes:
        return tPendingTranslation(
          'Shoes',
          'Label for an Avatar Marketplace item category or subcategory',
          translationKey('Label.AvatarCategoryShoes', TranslationNamespace.Creations),
        );
      case CollectibleCategoryFilterValue.ClassicShirts:
        return tPendingTranslation(
          'Classic Shirts',
          'Label for an Avatar Marketplace item category or subcategory',
          translationKey('Label.AvatarCategoryClassicShirts', TranslationNamespace.Creations),
        );
      case CollectibleCategoryFilterValue.ClassicTShirts:
        return tPendingTranslation(
          'Classic T-Shirts',
          'Label for an Avatar Marketplace item category or subcategory',
          translationKey('Label.AvatarCategoryClassicTShirts', TranslationNamespace.Creations),
        );
      case CollectibleCategoryFilterValue.ClassicPants:
        return tPendingTranslation(
          'Classic Pants',
          'Label for an Avatar Marketplace item category or subcategory',
          translationKey('Label.AvatarCategoryClassicPants', TranslationNamespace.Creations),
        );
      case CollectibleCategoryFilterValue.Accessories:
        return tPendingTranslation(
          'Accessories',
          'Label for an Avatar Marketplace item category or subcategory',
          translationKey('Label.AvatarCategoryAccessories', TranslationNamespace.Creations),
        );
      case CollectibleCategoryFilterValue.HeadAccessories:
        return tPendingTranslation(
          'Head',
          'Label for an Avatar Marketplace item category or subcategory',
          translationKey('Label.AvatarCategoryHeadAccessories', TranslationNamespace.Creations),
        );
      case CollectibleCategoryFilterValue.FaceAccessories:
        return tPendingTranslation(
          'Face',
          'Label for an Avatar Marketplace item category or subcategory',
          translationKey('Label.AvatarCategoryFaceAccessories', TranslationNamespace.Creations),
        );
      case CollectibleCategoryFilterValue.NeckAccessories:
        return tPendingTranslation(
          'Neck Accessory',
          'Label for an Avatar Marketplace item category or subcategory',
          translationKey('Label.AvatarCategoryNeckAccessories', TranslationNamespace.Creations),
        );
      case CollectibleCategoryFilterValue.ShoulderAccessories:
        return tPendingTranslation(
          'Shoulder Accessory',
          'Label for an Avatar Marketplace item category or subcategory',
          translationKey('Label.AvatarCategoryShoulderAccessories', TranslationNamespace.Creations),
        );
      case CollectibleCategoryFilterValue.FrontAccessories:
        return tPendingTranslation(
          'Front Accessory',
          'Label for an Avatar Marketplace item category or subcategory',
          translationKey('Label.AvatarCategoryFrontAccessories', TranslationNamespace.Creations),
        );
      case CollectibleCategoryFilterValue.BackAccessories:
        return tPendingTranslation(
          'Back Accessory',
          'Label for an Avatar Marketplace item category or subcategory',
          translationKey('Label.AvatarCategoryBackAccessories', TranslationNamespace.Creations),
        );
      case CollectibleCategoryFilterValue.WaistAccessories:
        return tPendingTranslation(
          'Waist Accessory',
          'Label for an Avatar Marketplace item category or subcategory',
          translationKey('Label.AvatarCategoryWaistAccessories', TranslationNamespace.Creations),
        );
      case CollectibleCategoryFilterValue.Gear:
        return tPendingTranslation(
          'Gear',
          'Label for an Avatar Marketplace item category or subcategory',
          translationKey('Label.AvatarCategoryGear', TranslationNamespace.Creations),
        );
      case CollectibleCategoryFilterValue.Backgrounds:
        return tPendingTranslation(
          'Backgrounds',
          'Label for an Avatar Marketplace item category or subcategory',
          translationKey('Label.AvatarCategoryBackgrounds', TranslationNamespace.Creations),
        );
      case CollectibleCategoryFilterValue.Animation:
        return tPendingTranslation(
          'Animations',
          'Label for an Avatar Marketplace item category or subcategory',
          translationKey('Label.AvatarCategoryAnimation', TranslationNamespace.Creations),
        );
      case CollectibleCategoryFilterValue.AnimationBundles:
        return tPendingTranslation(
          'Bundles',
          'Label for an Avatar Marketplace item category or subcategory',
          translationKey('Label.AvatarCategoryAnimationBundles', TranslationNamespace.Creations),
        );
      case CollectibleCategoryFilterValue.Emotes:
        return tPendingTranslation(
          'Emotes',
          'Label for an Avatar Marketplace item category or subcategory',
          translationKey('Label.AvatarCategoryEmotes', TranslationNamespace.Creations),
        );
      case CollectibleCategoryFilterValue.Makeup:
        return tPendingTranslation(
          'Makeup',
          'Label for an Avatar Marketplace item category or subcategory',
          translationKey('Label.AvatarCategoryMakeup', TranslationNamespace.Creations),
        );
      case CollectibleCategoryFilterValue.EyeMakeup:
        return tPendingTranslation(
          'Eyes',
          'Label for an Avatar Marketplace item category or subcategory',
          translationKey('Label.AvatarCategoryEyeMakeup', TranslationNamespace.Creations),
        );
      case CollectibleCategoryFilterValue.LipMakeup:
        return tPendingTranslation(
          'Lips',
          'Label for an Avatar Marketplace item category or subcategory',
          translationKey('Label.AvatarCategoryLipMakeup', TranslationNamespace.Creations),
        );
      case CollectibleCategoryFilterValue.FaceMakeup:
        return tPendingTranslation(
          'Face',
          'Label for an Avatar Marketplace item category or subcategory',
          translationKey('Label.AvatarCategoryFaceMakeup', TranslationNamespace.Creations),
        );
      case CollectibleCategoryFilterValue.EyelashAccessory:
        return tPendingTranslation(
          'Eyelashes',
          'Label for an Avatar Marketplace item category or subcategory',
          translationKey('Label.AvatarCategoryEyelashAccessory', TranslationNamespace.Creations),
        );
      case CollectibleCategoryFilterValue.EyebrowAccessory:
        return tPendingTranslation(
          'Eyebrows',
          'Label for an Avatar Marketplace item category or subcategory',
          translationKey('Label.AvatarCategoryEyebrowAccessory', TranslationNamespace.Creations),
        );
    }

    const exhaustiveValue: never = option.value;
    return exhaustiveValue;
  };

  const isOptionExpanded = (option: CategoryOption): boolean =>
    option.value === selectedValue ||
    option.children?.some((child) => child.value === selectedValue) === true;

  const renderOption = (option: CategoryOption, isChild = false) => {
    const label = getLabel(option);
    return (
      <FormControlLabel
        key={option.value}
        value={option.value}
        className={`flex width-full margin-none padding-y-xsmall padding-right-small ${
          isChild ? 'padding-left-xxlarge' : 'padding-left-small'
        }`}
        data-category-level={isChild ? 'child' : 'parent'}
        control={<Radio color='secondary' aria-label={label} />}
        label={<Typography variant='body1'>{label}</Typography>}
      />
    );
  };

  return (
    <RadioGroup
      aria-label={tPendingTranslation(
        'Avatar item category',
        'Accessible label for the Avatar Marketplace category filter',
        translationKey('Label.AvatarItemCategoryFilter', TranslationNamespace.AgreementsManager),
      )}
      value={selectedValue}
      onChange={(event) => {
        const nextValue = CATEGORY_VALUE_BY_STRING.get(event.target.value);
        if (nextValue !== undefined) {
          setPendingValues([nextValue]);
        }
      }}
      className='flex flex-col'
      data-testid='collectible-category-filter'>
      {CATEGORY_OPTIONS.map((option, index) => (
        <div key={option.value} className='flex flex-col'>
          {renderOption(option)}
          {index === 0 && (
            <div
              className='[margin:var(--gap-xsmall)_0] [border-top:var(--stroke-thin)_solid_var(--color-stroke-default)]'
              data-testid='collectible-category-filter-divider'
            />
          )}
          {isOptionExpanded(option) && option.children?.map((child) => renderOption(child, true))}
        </div>
      ))}
    </RadioGroup>
  );
};

export default CollectibleCategoryFilter;
