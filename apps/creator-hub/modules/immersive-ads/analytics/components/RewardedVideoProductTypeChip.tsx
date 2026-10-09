import { useState } from 'react';
import {
  Icon,
  Menu,
  MenuItem,
  MenuSection,
  Popover,
  PopoverContent,
  PopoverTrigger,
} from '@rbx/foundation-ui';
import { useTranslation } from '@rbx/intl';
import { Chip } from '@rbx/ui';
import useTranslationWrapper from '@modules/analytics-translations/useTranslationWrapper';
import { translationKey } from '@modules/analytics-translations/wrapperFunctions';
import { TranslationNamespace } from '@modules/miscellaneous/localization';
import { RewardedProductType } from '../utils';

interface RewardedVideoProductTypeChipProps {
  /** The product type being viewed, or null when another tab is selected. */
  selectedProductType: RewardedProductType | null;
  /** The product types offered in the menu, in display order. */
  productTypes: RewardedProductType[];
  onSelect: (productType: RewardedProductType) => void;
}

const RewardedVideoProductTypeChip = ({
  selectedProductType,
  productTypes,
  onSelect,
}: RewardedVideoProductTypeChipProps) => {
  const { translate, tPendingTranslation } = useTranslationWrapper(useTranslation());
  const [isOpen, setIsOpen] = useState(false);

  const getProductTypeLabel = (productType: RewardedProductType) => {
    if (productType === RewardedProductType.InGameTemplate) {
      return tPendingTranslation(
        'In-game template',
        'Rewarded video product type on the ads analytics page for placements built from pre-made ad objects in Studio',
        translationKey(
          'Label.ProductType.InGameTemplate',
          TranslationNamespace.ImmersiveAdsAnalytics,
        ),
      );
    }
    return translate(
      translationKey(
        productType === RewardedProductType.RobloxOwned
          ? 'Label.ProductType.RobloxOwned'
          : 'Label.ProductType.InGameCustom',
        TranslationNamespace.ImmersiveAdsAnalytics,
      ),
    );
  };

  const rewardedVideoLabel = translate(
    translationKey('Heading.RewardedAds', TranslationNamespace.ImmersiveAdsAnalytics),
  );

  const chipLabel =
    selectedProductType === null
      ? rewardedVideoLabel
      : tPendingTranslation(
          'Rewarded Video: {productType}',
          'Label of the Rewarded Video tab on the ads analytics page when a rewarded video product type is selected. productType is the selected type, e.g. Roblox-owned or In-game custom.',
          translationKey(
            'Heading.RewardedVideoProductType',
            TranslationNamespace.ImmersiveAdsAnalytics,
          ),
          { productType: getProductTypeLabel(selectedProductType) },
        );

  const isSelected = selectedProductType !== null;

  return (
    <Popover open={isOpen} onOpenChange={setIsOpen}>
      <PopoverTrigger asChild>
        <Chip
          label={
            <span className='flex items-center gap-xsmall'>
              {chipLabel}
              <Icon name='icon-regular-chevron-small-down' size='Small' aria-hidden='true' />
            </span>
          }
          clickable
          color={isSelected ? 'primary' : 'secondary'}
          role='tab'
          aria-selected={isSelected}
          tabIndex={0}
        />
      </PopoverTrigger>
      <PopoverContent side='bottom' align='start' ariaLabel={rewardedVideoLabel}>
        <Menu size='Medium'>
          <MenuSection>
            {productTypes.map((productType) => (
              <MenuItem
                key={productType}
                value={productType}
                title={getProductTypeLabel(productType)}
                trailing={
                  productType === selectedProductType ? (
                    <Icon name='icon-regular-check' size='Small' aria-hidden='true' />
                  ) : undefined
                }
                onSelect={() => {
                  onSelect(productType);
                  setIsOpen(false);
                }}
              />
            ))}
          </MenuSection>
        </Menu>
      </PopoverContent>
    </Popover>
  );
};

export default RewardedVideoProductTypeChip;
