import type { FunctionComponent } from 'react';
import React, { useMemo, useCallback } from 'react';
import type { PageResponse } from '@rbx/core';
import { SortOrder } from '@rbx/core';
import { Dropdown, Menu } from '@rbx/foundation-ui';
import { useTranslation, withTranslation } from '@rbx/intl';
import { Item } from '@modules/miscellaneous/common';
import { TranslationNamespace } from '@modules/miscellaneous/localization';
import ItemCardContainer from '../../common/containers/ItemCardContainer';
import ItemGridContainer from '../../common/containers/ItemGridContainer';
import type { AssociatedItemsGridPagingParameters } from '../../common/interfaces/AssociatedItemsGridPagingParameters';
import type CreationData from '../../common/interfaces/CreationData';
import getAvatarCreations from '../utils/loadAvatarCreationUtils';

export interface AvatarCreationsGridComponentProps {
  currToken: string | undefined;
  tokenMenuItems: React.JSX.Element[];
  setCurrToken: (newToken: string) => void;
  universeId: number | undefined;
}

function getKey(item: CreationData) {
  return item.itemType === Item.Bundle ? `Bundle:${item.bundleId}` : `Asset:${item.assetId}`;
}

const AvatarCreationsGridComponent: FunctionComponent<AvatarCreationsGridComponentProps> = ({
  currToken,
  tokenMenuItems,
  setCurrToken,
  universeId,
}) => {
  const { translate } = useTranslation();
  const sortOrder = SortOrder.Desc;

  const pagingParameters = useMemo<AssociatedItemsGridPagingParameters>(
    // universeId is not used by getAvatarCreations (it pages by token + cursor); it only needs to
    // satisfy the AssociatedItemsGridPagingParameters shape ItemGridContainer is generic over.
    () => ({ itemType: Item.Bundle, universeId: universeId ?? 0, sortOrder }),
    [sortOrder, universeId],
  );

  const loadAvatarCreations = useCallback(
    (parameters: AssociatedItemsGridPagingParameters): Promise<PageResponse<CreationData>> =>
      getAvatarCreations(currToken, parameters),
    [currToken],
  );

  const onTokenChange = useCallback(
    (newToken: string) => {
      setCurrToken(newToken);
    },
    [setCurrToken],
  );

  const selectTokenDropdown: React.ReactElement = useMemo(() => {
    return (
      <div data-testid='tokenSelector'>
        <Dropdown
          label={translate('Label.SelectToken')}
          placeholder={translate('Label.SelectToken')}
          size='Large'
          className='width-[220px]'
          value={currToken}
          onValueChange={onTokenChange}>
          <Menu>{tokenMenuItems}</Menu>
        </Dropdown>
      </div>
    );
  }, [currToken, onTokenChange, tokenMenuItems, translate]);

  const avatarCreationsHeaderAndTokenDropdown = useMemo(() => {
    return (
      <div className='flex flex-col'>
        <div className='text-heading-medium'>{translate('Label.AvatarCreations')}</div>
        <br />
        {selectTokenDropdown}
      </div>
    );
  }, [selectTokenDropdown, translate]);

  const emptyState = useMemo(() => {
    return <div />;
  }, []);

  if (tokenMenuItems.length === 0) {
    return emptyState;
  }

  if (!currToken) {
    return (
      <div className='flex flex-col width-full gap-large margin-top-[10px]'>
        <div>{avatarCreationsHeaderAndTokenDropdown}</div>
      </div>
    );
  }

  return (
    <div className='flex flex-col width-full gap-large margin-top-[10px]'>
      <div>{avatarCreationsHeaderAndTokenDropdown}</div>
      <div>
        <ItemGridContainer
          pagingParameters={pagingParameters}
          loadItems={loadAvatarCreations}
          getItemKey={(item) => getKey(item)}
          GridItemComponent={ItemCardContainer}
          errorMessage={translate('Message.LoadItemsError', { itemType: Item.Bundle })}
          emptyMessage={emptyState}
          onLoad={undefined}
          useWideIcons={false}
        />
      </div>
    </div>
  );
};

export default withTranslation(AvatarCreationsGridComponent, [TranslationNamespace.Creations]);
