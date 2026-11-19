import type { FunctionComponent } from 'react';
import React, { useEffect, useMemo, useCallback } from 'react';
import { useRouter } from 'next/router';
import type { PageResponse } from '@rbx/core';
import { useFlag } from '@rbx/flags';
import { Button, Chip, Dropdown, Link, Menu, MenuItem } from '@rbx/foundation-ui';
import { useTranslation, withTranslation } from '@rbx/intl';
import { enableAvatarCreationTokenCategories } from '@generated/flags/avatarMarketplace';
import {
  Asset,
  Item,
  itemTypeToCreatePath,
  itemTypeToLearnMoreUrl,
} from '@modules/miscellaneous/common';
import EmptyState from '@modules/miscellaneous/components/EmptyState/EmptyState';
import { TranslationNamespace } from '@modules/miscellaneous/localization';
import { useCurrentGame } from '@modules/providers/game/GameProvider';
import type { BundleType } from '../../avatarItem/constants/avatarItemConstants';
import ItemCardContainer from '../../common/containers/ItemCardContainer';
import ItemGridContainer from '../../common/containers/ItemGridContainer';
import useEnabledIecItemTypes from '../../common/hooks/useEnabledIecItemTypes';
import type CreationData from '../../common/interfaces/CreationData';
import creationsMenuManager from '../../menu/implementations/CreationsMenuManager';
import type { TTokenCategory } from '../constants/AvatarCreationTokenConstants';
import { TokenCategories } from '../constants/AvatarCreationTokenConstants';

export interface AvatarCreationTokensGridComponentProps {
  tokens: PageResponse<CreationData>;
  setItemType: (newItemType: Asset | BundleType) => void;
  itemType: Asset | BundleType;
  setIsAssetType: (newIsAssetType: boolean) => void;
}

const AvatarCreationTokensGridComponent: FunctionComponent<
  React.PropsWithChildren<AvatarCreationTokensGridComponentProps>
> = ({ tokens, setItemType, itemType, setIsAssetType }) => {
  const { translate, translateHTML } = useTranslation();
  const { gameDetails } = useCurrentGame();
  const router = useRouter();
  const { enabledItemTypes, enabledItemTypesMetadata } = useEnabledIecItemTypes();
  const { value: tokenCategoriesFlagValue } = useFlag(enableAvatarCreationTokenCategories);
  const isTokenCategoriesEnabled = tokenCategoriesFlagValue ?? false;

  const enabledItemTypeSet = useMemo(
    () => new Set<Asset | BundleType>(enabledItemTypes),
    [enabledItemTypes],
  );

  const enabledCategories = useMemo(
    () =>
      TokenCategories.map((category) => ({
        ...category,
        subtypes: category.subtypes.filter((subtype) => enabledItemTypeSet.has(subtype)),
      })).filter((category) => category.subtypes.length > 0),
    [enabledItemTypeSet],
  );

  const activeCategory = useMemo(
    () =>
      enabledCategories.find((category) => category.subtypes.includes(itemType)) ??
      enabledCategories[0],
    [enabledCategories, itemType],
  );

  const selectCategory = useCallback(
    (category: TTokenCategory) => {
      const [firstSubtype] = category.subtypes;
      setItemType(firstSubtype);
      setIsAssetType(typeof firstSubtype === 'string');
    },
    [setIsAssetType, setItemType],
  );

  const onCategoryChange = useCallback(
    (category: TTokenCategory, isChecked: boolean) => {
      // Re-checking the active chip would discard a subtype picked from the
      // dropdown and refetch the same list.
      if (!isChecked || category.key === activeCategory?.key) {
        return;
      }
      selectCategory(category);
    },
    [activeCategory?.key, selectCategory],
  );

  /**
   * The page mounts with a default item type the creator may not have enabled,
   * which would leave the highlighted chip describing a different item type
   * than the grid is filtered by.
   */
  useEffect(() => {
    if (!isTokenCategoriesEnabled || activeCategory === undefined) {
      return;
    }
    if (activeCategory.subtypes.includes(itemType)) {
      return;
    }
    selectCategory(activeCategory);
  }, [activeCategory, isTokenCategoriesEnabled, itemType, selectCategory]);

  const onItemTypeChange = useCallback(
    (value: string) => {
      let parsedType = value;

      // Tshirt is returned from the BE as TshirtAccessory, but we need to use TShirtAccessory
      if (parsedType === 'TshirtAccessory') {
        parsedType = 'TShirtAccessory';
      }

      // oxlint-disable-next-line typescript/no-unsafe-type-assertion -- assertion only for Object.values membership check; result is the source of truth
      const isAssetType = Object.values(Asset).includes(parsedType as Asset);
      // oxlint-disable-next-line typescript/no-unsafe-type-assertion -- guarded by `isAssetType` and `Number(...)` coercion
      const newItemType = isAssetType ? (parsedType as Asset) : Number(parsedType);
      setItemType(newItemType);
      setIsAssetType(isAssetType);
    },
    [setIsAssetType, setItemType],
  );

  const handleCreateButtonClick = useCallback(() => {
    // oxlint-disable-next-line typescript/no-floating-promises -- preserve master form
    router.push(
      `/dashboard/creations/experiences/${gameDetails?.id}/${itemTypeToCreatePath[Item.AvatarCreationToken]}`,
    );
  }, [gameDetails?.id, router]);

  const emptyStateGridDescription = useMemo(() => {
    const messageKey = 'Message.AvatarCreationTokensEmptyMessagesWithLink';

    return translateHTML(
      messageKey,
      [
        {
          opening: 'LinkStart',
          closing: 'LinkEnd',
          content(chunks) {
            return (
              <Link
                href={itemTypeToLearnMoreUrl[Item.AvatarCreationToken]}
                target='_blank'
                variant='Inline'
                underline='always'
                isExternal={false}>
                {chunks}
              </Link>
            );
          },
        },
      ],
      {
        itemType: translate(creationsMenuManager.getItemFullNameKey(Item.AvatarCreationToken)),
      },
    );
  }, [translate, translateHTML]);

  const emptyState: React.ReactElement = useMemo(() => {
    return (
      <EmptyState
        title={translate('Message.NoTokens')}
        description={emptyStateGridDescription}
        size='small'
        illustration='tokens'>
        <Button
          data-testid='createAssociatedItemsButton'
          variant='Emphasis'
          size='Large'
          onClick={handleCreateButtonClick}>
          {translate('Button.CreateNewItem', {
            itemType: translate('Label.Token'),
          })}
        </Button>
      </EmptyState>
    );
  }, [emptyStateGridDescription, handleCreateButtonClick, translate]);

  const selectableItemTypes = useMemo(
    () =>
      isTokenCategoriesEnabled ? (activeCategory?.subtypes ?? []) : Array.from(enabledItemTypes),
    [activeCategory, enabledItemTypes, isTokenCategoriesEnabled],
  );

  const itemTypeMenuItems = useMemo(
    () =>
      selectableItemTypes.map((key) => (
        <MenuItem
          key={String(key)}
          value={String(key)}
          title={translate(enabledItemTypesMetadata[key].displayName)}
        />
      )),
    [enabledItemTypesMetadata, selectableItemTypes, translate],
  );

  const categoryChips: React.ReactElement | null = useMemo(() => {
    if (!isTokenCategoriesEnabled) {
      return null;
    }
    return (
      <div
        className='flex wrap gap-small margin-top-small margin-bottom-medium'
        role='tablist'
        data-testid='tokenCategorySelector'>
        {enabledCategories.map((category) => (
          <Chip
            key={category.key}
            text={translate(category.nameKey)}
            size='Medium'
            isChecked={activeCategory?.key === category.key}
            onCheckedChange={(isChecked) => onCategoryChange(category, isChecked)}
            role='tab'
            aria-selected={activeCategory?.key === category.key}
          />
        ))}
      </div>
    );
  }, [activeCategory, enabledCategories, isTokenCategoriesEnabled, onCategoryChange, translate]);

  const selectItemTypeDropdown: React.ReactElement | null = useMemo(() => {
    if (isTokenCategoriesEnabled && selectableItemTypes.length <= 1) {
      return null;
    }
    return (
      <div data-testid='itemTypeSelector'>
        <Dropdown
          label={translate('Label.SelectTokenType')}
          placeholder={translate('Label.SelectTokenType')}
          size='Large'
          className='width-[220px] margin-top-small margin-right-[8px] margin-bottom-[16px]'
          value={String(itemType)}
          onValueChange={onItemTypeChange}>
          <Menu>{itemTypeMenuItems}</Menu>
        </Dropdown>
      </div>
    );
  }, [
    isTokenCategoriesEnabled,
    itemType,
    itemTypeMenuItems,
    onItemTypeChange,
    selectableItemTypes.length,
    translate,
  ]);

  return (
    <div className='flex flex-col width-full'>
      <Button
        data-testid='createAssociatedItemsButton'
        variant='Emphasis'
        size='Large'
        onClick={handleCreateButtonClick}
        className='margin-top-small margin-bottom-[30px] width-fit'>
        {translate('Button.CreateNewItem', {
          itemType: translate('Label.Token'),
        })}
      </Button>
      {categoryChips}
      <div className='text-heading-medium'>{translate('Label.Tokens')}</div>
      {selectItemTypeDropdown}
      {tokens.items.length === 0 ? (
        emptyState
      ) : (
        <ItemGridContainer
          pagingParameters={{}}
          loadItems={() => Promise.resolve(tokens)}
          getItemKey={(item) => item.assetId ?? 0}
          GridItemComponent={ItemCardContainer}
          errorMessage={translate('Message.LoadItemsError', { itemType: Item.AvatarCreationToken })}
          emptyMessage={emptyState}
          onLoad={undefined}
          useWideIcons={false}
        />
      )}
    </div>
  );
};

export default withTranslation(AvatarCreationTokensGridComponent, [
  TranslationNamespace.Creations,
  TranslationNamespace.AssetTypes,
  // `ConfigureItem` is loaded AFTER `AssetTypes` so that, per the
  // `Object.assign(...)` merge in `withTranslation`, its values win for any
  // shared keys. This makes the IEC item-type dropdown resolve
  // `Label.EyebrowAccessory` etc. to the verbose form ("Eyebrow Accessory")
  // used by the Configure form, while `AssetTypes` still provides labels for
  // non-IEC asset/bundle types (e.g. `Label.Hat`, `Label.Body`).
  TranslationNamespace.ConfigureItem,
]);
