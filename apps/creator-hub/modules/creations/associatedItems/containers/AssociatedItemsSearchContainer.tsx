import { useCallback, useMemo, useState } from 'react';
import type { RobloxCatalogApiCatalogSearchDetailedResponseItem } from '@rbx/client-catalog/v1';
import type { PageResponse } from '@rbx/core';
import { Key } from '@rbx/core';
import { IconButton, Link, TextInput } from '@rbx/foundation-ui';
import { useTranslation } from '@rbx/intl';
import catalogClient from '@modules/clients/catalog';
import marketplaceSalesApi from '@modules/clients/marketplacesales';
import { getResponseFromError } from '@modules/clients/utils';
import { Item, itemTypeToLearnMoreUrl } from '@modules/miscellaneous/common';
import { toast } from '@modules/monetization-shared/snackbar/actions';
import ItemGrid from '../../common/components/ItemGrid';
import ItemGridEmptyView from '../../common/components/ItemGridEmptyView/ItemGridEmptyView';
import ItemCardContainer from '../../common/containers/ItemCardContainer';
import ItemGridContainer from '../../common/containers/ItemGridContainer';
import UniverseProductConfigurationError from '../../common/enums/UniverseProductConfigurationErrorCode';
import UniverseProductConfigurationStatus from '../../common/enums/UniverseProductConfigurationStatus';
import type { AssociatedItemsGridPagingParameters } from '../../common/interfaces/AssociatedItemsGridPagingParameters';
import type CreationData from '../../common/interfaces/CreationData';
import creationsMenuManager from '../../menu/implementations/CreationsMenuManager';

export interface AssociatedItemsSearchContainerProps {
  hasData: boolean;
  universeId: number;
  pagingParameters: AssociatedItemsGridPagingParameters;
  itemType: Item;
  loadAssociatedItems: (
    pagingParameters: AssociatedItemsGridPagingParameters,
  ) => Promise<PageResponse<CreationData>>;
  onLoad: (data: CreationData[]) => void;
}

const AssociatedItemsSearchContainer = ({
  hasData,
  universeId,
  pagingParameters,
  itemType,
  loadAssociatedItems,
  onLoad,
}: AssociatedItemsSearchContainerProps) => {
  const { translate, translateHTML } = useTranslation();
  const [searchBoxValue, setSearchBoxValue] = useState<string>('');
  const [searchResultItem, setSearchResultItem] = useState<CreationData | undefined>();
  const [errorState, setErrorState] = useState<UniverseProductConfigurationError | undefined>();
  const [isLoading, setIsLoading] = useState(false);

  const isSearching = searchBoxValue.trim() !== '';

  const onEnabledItemsLoad = useCallback(
    (data: CreationData[]) => {
      onLoad(data);
      if (data.length === 0) {
        setErrorState(UniverseProductConfigurationError.NoItemsEnabled);
      } else {
        setErrorState(undefined);
      }
    },
    [onLoad],
  );

  const handleSearch = useCallback(
    async (value: string) => {
      setIsLoading(true);
      const assetIdToSearch = +value;

      let item: RobloxCatalogApiCatalogSearchDetailedResponseItem;
      try {
        const { data } = await catalogClient.getAssetDetails(assetIdToSearch);

        if (data?.length !== 1 || !data[0].collectibleItemId) {
          // oxlint-disable-next-line typescript/only-throw-error -- Response sentinel is caught locally and read via getResponseFromError
          throw new Response(undefined, { status: 406 });
        }
        [item] = data;
      } catch (error) {
        const response = getResponseFromError(error);
        if (response?.status === 406) {
          // not acceptable
          setErrorState(UniverseProductConfigurationError.InvalidTargetId);
        } else {
          setErrorState(UniverseProductConfigurationError.Unknown);
        }
        setSearchResultItem(undefined);
        setIsLoading(false);
        return;
      }

      try {
        const { _configuration: universeProductConfig } =
          await marketplaceSalesApi.getUniverseProductConfiguration(universeId, assetIdToSearch);
        setSearchResultItem({
          itemType: Item.CatalogAsset,
          collectibleItemId: universeProductConfig?.collectibleItemId ?? undefined,
          collectibleProductId: universeProductConfig?.collectibleProductId ?? undefined,
          assetId: item.id,
          name: item.name,
          price: item.price,
          creatorName: item.creatorName,
          universeProductConfigEnabled:
            universeProductConfig?.status === UniverseProductConfigurationStatus.Enabled,
          isLimited2: false,
          isSellable: true,
          isClickable: false,
        });
        setErrorState(undefined);
        setIsLoading(false);
      } catch (error) {
        const response = getResponseFromError(error);
        if (response?.status === 400) {
          // Invalid target Id.
          setErrorState(UniverseProductConfigurationError.InvalidTargetId);
        } else if (response?.status === 412) {
          // Mismatch product and experience configurations.
          setErrorState(UniverseProductConfigurationError.ConfigMismatch);
        } else {
          setErrorState(UniverseProductConfigurationError.Unknown);
        }
        setSearchResultItem(undefined);
        setIsLoading(false);
      }
    },
    [universeId],
  );

  const searchBoxValueChanged = useCallback((event: React.ChangeEvent<HTMLInputElement>) => {
    setSearchBoxValue(event.target.value);
  }, []);

  const clearSearch = useCallback(() => {
    setSearchBoxValue('');
    setSearchResultItem(undefined);
  }, []);

  const searchBoxKeyDown = useCallback(
    (event: React.KeyboardEvent<HTMLInputElement>) => {
      // oxlint-disable-next-line typescript/no-unsafe-enum-comparison -- DOM KeyboardEvent.key is a string; Key.Enter is a string-enum member
      if (event.key === Key.Enter) {
        void handleSearch(searchBoxValue);
      }
    },
    [handleSearch, searchBoxValue],
  );

  const toggleEnableItem = useCallback(
    async (item: CreationData, enable: boolean) => {
      try {
        await marketplaceSalesApi.updateUniverseProductConfiguration(
          universeId,
          +(item.assetId ?? 0),
          enable
            ? UniverseProductConfigurationStatus.Enabled
            : UniverseProductConfigurationStatus.Disabled,
          item.collectibleItemId ?? '',
          item.collectibleProductId ?? '',
        );
        toast({
          title: translate(enable ? 'Message.ItemSaleEnabled' : 'Message.ItemSaleDisabled'),
          icon: 'icon-regular-circle-check',
        });
        if (isSearching) {
          void handleSearch((item.assetId ?? '').toString());
        }
        return true;
      } catch (error) {
        const response = getResponseFromError(error);
        toast({
          title: translate(response?.status === 412 ? 'Error.ItemConfigMismatch' : 'Error.Unknown'),
          icon: 'icon-regular-triangle-exclamation',
        });
        return false;
      }
    },
    [isSearching, universeId, translate, handleSearch],
  );

  const itemsEnabledSection = useMemo(() => {
    return (
      <ItemGridContainer
        pagingParameters={pagingParameters}
        loadItems={loadAssociatedItems}
        getItemKey={(item) => item.assetId ?? 0}
        GridItemComponent={ItemCardContainer}
        errorMessage={translate('Message.LoadItemsError', {
          itemType: translate(creationsMenuManager.getItemFullNameKey(itemType)),
        })}
        onLoad={onEnabledItemsLoad}
        emptyMessage={null}
        toggleEnableItem={toggleEnableItem}
      />
    );
  }, [
    pagingParameters,
    loadAssociatedItems,
    translate,
    itemType,
    onEnabledItemsLoad,
    toggleEnableItem,
  ]);

  const emptyStateGrid = useMemo(() => {
    let itemDescription;
    let emptyMessageKey;
    // oxlint-disable-next-line typescript/switch-exhaustiveness-check -- default branch handles Unknown and the undefined initial state
    switch (errorState) {
      case UniverseProductConfigurationError.NoItemsEnabled:
        emptyMessageKey = 'Message.EmptyMessageForEnabledItems';
        itemDescription = translateHTML('Message.EmptyMessageForEnabledItemsWithLink', [
          {
            opening: 'LinkStart',
            closing: 'LinkEnd',
            content(chunks) {
              return (
                <Link
                  href={itemTypeToLearnMoreUrl[itemType]}
                  target='_blank'
                  variant='Inline'
                  underline='always'
                  isExternal={false}>
                  {chunks}
                </Link>
              );
            },
          },
        ]);
        break;
      case UniverseProductConfigurationError.InvalidTargetId:
        emptyMessageKey = 'Message.ItemNotFound';
        itemDescription = translate('Message.SearchMessagesInvalidItem');
        break;
      case UniverseProductConfigurationError.ConfigMismatch:
        emptyMessageKey = 'Message.ItemNotFound';
        itemDescription = translateHTML('Message.EmptyMessageForSearch', [
          {
            opening: 'LinkStart',
            closing: 'LinkEnd',
            content(chunks) {
              return (
                <Link
                  href={itemTypeToLearnMoreUrl[itemType]}
                  target='_blank'
                  variant='Inline'
                  underline='always'
                  isExternal={false}>
                  {chunks}
                </Link>
              );
            },
          },
        ]);
        break;
      default:
        emptyMessageKey = 'Error.Unknown';
        itemDescription = '';
    }

    return (
      <ItemGridEmptyView
        emptyMessage={translate(emptyMessageKey)}
        itemDescription={itemDescription}
      />
    );
  }, [itemType, errorState, translate, translateHTML]);

  return (
    <div className='flex [flex-wrap:wrap]'>
      <div className='width-full medium:[max-width:calc(5/12*100%)] margin-top-[32px] margin-bottom-[16px]'>
        <TextInput
          id='associated-items-search'
          label={translate('Label.SearchMarketplace')}
          value={searchBoxValue}
          onChange={searchBoxValueChanged}
          onKeyDown={searchBoxKeyDown}
          size='Large'
          className='width-full'
          leadingIconName='icon-regular-magnifying-glass'
          data-testid='searchAssetTextField'
          trailingIconNode={
            isSearching ? (
              <IconButton
                icon='icon-regular-x'
                ariaLabel={translate('Action.Close')}
                variant='Utility'
                size='Small'
                onClick={clearSearch}
              />
            ) : undefined
          }
        />
      </div>
      {searchResultItem && (
        <div className='width-full'>
          <ItemGrid
            data={[searchResultItem]}
            getItemKey={(item) => item.assetId ?? 0}
            GridItemComponent={ItemCardContainer}
            removeItemAtIndex={() => null}
            updateItemAtIndex={() => null}
            isLoading={isLoading}
            emptyMessage={null}
            toggleEnableItem={toggleEnableItem}
          />
        </div>
      )}
      {!isSearching && hasData && (
        <div className='width-full'>
          <div data-testid='itemsEnabledHeader' className='text-heading-small'>
            {translate('Heading.ItemsEnabled')}
          </div>
        </div>
      )}
      {/* ItemGridContainer renders the grid and pagination as siblings; this nested wrapper
      reuses the parent's wrapping flex layout so they lay out as before. */}
      {!isSearching && (
        <div className='flex [flex-wrap:wrap] width-full'>{itemsEnabledSection}</div>
      )}
      {errorState && <div className='width-full'>{emptyStateGrid}</div>}
    </div>
  );
};

export default AssociatedItemsSearchContainer;
