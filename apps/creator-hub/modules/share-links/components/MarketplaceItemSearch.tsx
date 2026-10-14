import type { FunctionComponent } from 'react';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Autocomplete, AutocompleteOption, ProgressCircle } from '@rbx/foundation-ui';
import { useTranslation, withTranslation } from '@rbx/intl';
import {
  AssetThumbnailSize,
  BundleThumbnailSize,
  ReturnPolicy,
  Thumbnail2d,
  ThumbnailTypes,
} from '@rbx/thumbnails';
import { TranslationNamespace } from '@modules/miscellaneous/localization';
import { getCreatorLinkItemKey } from '../hooks/useCreatorLinkItemNames';
import useMarketplaceItemIdLookup from '../hooks/useMarketplaceItemIdLookup';
import type { TMarketplaceItem } from '../hooks/useMarketplaceItemSearch';
import useMarketplaceItemSearch from '../hooks/useMarketplaceItemSearch';

const POSITIVE_INTEGER_PATTERN = /^[1-9][0-9]*$/;

const getItemValue = (item: TMarketplaceItem) =>
  getCreatorLinkItemKey(item.targetType, item.targetId);

const ItemThumbnail: FunctionComponent<{ item: TMarketplaceItem }> = ({ item }) => {
  const isBundle = item.targetType === 'bundle';
  return (
    // A fixed box, so the option row can't stretch the image (as in LicensePicker).
    <div className='relative size-800 radius-small clip shrink-0'>
      <Thumbnail2d
        includeBackground
        type={isBundle ? ThumbnailTypes.bundleThumbnail : ThumbnailTypes.assetThumbnail}
        targetId={Number(item.targetId)}
        // eslint-disable-next-line no-underscore-dangle -- Swagger generated enum has underscore
        size={isBundle ? BundleThumbnailSize._150x150 : AssetThumbnailSize._150x150}
        returnPolicy={ReturnPolicy.PlaceHolder}
        alt={item.name ?? ''}
        containerClass='[position:static] size-full'
        imgClassName='size-full [object-fit:cover]'
      />
    </div>
  );
};

type TMarketplaceItemSearchProps = {
  value?: TMarketplaceItem;
  onChange: (item: TMarketplaceItem | undefined) => void;
  label?: string;
  placeholder?: string;
  isRequired?: boolean;
  size?: 'Small' | 'Medium' | 'Large';
  className?: string;
  /** Keeps the pick until another item is picked or the text is cleared, as a filter does. */
  keepsValueWhileEditing?: boolean;
};

const MarketplaceItemSearch: FunctionComponent<TMarketplaceItemSearchProps> = ({
  value,
  onChange,
  label,
  placeholder,
  isRequired,
  size = 'Large',
  className,
  keepsValueWhileEditing = false,
}) => {
  const { translate } = useTranslation();
  // Undefined while not searching, so the field shows the picked item.
  const [searchText, setSearchText] = useState<string>();
  const [isTouched, setIsTouched] = useState(false);

  const searchInput = searchText ?? '';
  const isIdInput = POSITIVE_INTEGER_PATTERN.test(searchInput.trim());
  const searchKeyword = isIdInput ? '' : searchInput;
  const {
    data: results,
    isFetching,
    isDebouncing,
    error,
  } = useMarketplaceItemSearch(searchKeyword);
  const idLookup = useMarketplaceItemIdLookup(isIdInput ? searchInput.trim() : undefined);

  const options = useMemo(
    () => (isIdInput ? idLookup.items : (results ?? [])),
    [idLookup.items, isIdInput, results],
  );

  const selectedText = value ? (value.name ?? value.targetId) : '';

  // Editing the picked item's text means it's no longer the pick.
  const onInputValueChange = useCallback(
    (text: string) => {
      setSearchText(text);
      const isPickEdited = keepsValueWhileEditing ? text.trim() === '' : text !== selectedText;
      if (value && isPickEdited) {
        onChange(undefined);
      }
    },
    [keepsValueWhileEditing, onChange, selectedText, value],
  );

  const onBlur = useCallback(() => {
    setIsTouched(true);
    if (keepsValueWhileEditing) {
      setSearchText(undefined);
    }
  }, [keepsValueWhileEditing]);

  // Every option shown so far, so a pick still resolves if the options change under the click (e.g.
  // when leaving the field restores the picked item's text).
  const shownItemsRef = useRef(new Map<string, TMarketplaceItem>());
  useEffect(() => {
    options.forEach((option) => shownItemsRef.current.set(getItemValue(option), option));
  }, [options]);

  const onValueChange = useCallback(
    (selected: string | undefined) => {
      const item =
        options.find((option) => getItemValue(option) === selected) ??
        (selected === undefined ? undefined : shownItemsRef.current.get(selected));
      // Picking also sets the input to the option's value, which isn't a search.
      setSearchText(undefined);
      onChange(item);
    },
    [onChange, options],
  );

  const typeLabel = (item: TMarketplaceItem) =>
    item.targetType === 'bundle'
      ? translate('Label.TargetTypeBundle')
      : translate('Label.TargetTypeAsset');

  const isLoading = isIdInput ? idLookup.isLoading : isDebouncing || isFetching;

  let emptyState: string;
  if (isIdInput ? idLookup.isError : error) {
    emptyState = translate('Label.SomethingWentWrong');
  } else if (isLoading) {
    emptyState = translate('Label.Loading');
  } else {
    emptyState = translate('Error.ItemNotFound');
  }

  return (
    <Autocomplete
      className={className}
      size={size}
      label={label}
      placeholder={placeholder}
      isRequired={isRequired}
      leadingIconName='icon-regular-magnifying-glass'
      aria-label={label ?? placeholder}
      value={value ? getItemValue(value) : ''}
      inputValue={searchText ?? selectedText}
      onInputValueChange={onInputValueChange}
      onBlur={onBlur}
      onValueChange={onValueChange}
      error={isRequired && isTouched && !value ? translate('Error.ChooseItem') : undefined}
      emptyState={emptyState}>
      {isLoading && options.length === 0 ? (
        <div className='flex justify-center padding-medium'>
          <ProgressCircle
            variant='Indeterminate'
            size='Small'
            ariaLabel={translate('Label.Loading')}
          />
        </div>
      ) : (
        options.map((item) => (
          <AutocompleteOption
            key={getItemValue(item)}
            value={getItemValue(item)}
            title={item.name ?? item.targetId}
            description={translate('Label.ItemTypeAndId', {
              itemType: typeLabel(item),
              itemId: item.targetId,
            })}
            leading={<ItemThumbnail item={item} />}
          />
        ))
      )}
    </Autocomplete>
  );
};

export default withTranslation(MarketplaceItemSearch, [
  TranslationNamespace.ShareLinksManagement,
  TranslationNamespace.Controls,
]);
