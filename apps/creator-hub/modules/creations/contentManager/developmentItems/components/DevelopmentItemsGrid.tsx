import type { FunctionComponent, MouseEvent } from 'react';
import { memo, useCallback, useState } from 'react';
import { getInternationalizedFormattedDate } from '@rbx/core';
import type { CreatorInventoryAssetType } from '@modules/clients/creatorInventory';
import { useVisibleImpression } from '@modules/licenses/hooks/useVisibleImpression';
import {
  logDevelopmentItemClick,
  logDevelopmentItemImpression,
} from '../developmentItemsAnalytics';
import {
  hasDevelopmentItemThumbnail,
  type DevelopmentItemsInventoryItem,
} from '../developmentItemsInventoryUtils';
import type { DevelopmentItemToolboxIds } from '../useDevelopmentItemToolboxIds';
import DevelopmentItemActionsMenu, {
  type DevelopmentItemArchiveStateChangeHandler,
} from './DevelopmentItemActionsMenu';
import DevelopmentItemContextMenu from './DevelopmentItemContextMenu';
import type { DevelopmentItemContextMenuPosition } from './DevelopmentItemContextMenu';
import DevelopmentItemPackageBadge from './DevelopmentItemPackageBadge';
import DevelopmentItemVersionLabel from './DevelopmentItemVersionLabel';
import type { DevelopmentItemVersionLabels } from './DevelopmentItemVersionLabel';

export type DevelopmentItemsGridProps = {
  archivableAssetIds: ReadonlySet<number>;
  /** Shows each item's asset type with these translated labels. Omitted hides the asset type. */
  getAssetTypeLabel?: (assetType: CreatorInventoryAssetType | undefined) => string;
  getAssetDetailsUrl: (item: DevelopmentItemsInventoryItem) => string;
  getConfigureAssetUrl: (item: DevelopmentItemsInventoryItem) => string;
  /** Returns undefined for an item the user can't open, which renders without a link. */
  getItemUrl: (item: DevelopmentItemsInventoryItem) => string | undefined;
  items: readonly DevelopmentItemsInventoryItem[];
  onArchiveStateChange: DevelopmentItemArchiveStateChangeHandler;
  onSelectItem: (item: DevelopmentItemsInventoryItem) => void;
  packageLabel: string;
  pageNumber: number;
  pageSize: number;
  thumbnailUrls: ReadonlyMap<number, string>;
  toolboxIdsByAssetId: ReadonlyMap<number, DevelopmentItemToolboxIds>;
  /** Shows each item's version and draft state after its asset type. Omitted hides them. */
  versionLabels?: DevelopmentItemVersionLabels;
};

type DevelopmentItemsGridItemProps = {
  getAssetTypeLabel?: (assetType: CreatorInventoryAssetType | undefined) => string;
  getAssetDetailsUrl: (item: DevelopmentItemsInventoryItem) => string;
  getConfigureAssetUrl: (item: DevelopmentItemsInventoryItem) => string;
  getItemUrl: (item: DevelopmentItemsInventoryItem) => string | undefined;
  isArchivable: boolean;
  item: DevelopmentItemsInventoryItem;
  onArchiveStateChange: DevelopmentItemArchiveStateChangeHandler;
  onSelectItem: (item: DevelopmentItemsInventoryItem) => void;
  packageLabel: string;
  pageNumber: number;
  pageSize: number;
  position: number;
  thumbnailUrl?: string;
  toolboxIds?: DevelopmentItemToolboxIds;
  versionLabels?: DevelopmentItemVersionLabels;
};

const DevelopmentItemsGridItem: FunctionComponent<DevelopmentItemsGridItemProps> = memo(
  ({
    getAssetTypeLabel,
    getAssetDetailsUrl,
    getConfigureAssetUrl,
    getItemUrl,
    isArchivable,
    item,
    onArchiveStateChange,
    onSelectItem,
    packageLabel,
    pageNumber,
    pageSize,
    position,
    thumbnailUrl,
    toolboxIds,
    versionLabels,
  }) => {
    const timestamp = item.updated ?? item.created;
    const [contextMenuPosition, setContextMenuPosition] =
      useState<DevelopmentItemContextMenuPosition>();
    const logImpression = useCallback(() => {
      logDevelopmentItemImpression({
        item,
        pageNumber,
        pageSize,
        position,
        view: 'grid',
      });
    }, [item, pageNumber, pageSize, position]);
    const itemRef = useVisibleImpression<HTMLDivElement>(logImpression);
    const handleSelect = useCallback(
      (event: MouseEvent<HTMLAnchorElement>) => {
        logDevelopmentItemClick({
          item,
          pageNumber,
          pageSize,
          position,
          view: 'grid',
        });
        if (
          event.altKey ||
          event.ctrlKey ||
          event.metaKey ||
          event.shiftKey ||
          event.button !== 0
        ) {
          return;
        }
        event.preventDefault();
        onSelectItem(item);
      },
      [item, onSelectItem, pageNumber, pageSize, position],
    );
    const handleContextMenu = useCallback((event: MouseEvent<HTMLDivElement>) => {
      event.preventDefault();
      event.stopPropagation();
      setContextMenuPosition({ x: event.clientX, y: event.clientY });
    }, []);
    const handleCloseContextMenu = useCallback(() => {
      setContextMenuPosition(undefined);
    }, []);
    const itemUrl = getItemUrl(item);

    const tileContent = (
      <>
        {/* Asset types with no visual representation omit the tile image entirely rather than
            showing an empty square, matching the list view. */}
        {hasDevelopmentItemThumbnail(item.assetType) && (
          <div
            className='relative width-full aspect-1-1 clip radius-medium bg-shift-300'
            data-testid='development-item-thumbnail'>
            {thumbnailUrl != null && (
              <img
                alt=''
                className='absolute inset-[0] width-full height-full [object-fit:contain]'
                src={thumbnailUrl}
              />
            )}
            {item.isPackage && <DevelopmentItemPackageBadge label={packageLabel} size='Medium' />}
          </div>
        )}
        <div className='flex flex-col gap-xxsmall min-width-0 width-full padding-right-small padding-bottom-small'>
          <span className='text-body-medium content-emphasis text-no-wrap text-truncate-split width-full'>
            {item.name}
          </span>
          {getAssetTypeLabel != null && versionLabels == null && (
            <span
              className='text-body-small content-default text-no-wrap text-truncate-split width-full'
              title={getAssetTypeLabel(item.assetType)}>
              {getAssetTypeLabel(item.assetType)}
            </span>
          )}
          {getAssetTypeLabel != null && versionLabels != null && (
            <span className='flex items-center gap-xsmall min-width-0 width-full text-body-small content-default'>
              <span
                className='min-width-0 text-no-wrap text-truncate-split'
                title={getAssetTypeLabel(item.assetType)}>
                {getAssetTypeLabel(item.assetType)}
              </span>
              <DevelopmentItemVersionLabel
                className='shrink-0'
                item={item}
                labels={versionLabels}
              />
            </span>
          )}
          {getAssetTypeLabel == null && versionLabels != null && (
            <DevelopmentItemVersionLabel
              className='text-body-small content-default'
              item={item}
              labels={versionLabels}
            />
          )}
          {timestamp != null && (
            <span className='text-body-small content-default text-no-wrap text-truncate-split width-full'>
              {getInternationalizedFormattedDate(timestamp)}
            </span>
          )}
        </div>
      </>
    );

    return (
      <div
        className='group relative min-width-0 width-full'
        onContextMenu={handleContextMenu}
        ref={itemRef}>
        {itemUrl == null ? (
          <div className='flex flex-col gap-small min-width-0 width-full text-align-x-left'>
            {tileContent}
          </div>
        ) : (
          <a
            aria-label={item.name}
            className='flex flex-col gap-small min-width-0 width-full cursor-pointer text-align-x-left content-inherit no-underline focus-visible:outline-focus'
            href={itemUrl}
            onClick={handleSelect}>
            {tileContent}
          </a>
        )}
        <div className='absolute inset-[0] [z-index:1] flex items-start justify-end padding-small pointer-events-none'>
          <div className='pointer-events-auto'>
            <DevelopmentItemActionsMenu
              isArchivable={isArchivable}
              item={item}
              getAssetDetailsUrl={getAssetDetailsUrl}
              getConfigureAssetUrl={getConfigureAssetUrl}
              onArchiveStateChange={onArchiveStateChange}
              toolboxIds={toolboxIds}
              variant='OverMedia'
            />
          </div>
        </div>
        <DevelopmentItemContextMenu
          isArchivable={isArchivable}
          item={item}
          getAssetDetailsUrl={getAssetDetailsUrl}
          getConfigureAssetUrl={getConfigureAssetUrl}
          onArchiveStateChange={onArchiveStateChange}
          onClose={handleCloseContextMenu}
          position={contextMenuPosition}
          toolboxIds={toolboxIds}
        />
      </div>
    );
  },
);

const DevelopmentItemsGrid: FunctionComponent<DevelopmentItemsGridProps> = ({
  archivableAssetIds,
  getAssetTypeLabel,
  getAssetDetailsUrl,
  getConfigureAssetUrl,
  getItemUrl,
  items,
  onArchiveStateChange,
  onSelectItem,
  packageLabel,
  pageNumber,
  pageSize,
  thumbnailUrls,
  toolboxIdsByAssetId,
  versionLabels,
}) => (
  <div className='grid gap-large width-full min-width-0 [grid-template-columns:repeat(auto-fill,minmax(min(150px,100%),1fr))]'>
    {items.map((item, index) => (
      <DevelopmentItemsGridItem
        getAssetTypeLabel={getAssetTypeLabel}
        getAssetDetailsUrl={getAssetDetailsUrl}
        getConfigureAssetUrl={getConfigureAssetUrl}
        getItemUrl={getItemUrl}
        isArchivable={archivableAssetIds.has(item.assetId)}
        item={item}
        key={item.id}
        onArchiveStateChange={onArchiveStateChange}
        onSelectItem={onSelectItem}
        packageLabel={packageLabel}
        pageNumber={pageNumber}
        pageSize={pageSize}
        position={(pageNumber - 1) * pageSize + index + 1}
        thumbnailUrl={thumbnailUrls.get(item.assetId)}
        toolboxIds={toolboxIdsByAssetId.get(item.assetId)}
        versionLabels={versionLabels}
      />
    ))}
  </div>
);

export default DevelopmentItemsGrid;
