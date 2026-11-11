import { memo } from 'react';
import NextLink from 'next/link';
import {
  Badge,
  IconButton,
  Menu,
  MenuItem,
  MenuSection,
  Popover,
  PopoverTrigger,
  PopoverContent,
} from '@rbx/foundation-ui';
import { useTranslationWithNamespace, withTranslation } from '@rbx/intl';
import { TranslationNamespace } from '@modules/miscellaneous/localization';
import { dashboard } from '@modules/miscellaneous/urls/creatorHub';
import { useShopFreeTrialsNewBadge } from '@modules/shops/hooks/useShopFreeTrialsNewBadge';
import { useGetShopFeatureEligibility } from '@modules/shops/queries/useGetShopFeatureEligibility';

type Props = {
  universeId: number;
};

const getManagedPricingLink = dashboard.getManagedPricingUrl;
const getPriceCheckLink = dashboard.getMonetizationDynamicPriceCheckUrl;
const getPersonalizedShopLink = dashboard.getPersonalizedShopsUrl;

function PassesOptionsMenu({ universeId }: Props) {
  const { translate } = useTranslationWithNamespace(TranslationNamespace.Navigation);
  const { data: isGamePassTrialsEnabled = false } = useGetShopFeatureEligibility({
    select: (data) => data.isGamePassTrialsEnabled ?? false,
  });
  const { isShown: isFreeTrialsNewBadgeShown, dismiss: dismissFreeTrialsNewBadge } =
    useShopFreeTrialsNewBadge(universeId);

  return (
    <Popover>
      <PopoverTrigger asChild>
        <IconButton
          icon='icon-filled-three-dots-horizontal'
          variant='Standard'
          size='Medium'
          ariaLabel={translate('Label.OpenOptions')}
          className='shrink-0'
        />
      </PopoverTrigger>
      <PopoverContent
        // Note: adding explicitly specified offsets for design layout
        sideOffset={8} // 8px away from trigger
        collisionPadding={32} // 32px away from edges of screen
        ariaLabel={translate('Label.OpenOptions')}>
        <Menu size='Medium'>
          <MenuSection>
            <MenuItem asChild title={translate('Heading.ManagedPricing')} value='managed-pricing'>
              <NextLink href={getManagedPricingLink(universeId)} className='no-underline' />
            </MenuItem>

            <MenuItem
              asChild
              title={translate('Heading.DynamicPriceCheck')}
              value='dynamic-price-check'>
              <NextLink href={getPriceCheckLink(universeId)} className='no-underline' />
            </MenuItem>

            <MenuItem asChild title={translate('Heading.PersonalizedShop')} value='shop'>
              <NextLink href={getPersonalizedShopLink(universeId)} className='no-underline' />
            </MenuItem>

            {isGamePassTrialsEnabled && (
              <MenuItem
                asChild
                title={translate('Heading.FreeTrials')}
                value='free-trials'
                trailing={
                  isFreeTrialsNewBadgeShown && (
                    <Badge
                      label={translate('Label.New')}
                      variant='Emphasis'
                      size='Small'
                      shape='Box'
                    />
                  )
                }>
                <NextLink
                  href={getPersonalizedShopLink(universeId, 'free-trials')}
                  className='no-underline'
                  onClick={dismissFreeTrialsNewBadge}
                />
              </MenuItem>
            )}
          </MenuSection>
        </Menu>
      </PopoverContent>
    </Popover>
  );
}

export default withTranslation(memo(PassesOptionsMenu), [TranslationNamespace.Navigation]);
