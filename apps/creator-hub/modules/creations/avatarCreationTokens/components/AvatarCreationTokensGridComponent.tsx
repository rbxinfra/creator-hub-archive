import type { FunctionComponent } from 'react';
import React, { useMemo, useCallback } from 'react';
import { useRouter } from 'next/router';
import type { PageResponse } from '@rbx/core';
import { Button, Dropdown, Link, Menu, MenuItem } from '@rbx/foundation-ui';
import { useTranslation, withTranslation } from '@rbx/intl';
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

  const emptyState = useMemo(() => {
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

  const itemTypeMenuItems = useMemo(
    () =>
      Array.from(enabledItemTypes).map((key) => (
        <MenuItem
          key={String(key)}
          value={String(key)}
          title={translate(enabledItemTypesMetadata[key].displayName)}
        />
      )),
    [enabledItemTypes, enabledItemTypesMetadata, translate],
  );

  const selectItemTypeDropdown = useMemo(() => {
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
  }, [itemType, itemTypeMenuItems, onItemTypeChange, translate]);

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
