import { useCallback, useState } from 'react';
import {
  Icon,
  Menu,
  MenuItem,
  MenuSection,
  Popover,
  PopoverContent,
  PopoverTrigger,
  Tooltip,
  TooltipTrigger,
} from '@rbx/foundation-ui';
import { useTranslation } from '@rbx/intl';
import { Chip } from '@rbx/ui';
import useTranslationWrapper from '@modules/analytics-translations/useTranslationWrapper';
import { translationKey } from '@modules/analytics-translations/wrapperFunctions';
import { TranslationNamespace } from '@modules/miscellaneous/localization';
import useCoachmarkSeen from '../../hooks/useCoachmarkSeen';
import { PRODUCT_TYPE_COACHMARK_SEEN_STORAGE_KEY, RewardedProductType } from '../utils';
import AnalyticsCoachmark from './AnalyticsCoachmark';

interface RewardedVideoProductTypeChipProps {
  /** The product type being viewed, or null when another tab is selected. */
  selectedProductType: RewardedProductType | null;
  /** The product types offered in the menu, in display order. */
  productTypes: RewardedProductType[];
  onSelect: (productType: RewardedProductType) => void;
}

const ProductTypeMenuItem = ({
  productType,
  title,
  isChecked,
  onSelect,
}: {
  productType: RewardedProductType;
  title: string;
  isChecked: boolean;
  onSelect: (productType: RewardedProductType) => void;
}) => {
  const handleSelect = useCallback(() => onSelect(productType), [onSelect, productType]);
  return (
    <MenuItem value={productType} title={title} isChecked={isChecked} onSelect={handleSelect} />
  );
};

const RewardedVideoProductTypeChip = ({
  selectedProductType,
  productTypes,
  onSelect,
}: RewardedVideoProductTypeChipProps) => {
  const { translate, tPendingTranslation } = useTranslationWrapper(useTranslation());
  const [isOpen, setIsOpen] = useState(false);
  const [isTooltipOpen, setIsTooltipOpen] = useState(false);
  const [hasSeenCoachmark, markCoachmarkSeen] = useCoachmarkSeen(
    PRODUCT_TYPE_COACHMARK_SEEN_STORAGE_KEY,
  );

  const handleSelect = useCallback(
    (productType: RewardedProductType) => {
      onSelect(productType);
      setIsOpen(false);
    },
    [onSelect],
  );

  const getProductTypeLabel = (productType: RewardedProductType) => {
    if (productType === RewardedProductType.InGameTemplate) {
      return tPendingTranslation(
        'Studio plugin',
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

  const isSelected = selectedProductType !== null;
  // The tooltip stays mounted so the menu's trigger isn't rebuilt when the
  // coachmark closes; it just can't open until then.
  const canShowTooltip = isSelected && hasSeenCoachmark;
  const chipLabel = isSelected ? getProductTypeLabel(selectedProductType) : rewardedVideoLabel;
  // The visible label drops the "Rewarded Video" prefix, but screen readers
  // still need it to know which tab this is.
  const chipAccessibleName = isSelected
    ? tPendingTranslation(
        'Rewarded Video: {productType}',
        'Label of the Rewarded Video tab on the ads analytics page when a rewarded video product type is selected. productType is the selected type, e.g. Roblox-owned or In-game custom.',
        translationKey(
          'Heading.RewardedVideoProductType',
          TranslationNamespace.ImmersiveAdsAnalytics,
        ),
        { productType: chipLabel },
      )
    : undefined;

  const chip = (
    <PopoverTrigger asChild>
      <Chip
        label={
          <span className='flex items-center gap-xsmall'>
            <span>{chipLabel}</span>
            <Icon name='icon-regular-chevron-small-down' size='Small' aria-hidden='true' />
          </span>
        }
        aria-label={chipAccessibleName}
        clickable
        color={isSelected ? 'primary' : 'secondary'}
        role='tab'
        aria-selected={isSelected}
        tabIndex={0}
      />
    </PopoverTrigger>
  );

  return (
    <AnalyticsCoachmark
      open={!hasSeenCoachmark}
      onDismiss={markCoachmarkSeen}
      position='bottom-start'
      anchorClassName='inline-flex'
      title={tPendingTranslation(
        'Rewarded video type',
        'Title of a one-time tip pointing at the rewarded video tab on the ads analytics page, which opens a menu of rewarded video types such as Join with Reward, Studio plugin and Custom in-game',
        translationKey(
          'Title.RewardedVideoTypeCoachmark',
          TranslationNamespace.ImmersiveAdsAnalytics,
        ),
      )}
      description={tPendingTranslation(
        'Each rewarded video type has its own set of reporting metrics. View each type individually.',
        'Body of a one-time tip pointing at the rewarded video tab on the ads analytics page. Explains that each rewarded video type, such as Join with Reward or Custom in-game, has its own report',
        translationKey(
          'Description.RewardedVideoTypeCoachmark',
          TranslationNamespace.ImmersiveAdsAnalytics,
        ),
      )}
      okLabel={translate(translationKey('Action.OK', TranslationNamespace.Controls))}
      closeLabel={translate(translationKey('Action.Close', TranslationNamespace.Controls))}>
      <Popover open={isOpen} onOpenChange={setIsOpen}>
        <Tooltip
          title={rewardedVideoLabel}
          position='top-center'
          hasBeak
          open={canShowTooltip && isTooltipOpen}
          onOpenChange={setIsTooltipOpen}>
          <TooltipTrigger asChild>
            <span className='inline-flex'>{chip}</span>
          </TooltipTrigger>
        </Tooltip>
        <PopoverContent side='bottom' align='start' ariaLabel={rewardedVideoLabel}>
          <Menu size='Medium'>
            <MenuSection>
              {productTypes.map((productType) => (
                <ProductTypeMenuItem
                  key={productType}
                  productType={productType}
                  title={getProductTypeLabel(productType)}
                  isChecked={productType === selectedProductType}
                  onSelect={handleSelect}
                />
              ))}
            </MenuSection>
          </Menu>
        </PopoverContent>
      </Popover>
    </AnalyticsCoachmark>
  );
};

export default RewardedVideoProductTypeChip;
