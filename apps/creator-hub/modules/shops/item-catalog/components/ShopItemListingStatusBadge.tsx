import { memo, type ReactNode } from 'react';
import {
  Badge,
  Button,
  Popover,
  PopoverContent,
  PopoverTrigger,
  type TBadgeProps,
} from '@rbx/foundation-ui';
import { useTranslation } from '@rbx/intl';
import { TranslationNamespace } from '@modules/miscellaneous/localization';
import { dashboard } from '@modules/miscellaneous/urls/creatorHub';
import { useTooltipHover } from '@modules/monetization-shared/useTooltipHover';
import { isListedButExternallyIneligible, type ShopItem } from '../../types';

const preventAutoFocus = (event: Event) => event.preventDefault();

type Props = {
  item: ShopItem;
  universeId: number;
};

type ListingStatus = {
  badge: Pick<TBadgeProps, 'label' | 'variant' | 'icon'>;
  title: string;
  description: string;
  action?: ReactNode;
};

function ShopItemListingStatusBadge({ item, universeId }: Props) {
  const { translateWithNamespace } = useTranslation();
  const { isOpen, handleOpen, handleKeepOpen, handleClose, handleOpenChange } = useTooltipHover();

  let status: ListingStatus;
  if (isListedButExternallyIneligible(item)) {
    status = {
      badge: {
        label: translateWithNamespace(
          TranslationNamespace.PersonalizedShop,
          'Label.PartiallyListed',
        ),
        variant: 'Warning',
        icon: 'icon-filled-triangle-exclamation',
      },
      title: translateWithNamespace(
        TranslationNamespace.PersonalizedShop,
        'Heading.PartiallyListedStatus',
      ),
      description: translateWithNamespace(
        TranslationNamespace.PersonalizedShop,
        'Description.PartiallyListedStatus',
      ),
      action: (
        <Button
          as='a'
          href={dashboard.getDeveloperProductPurchasesBlockedUrl(universeId)}
          variant='Emphasis'
          size='Medium'>
          {translateWithNamespace(
            TranslationNamespace.PersonalizedShop,
            'Action.ViewExternalEligibilityReport',
          )}
        </Button>
      ),
    };
  } else if (item.isVisibleInShop) {
    status = {
      badge: {
        label: translateWithNamespace(TranslationNamespace.PersonalizedShop, 'Label.Listed'),
        variant: 'Success',
      },
      title: translateWithNamespace(TranslationNamespace.PersonalizedShop, 'Heading.ListedStatus'),
      description: translateWithNamespace(
        TranslationNamespace.PersonalizedShop,
        'Description.ListedStatus',
      ),
    };
  } else {
    status = {
      badge: {
        label: translateWithNamespace(TranslationNamespace.PersonalizedShop, 'Label.Unlisted'),
        variant: 'Neutral',
      },
      title: translateWithNamespace(
        TranslationNamespace.PersonalizedShop,
        'Heading.UnlistedStatus',
      ),
      description: translateWithNamespace(
        TranslationNamespace.PersonalizedShop,
        'Description.UnlistedStatus',
      ),
    };
  }

  return (
    <Popover open={isOpen} onOpenChange={handleOpenChange}>
      <PopoverTrigger asChild>
        <span className='inline-flex' onMouseEnter={handleOpen} onMouseLeave={handleClose}>
          <Badge {...status.badge} className='flex justify-center min-width-1600' />
        </span>
      </PopoverTrigger>
      <PopoverContent
        side='top'
        align='start'
        sideOffset={6}
        hasBeak
        ariaLabel={status.title}
        onOpenAutoFocus={preventAutoFocus}
        // oxlint-disable-next-line better-tailwindcss/no-unknown-classes -- shadow-transient-high comes from @rbx/foundation-ui/style, not Foundation Tailwind
        className='max-width-[296px] bg-surface-200 stroke-standard stroke-default radius-medium shadow-transient-high'>
        <div
          className='flex flex-col items-start gap-large padding-large'
          onMouseEnter={handleKeepOpen}
          onMouseLeave={handleClose}
          onFocus={handleKeepOpen}
          onBlur={handleClose}>
          <div className='flex flex-col'>
            <span className='text-title-large content-emphasis'>{status.title}</span>
            <span className='text-body-medium content-default padding-top-xsmall'>
              {status.description}
            </span>
          </div>
          {status.action ? <span className='flex'>{status.action}</span> : null}
        </div>
      </PopoverContent>
    </Popover>
  );
}

export default memo(ShopItemListingStatusBadge);
