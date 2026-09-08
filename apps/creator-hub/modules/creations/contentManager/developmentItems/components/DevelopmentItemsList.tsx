import type { FunctionComponent, MouseEvent } from 'react';
import { memo, useCallback, useState } from 'react';
import { getInternationalizedFormattedDate } from '@rbx/core';
import {
  Table,
  TableBody,
  TableCell,
  TableHeader,
  TableHeaderCell,
  TableRow,
  VisuallyHidden,
} from '@rbx/foundation-ui';
import { useVisibleImpression } from '@modules/licenses/hooks/useVisibleImpression';
import { toast } from '@modules/monetization-shared/snackbar/actions';
import {
  logDevelopmentItemClick,
  logDevelopmentItemImpression,
  logDevelopmentItemsMenuAction,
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
import DevelopmentItemsPagination from './DevelopmentItemsPagination';
import type { DevelopmentItemsPaginationProps } from './DevelopmentItemsPagination';

export type DevelopmentItemsListLabels = {
  actions: string;
  assetId: string;
  assetIdCopied: string;
  assetIdWithValue: (assetId: number) => string;
  dateCreated: string;
  lastUpdated: string;
  name: string;
  package: string;
  source: string;
};

export type DevelopmentItemsListProps = {
  archivableAssetIds: ReadonlySet<number>;
  getConfigureAssetUrl: (item: DevelopmentItemsInventoryItem) => string;
  getSourceLabel: (item: DevelopmentItemsInventoryItem) => string;
  getItemUrl: (item: DevelopmentItemsInventoryItem) => string;
  items: readonly DevelopmentItemsInventoryItem[];
  labels: DevelopmentItemsListLabels;
  onArchiveStateChange: DevelopmentItemArchiveStateChangeHandler;
  onSelectItem: (item: DevelopmentItemsInventoryItem) => void;
  pagination: DevelopmentItemsPaginationProps;
  thumbnailUrls: ReadonlyMap<number, string>;
  toolboxIdsByAssetId: ReadonlyMap<number, DevelopmentItemToolboxIds>;
};

const STICKY_ACTIONS_HEADER_CLASS =
  'sticky [right:0] [z-index:2] min-width-1400 !padding-left-small !padding-right-small';
const STICKY_ACTIONS_CELL_CLASS =
  'sticky [right:0] [z-index:1] min-width-1400 !padding-left-small !padding-right-small';
const NO_WRAP_CELL_CLASS = 'text-no-wrap';

type DevelopmentItemsListRowProps = {
  getConfigureAssetUrl: (item: DevelopmentItemsInventoryItem) => string;
  getSourceLabel: (item: DevelopmentItemsInventoryItem) => string;
  getItemUrl: (item: DevelopmentItemsInventoryItem) => string;
  isArchivable: boolean;
  item: DevelopmentItemsInventoryItem;
  labels: Pick<DevelopmentItemsListLabels, 'assetIdCopied' | 'assetIdWithValue' | 'package'>;
  onArchiveStateChange: DevelopmentItemArchiveStateChangeHandler;
  onSelectItem: (item: DevelopmentItemsInventoryItem) => void;
  pageNumber: number;
  pageSize: number;
  position: number;
  thumbnailUrl?: string;
  toolboxIds?: DevelopmentItemToolboxIds;
};

const DevelopmentItemsListRow: FunctionComponent<DevelopmentItemsListRowProps> = memo(
  ({
    getConfigureAssetUrl,
    getSourceLabel,
    getItemUrl,
    isArchivable,
    item,
    labels,
    onArchiveStateChange,
    onSelectItem,
    pageNumber,
    pageSize,
    position,
    thumbnailUrl,
    toolboxIds,
  }) => {
    const [contextMenuPosition, setContextMenuPosition] =
      useState<DevelopmentItemContextMenuPosition>();
    const logImpression = useCallback(() => {
      logDevelopmentItemImpression({
        item,
        pageNumber,
        pageSize,
        position,
        view: 'list',
      });
    }, [item, pageNumber, pageSize, position]);
    const itemRef = useVisibleImpression<HTMLTableRowElement>(logImpression);
    const handleSelect = useCallback(
      (event?: MouseEvent<HTMLElement>) => {
        if (
          event?.defaultPrevented ||
          (event?.button != null && event.button !== 0) ||
          event?.altKey ||
          event?.ctrlKey ||
          event?.metaKey ||
          event?.shiftKey
        ) {
          return;
        }
        if (window.getSelection()?.isCollapsed === false) {
          return;
        }
        logDevelopmentItemClick({
          item,
          pageNumber,
          pageSize,
          position,
          view: 'list',
        });
        onSelectItem(item);
      },
      [item, onSelectItem, pageNumber, pageSize, position],
    );
    const handleItemLinkClick = useCallback(
      (event: MouseEvent<HTMLAnchorElement>) => {
        if (event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) {
          logDevelopmentItemClick({
            item,
            pageNumber,
            pageSize,
            position,
            view: 'list',
          });
          return;
        }
        event.preventDefault();
        handleSelect();
      },
      [handleSelect, item, pageNumber, pageSize, position],
    );
    const handleNonNavigatingCellClick = useCallback((event: MouseEvent<HTMLTableCellElement>) => {
      event.stopPropagation();
    }, []);
    const handleCopyAssetId = useCallback(
      (event: MouseEvent<HTMLButtonElement>) => {
        event.stopPropagation();
        if (window.getSelection()?.isCollapsed === false) {
          return;
        }
        logDevelopmentItemsMenuAction(item, 'copy_asset_id', 'table_cell');
        void navigator.clipboard.writeText(item.assetId.toString()).then(() => {
          toast({ title: labels.assetIdCopied });
        });
      },
      [item, labels.assetIdCopied],
    );
    const handleContextMenu = useCallback((event: MouseEvent<HTMLElement>) => {
      event.preventDefault();
      event.stopPropagation();
      setContextMenuPosition({ x: event.clientX, y: event.clientY });
    }, []);
    const handleCloseContextMenu = useCallback(() => {
      setContextMenuPosition(undefined);
    }, []);

    return (
      <TableRow
        className='group'
        isInteractive
        onClick={handleSelect}
        onContextMenu={handleContextMenu}
        ref={itemRef}>
        <TableCell className='relative'>
          <a
            aria-hidden
            className='absolute inset-[0] [z-index:1] focus-visible:outline-focus'
            href={getItemUrl(item)}
            onClick={handleItemLinkClick}
            tabIndex={-1}
          />
          <a
            className='relative [z-index:2] flex items-center gap-medium min-width-0 content-inherit no-underline hover:underline focus-visible:outline-focus'
            href={getItemUrl(item)}
            onClick={handleItemLinkClick}>
            {/* Asset types with no visual representation omit the slot entirely rather than showing
                an empty tile. Every row on such a tab omits it, so the column stays aligned. */}
            {hasDevelopmentItemThumbnail(item.assetType) && (
              <div
                className='relative size-1000 shrink-0 clip radius-medium bg-surface-200'
                data-testid='development-item-thumbnail'>
                {thumbnailUrl != null && (
                  <img
                    alt=''
                    className='width-full height-full [object-fit:contain]'
                    src={thumbnailUrl}
                  />
                )}
                {item.isPackage && <DevelopmentItemPackageBadge label={labels.package} />}
              </div>
            )}
            <span className='text-body-medium content-emphasis text-no-wrap text-truncate-split'>
              {item.name}
            </span>
          </a>
        </TableCell>
        <TableCell className={NO_WRAP_CELL_CLASS} onClick={handleNonNavigatingCellClick}>
          <button
            aria-label={labels.assetIdWithValue(item.assetId)}
            className='text-body-medium content-inherit bg-none stroke-none padding-none margin-none cursor-pointer [user-select:text] radius-small focus-visible:outline-focus'
            onClick={handleCopyAssetId}
            type='button'>
            {item.assetId}
          </button>
        </TableCell>
        <TableCell className={`relative ${NO_WRAP_CELL_CLASS}`}>
          <a
            aria-hidden
            className='absolute inset-[0] [z-index:1] focus-visible:outline-focus'
            href={getItemUrl(item)}
            onClick={handleItemLinkClick}
            tabIndex={-1}
          />
          {getSourceLabel(item)}
        </TableCell>
        <TableCell className={`relative ${NO_WRAP_CELL_CLASS}`}>
          <a
            aria-hidden
            className='absolute inset-[0] [z-index:1] focus-visible:outline-focus'
            href={getItemUrl(item)}
            onClick={handleItemLinkClick}
            tabIndex={-1}
          />
          {item.created == null ? undefined : getInternationalizedFormattedDate(item.created)}
        </TableCell>
        <TableCell className={`relative ${NO_WRAP_CELL_CLASS}`}>
          <a
            aria-hidden
            className='absolute inset-[0] [z-index:1] focus-visible:outline-focus'
            href={getItemUrl(item)}
            onClick={handleItemLinkClick}
            tabIndex={-1}
          />
          {item.updated == null ? undefined : getInternationalizedFormattedDate(item.updated)}
        </TableCell>
        <TableCell
          align='end'
          className={STICKY_ACTIONS_CELL_CLASS}
          onClick={handleNonNavigatingCellClick}>
          <div className='flex justify-end'>
            <DevelopmentItemActionsMenu
              isArchivable={isArchivable}
              item={item}
              getConfigureAssetUrl={getConfigureAssetUrl}
              onArchiveStateChange={onArchiveStateChange}
              toolboxIds={toolboxIds}
              variant='OverMedia'
            />
          </div>
          <DevelopmentItemContextMenu
            isArchivable={isArchivable}
            item={item}
            getConfigureAssetUrl={getConfigureAssetUrl}
            onArchiveStateChange={onArchiveStateChange}
            onClose={handleCloseContextMenu}
            position={contextMenuPosition}
            toolboxIds={toolboxIds}
          />
        </TableCell>
      </TableRow>
    );
  },
);

const DevelopmentItemsList: FunctionComponent<DevelopmentItemsListProps> = ({
  archivableAssetIds,
  getConfigureAssetUrl,
  getSourceLabel,
  getItemUrl,
  items,
  labels,
  onArchiveStateChange,
  onSelectItem,
  pagination,
  thumbnailUrls,
  toolboxIdsByAssetId,
}) => (
  <div className='flex flex-col width-full min-width-0'>
    <div className='width-full min-width-0 [&>div]:bg-none [&>div]:max-width-full [&>div]:!scroll-x'>
      <Table
        className='[min-width:1000px] [&_th:first-child]:[min-width:260px] [&_td:first-child]:[min-width:260px]'
        size='Medium'
        variant='Framed'>
        <TableHeader>
          <TableRow>
            <TableHeaderCell className={NO_WRAP_CELL_CLASS}>{labels.name}</TableHeaderCell>
            <TableHeaderCell className={NO_WRAP_CELL_CLASS}>{labels.assetId}</TableHeaderCell>
            <TableHeaderCell className={NO_WRAP_CELL_CLASS}>{labels.source}</TableHeaderCell>
            <TableHeaderCell className={NO_WRAP_CELL_CLASS}>{labels.dateCreated}</TableHeaderCell>
            <TableHeaderCell className={NO_WRAP_CELL_CLASS}>{labels.lastUpdated}</TableHeaderCell>
            <TableHeaderCell className={STICKY_ACTIONS_HEADER_CLASS}>
              <VisuallyHidden>{labels.actions}</VisuallyHidden>
            </TableHeaderCell>
          </TableRow>
        </TableHeader>
        <TableBody>
          {items.map((item, index) => (
            <DevelopmentItemsListRow
              getConfigureAssetUrl={getConfigureAssetUrl}
              getSourceLabel={getSourceLabel}
              getItemUrl={getItemUrl}
              isArchivable={archivableAssetIds.has(item.assetId)}
              item={item}
              key={item.id}
              labels={labels}
              onArchiveStateChange={onArchiveStateChange}
              onSelectItem={onSelectItem}
              pageNumber={pagination.page + 1}
              pageSize={pagination.pageSize}
              position={pagination.page * pagination.pageSize + index + 1}
              thumbnailUrl={thumbnailUrls.get(item.assetId)}
              toolboxIds={toolboxIdsByAssetId.get(item.assetId)}
            />
          ))}
        </TableBody>
      </Table>
    </div>
    <DevelopmentItemsPagination {...pagination} />
  </div>
);

export default DevelopmentItemsList;
