import type { FunctionComponent } from 'react';
import { useMemo } from 'react';
import { useRouter } from 'next/router';
import { useFlag } from '@rbx/flags';
import { useTranslation } from '@rbx/intl';
import { isAssetAccessRequestsEnabled } from '@generated/flags/contentAccessAndInventory';
import { Asset } from '@modules/miscellaneous/common';
import { readQueryValue } from '@modules/miscellaneous/utils/queryToString';
import LeftNavigationMenuV2, {
  type TMenuItem,
} from '@modules/navigation/leftNavigation/components/LeftNavigationMenuV2';
import { useCurrentGroup } from '@modules/providers/groups/GroupsProvider';
import menuItems from '../../menu/constants/MenuConstants';
import creationsMenuManager from '../../menu/implementations/CreationsMenuManager';
import useMomentsGate from '../../moments/hooks/useMomentsGate';
import {
  CreationsSection,
  creationsSectionMenuItemTypes,
  getCreationsSectionForMenuItemType,
  getCreationsSectionForPathname,
  getCreationsSectionHref,
} from '../utils/creationsSectionRoutes';

const CREATION_MENU_ITEM_PREFIX = 'creation-';

const creationMenuLabelKeys: Partial<Record<Asset, string>> = {
  [Asset.Place]: 'Label.Experiences',
  [Asset.ShareLink]: 'Heading.ShareLinks',
  [Asset.TShirt]: 'Label.AvatarItems',
  [Asset.Decal]: 'Label.DevelopmentItems',
  [Asset.Moments]: 'Label.Moments',
};

const DEVELOPMENT_ITEMS_MENU_KEY = `${CREATION_MENU_ITEM_PREFIX}${Asset.Decal}`;

export function useCreationsNavigation(): {
  activeItem: TMenuItem | undefined;
  activeKey: string;
  homeHref: string;
  isDevelopmentItemsActive: boolean;
  items: TMenuItem[];
} {
  const router = useRouter();
  const { translate } = useTranslation();
  const currentGroup = useCurrentGroup();
  const isMomentsTabEnabled = useMomentsGate();
  const { value: isAAREnabled } = useFlag(isAssetAccessRequestsEnabled);
  const groupId = readQueryValue(router.query.groupId);

  const items = useMemo<TMenuItem[]>(() => {
    return menuItems
      .filter((menuItem) => menuItem.type !== Asset.AssetPermissionRequests || isAAREnabled)
      .filter((menuItem) =>
        creationsMenuManager.isMenuItemEnabled(
          menuItem,
          currentGroup,
          undefined,
          undefined,
          isMomentsTabEnabled,
        ),
      )
      .map((menuItem) => {
        const labelKey = creationMenuLabelKeys[menuItem.type];
        return {
          key: `${CREATION_MENU_ITEM_PREFIX}${menuItem.type}`,
          label: labelKey ? translate(labelKey) : translate(menuItem.nameKey),
          // Each section is its own page. Avatar Items and Development Items open on their default
          // tab, so the landing URL does not have to be filled in after the fact.
          href: getCreationsSectionHref(getCreationsSectionForMenuItemType(menuItem.type), groupId),
        };
      });
  }, [currentGroup, groupId, isAAREnabled, isMomentsTabEnabled, translate]);

  const activeKey = useMemo(() => {
    const section = getCreationsSectionForPathname(router.pathname) ?? CreationsSection.Experiences;
    return `${CREATION_MENU_ITEM_PREFIX}${creationsSectionMenuItemTypes[section]}`;
  }, [router.pathname]);

  const activeItem = useMemo(
    () => items.find((item) => item.key === activeKey),
    [activeKey, items],
  );

  return {
    activeItem,
    activeKey,
    homeHref: getCreationsSectionHref(CreationsSection.Experiences, groupId),
    isDevelopmentItemsActive: activeKey === DEVELOPMENT_ITEMS_MENU_KEY,
    items,
  };
}

const CreationsIALeftNav: FunctionComponent = () => {
  const { translate } = useTranslation();
  const { activeKey, items } = useCreationsNavigation();

  return (
    <LeftNavigationMenuV2
      header={translate('Heading.Creations')}
      activeKey={activeKey}
      items={items}
    />
  );
};

export default CreationsIALeftNav;
