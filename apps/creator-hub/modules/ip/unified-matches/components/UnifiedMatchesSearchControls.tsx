import type { ReactNode } from 'react';
import { useCallback, useId, useMemo, useState } from 'react';
import type { IPContent, IPFamily } from '@rbx/client-rights/v1';
import {
  Button,
  Dropdown,
  IconButton,
  InputChip,
  Menu,
  MenuItem,
  VisuallyHidden,
} from '@rbx/foundation-ui';
import { useTranslation } from '@rbx/intl';
import { ReturnPolicy, Thumbnail2d, ThumbnailTypes } from '@rbx/thumbnails';
import { ENUM_GROUPS, getCategoryTLKey } from '../../rights/components/matches/SearchEnums';
import type { SearchSource, SearchType } from '../../rights/components/matches/SearchEnums';
import UnifiedMatchesFilterSheet from './UnifiedMatchesFilterSheet';
import UnifiedMatchesKeywordSelector from './UnifiedMatchesKeywordSelector';

interface UnifiedMatchesSearchControlsProps {
  source: SearchSource;
  viewControl: ReactNode;
  searchType: SearchType;
  ipFamilies: readonly IPFamily[];
  selectedIpFamilyId?: string;
  primaryKeywords: readonly IPContent[];
  secondaryKeywords: readonly IPContent[];
  currentPrimary?: IPContent;
  currentSecondary?: IPContent;
  currentImage?: IPContent;
  hasApprovedImages: boolean;
  category: string;
  onIpFamilyChange: (ipFamilyId: string) => void;
  onPrimaryChange: (keyword?: IPContent) => void;
  onSecondaryChange: (keyword?: IPContent) => void;
  onOpenImageSelector: () => void;
  onClearImage: () => void;
  onCategoryChange: (category: string) => void;
}

const UnifiedMatchesSearchControls = ({
  source,
  viewControl,
  searchType,
  ipFamilies,
  selectedIpFamilyId,
  primaryKeywords,
  secondaryKeywords,
  currentPrimary,
  currentSecondary,
  currentImage,
  hasApprovedImages,
  category,
  onIpFamilyChange,
  onPrimaryChange,
  onSecondaryChange,
  onOpenImageSelector,
  onClearImage,
  onCategoryChange,
}: UnifiedMatchesSearchControlsProps) => {
  const { translate, translateHTML } = useTranslation();
  const ipFamilyLabelId = useId();
  const [isFilterSheetOpen, setIsFilterSheetOpen] = useState(false);
  const categoryGroups = useMemo(
    () =>
      ENUM_GROUPS.filter(
        (group) => group.SearchSources.includes(source) && group.SearchTypes.includes(searchType),
      ),
    [searchType, source],
  );
  const canFilter =
    categoryGroups.some(({ enumOptions }) => enumOptions.length > 0) &&
    Boolean(currentPrimary ?? currentImage);
  const handleRemoveCategory = useCallback(() => {
    onCategoryChange('');
  }, [onCategoryChange]);
  const handleOpenFilterSheet = useCallback(() => {
    setIsFilterSheetOpen(true);
  }, []);

  const keywordSelectors = (
    <div className='flex shrink-0 items-center gap-small'>
      <div className='width-[184px] shrink-0'>
        <UnifiedMatchesKeywordSelector
          keywords={primaryKeywords}
          currentKeyword={currentPrimary}
          onChange={onPrimaryChange}
          placeholder={translate('Label.PrimaryKeyword')}
          disabled={!selectedIpFamilyId || primaryKeywords.length === 0}
        />
      </div>
      <div className='width-[184px] shrink-0'>
        <UnifiedMatchesKeywordSelector
          keywords={secondaryKeywords}
          currentKeyword={currentSecondary}
          onChange={onSecondaryChange}
          placeholder={translate('Label.SecondaryKeyword')}
          disabled={!currentPrimary || secondaryKeywords.length === 0}
        />
      </div>
    </div>
  );
  const imageSearching = (
    <div className='flex items-center gap-xsmall'>
      <Button
        type='button'
        variant='Standard'
        size='Medium'
        icon='icon-regular-image'
        isDisabled={!selectedIpFamilyId || !hasApprovedImages}
        onClick={onOpenImageSelector}>
        {translate('Action.SearchByImage')}
      </Button>
      {currentImage ? (
        <>
          <div
            className='relative size-[40px] shrink-0 clip radius-small'
            data-testid='unified-rights-selected-image'>
            <Thumbnail2d
              targetId={Number(currentImage.contentValue) || 0}
              type={ThumbnailTypes.assetThumbnail}
              alt={translate('Label.IpContentThumbnail')}
              returnPolicy={ReturnPolicy.PlaceHolder}
              skeletonVariant='square'
              containerClass='absolute inset-[0] size-full'
              imgClassName='block size-full [object-fit:cover]'
            />
          </div>
          <IconButton
            type='button'
            variant='Utility'
            size='Small'
            icon='icon-regular-x'
            iconColor='Default'
            ariaLabel={translate('Action.Clear')}
            onClick={onClearImage}
          />
        </>
      ) : null}
    </div>
  );

  return (
    <>
      <div
        className='flex width-full items-center gap-small padding-bottom-xxsmall [overflow-x:auto] [white-space:nowrap]'
        data-testid='unified-rights-search-controls'>
        <div className='width-[200px] shrink-0'>
          <VisuallyHidden id={ipFamilyLabelId}>{translate('Label.IpFamily')}</VisuallyHidden>
          <Dropdown
            className='width-full'
            size='Medium'
            placeholder={translate('Label.IpFamily')}
            value={selectedIpFamilyId}
            ariaLabelledBy={ipFamilyLabelId}
            isDisabled={ipFamilies.length === 0}
            onValueChange={onIpFamilyChange}>
            <Menu>
              {ipFamilies.map((ipFamily) => (
                <MenuItem key={ipFamily.id} value={ipFamily.id ?? ''} title={ipFamily.name ?? ''} />
              ))}
            </Menu>
          </Dropdown>
        </div>
        <span className='[display:contents]'>
          {translateHTML('Action.KeywordsOrImageSearch', null, {
            keywordSelectors,
            imageSearching,
          })}
        </span>
        <div className='margin-left-auto flex shrink-0 items-center gap-xsmall'>
          {category ? (
            <InputChip
              size='Large'
              className='radius-circle'
              text={translate(getCategoryTLKey(category))}
              removeLabel={translate('Action.Clear')}
              onRemove={handleRemoveCategory}
            />
          ) : null}
          <Button
            type='button'
            variant='Standard'
            size='Medium'
            icon='icon-regular-three-bars-horizontal-narrowing'
            isDisabled={!canFilter}
            onClick={handleOpenFilterSheet}>
            {translate('Label.FilterBy')}
          </Button>
          <span className='[display:contents]'>{viewControl}</span>
        </div>
      </div>
      <UnifiedMatchesFilterSheet
        isOpen={isFilterSheetOpen}
        groups={categoryGroups}
        category={category}
        onOpenChange={setIsFilterSheetOpen}
        onCategoryChange={onCategoryChange}
      />
    </>
  );
};

export default UnifiedMatchesSearchControls;
