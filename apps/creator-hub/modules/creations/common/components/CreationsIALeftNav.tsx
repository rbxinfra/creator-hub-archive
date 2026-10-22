import type { FunctionComponent } from 'react';
import { useMemo } from 'react';
import { useRouter } from 'next/router';
import { useFlag } from '@rbx/flags';
import { useTranslation } from '@rbx/intl';
import { isAssetAccessRequestsEnabled } from '@generated/flags/contentAccessAndInventory';
import { Asset } from '@modules/miscellaneous/common';
import { isValidEnumValue } from '@modules/miscellaneous/utils/enumUtils';
import { readQueryValue } from '@modules/miscellaneous/utils/queryToString';
import LeftNavigationMenuV2, {
  type TMenuItem,
} from '@modules/navigation/leftNavigation/components/LeftNavigationMenuV2';
import { useCurrentGroup } from '@modules/providers/groups/GroupsProvider';
import {
  AVATAR_ITEMS_ACTIVE_TAB,
  isRecentsActiveTab,
  isTaxonomyActiveTab,
  TAXONOMY_HOST_ASSET,
} from '../../avatarItem/utils/taxonomyRoutingUtils';
import { DevelopmentItemsAssetTypeFilter } from '../../contentManager/developmentItems/developmentItemsInventoryUtils';
import useTaxonomyDashboardGate from '../../home/hooks/useTaxonomyDashboardGate';
import menuItems from '../../menu/constants/MenuConstants';
import creationsMenuManager from '../../menu/implementations/CreationsMenuManager';
import useMomentsGate from '../../moments/hooks/useMomentsGate';

const CREATION_MENU_ITEM_PREFIX = 'creation-';

const creationMenuLabelKeys: Partial<Record<Asset, string>> = {
  [Asset.Place]: 'Label.Experiences',
  [Asset.ShareLink]: 'Heading.ShareLinks',
  [Asset.TShirt]: 'Label.AvatarItems',
  [Asset.Decal]: 'Label.DevelopmentItems',
  [Asset.Moments]: 'Label.Moments',
};

const parseActiveTabQueryParam = (value: string | string[] | undefined): Asset | undefined => {
  const raw = readQueryValue(value);
  return raw !== undefined && isValidEnumValue(Asset, raw) ? raw : undefined;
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
  const isTaxonomyEnabled = useTaxonomyDashboardGate();

  const creationHref = useMemo(
    () =>
      (activeTab?: Asset | string, filterIndex?: number, inventoryAssetTypes?: string): string => {
        const params = new URLSearchParams();
        const groupId = readQueryValue(router.query.groupId);

        if (groupId) {
          params.set('groupId', groupId);
        }
        if (activeTab) {
          params.set('activeTab', activeTab);
        }
        if (inventoryAssetTypes) {
          params.set('inventoryAssetTypes', inventoryAssetTypes);
        }
        if (filterIndex !== undefined) {
          params.set('filterIndex', String(filterIndex));
        }

        const queryString = params.toString();
        return queryString ? `/dashboard/creations?${queryString}` : '/dashboard/creations';
      },
    [router.query.groupId],
  );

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
        const isDevelopmentItems = menuItem.type === Asset.Decal;
        const activeTab = menuItem.submenuItems?.[0]?.type ?? menuItem.type;
        const labelKey = creationMenuLabelKeys[menuItem.type];
        const isAvatarItems = menuItem.type === Asset.TShirt;
        // Avatar Items opens straight into the category view when it is enabled, so the landing URL
        // does not have to be rewritten after the fact. Every other entry is left untouched.
        const avatarItemsActiveTab = isTaxonomyEnabled
          ? AVATAR_ITEMS_ACTIVE_TAB
          : Asset.AvatarLooks;
        return {
          key: `${CREATION_MENU_ITEM_PREFIX}${menuItem.type}`,
          label: labelKey ? translate(labelKey) : translate(menuItem.nameKey),
          href:
            menuItem.type === Asset.Place
              ? creationHref()
              : creationHref(
                  isAvatarItems ? avatarItemsActiveTab : activeTab,
                  isAvatarItems ? 0 : undefined,
                  isDevelopmentItems ? DevelopmentItemsAssetTypeFilter.All : undefined,
                ),
        };
      });
  }, [creationHref, currentGroup, isAAREnabled, isMomentsTabEnabled, isTaxonomyEnabled, translate]);

  const activeKey = useMemo(() => {
    const isHostedTab =
      isTaxonomyActiveTab(router.query.activeTab) || isRecentsActiveTab(router.query.activeTab);
    const activeMenuState = creationsMenuManager.getMenuState(
      isHostedTab ? TAXONOMY_HOST_ASSET : parseActiveTabQueryParam(router.query.activeTab),
      [],
    );
    return `${CREATION_MENU_ITEM_PREFIX}${activeMenuState.menuItem.type}`;
  }, [router.query.activeTab]);

  const activeItem = useMemo(
    () => items.find((item) => item.key === activeKey),
    [activeKey, items],
  );

  return {
    activeItem,
    activeKey,
    homeHref: creationHref(),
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
