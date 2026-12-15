import type { FunctionComponent, MouseEvent } from 'react';
import { memo, useCallback, useState } from 'react';
import { getInternationalizedFormattedDate } from '@rbx/core';
import {
  clsx,
  Link,
  Table,
  TableBody,
  TableCell,
  TableHeader,
  TableHeaderCell,
  TableRow,
  VisuallyHidden,
} from '@rbx/foundation-ui';
import type { CreatorInventoryAssetType } from '@modules/clients/creatorInventory';
import { useVisibleImpression } from '@modules/licenses/hooks/useVisibleImpression';
import { toast } from '@modules/monetization-shared/snackbar/actions';
import {
  logDevelopmentItemClick,
  logDevelopmentItemImpression,
  logDevelopmentItemsMenuAction,
} from '../developmentItemsAnalytics';
import {
  getDevelopmentItemsColumnSortDirection,
  getNextDevelopmentItemsColumnSort,
  hasDevelopmentItemThumbnail,
  type DevelopmentItemsInventoryItem,
  type DevelopmentItemsSort,
  type DevelopmentItemsSortColumn,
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
import DevelopmentItemVersionLabel from './DevelopmentItemVersionLabel';
import type { DevelopmentItemVersionLabels } from './DevelopmentItemVersionLabel';

export type DevelopmentItemsListLabels = {
  actions: string;
  assetId: string;
  assetIdCopied: string;
  assetIdWithValue: (assetId: number) => string;
  assetType: string;
  creator: string;
  dateCreated: string;
  lastUpdated: string;
  name: string;
  package: string;
  source: string;
  version: string;
};

export type DevelopmentItemsListSorting = {
  getSortLabel: (sort: DevelopmentItemsSort) => string;
  onSortChange: (sort: DevelopmentItemsSort) => void;
  sort: DevelopmentItemsSort;
};

export type DevelopmentItemsListProps = {
  /** Analytics surface for item and menu events. Defaults to development_items. */
  analyticsSurface?: string;
  archivableAssetIds: ReadonlySet<number>;
  /** Adds an asset type column with these translated labels. Omitted hides the column. */
  getAssetTypeLabel?: (assetType: CreatorInventoryAssetType | undefined) => string;
  getAssetDetailsUrl: (item: DevelopmentItemsInventoryItem) => string;
  getConfigureAssetUrl: (item: DevelopmentItemsInventoryItem) => string;
  /**
   * Adds a creator column at the end and moves the source column next to it, after the dates, to
   * match Asset Manager. Omitted hides the column and keeps the source before the dates.
   */
  getCreatorName?: (item: DevelopmentItemsInventoryItem) => string;
  /** Adds a source column with these translated labels. Omitted hides the column. */
  getSourceLabel?: (item: DevelopmentItemsInventoryItem) => string;
  getItemUrl: (item: DevelopmentItemsInventoryItem) => string;
  items: readonly DevelopmentItemsInventoryItem[];
  labels: DevelopmentItemsListLabels;
  /** Caps the name column and truncates longer names with an ellipsis. */
  limitsNameWidth?: boolean;
  onArchiveStateChange: DevelopmentItemArchiveStateChangeHandler;
  onSelectItem: (item: DevelopmentItemsInventoryItem) => void;
  pagination: DevelopmentItemsPaginationProps;
  /** Makes the date headers sort the inventory. Omitted where the API cannot order results. */
  sorting?: DevelopmentItemsListSorting;
  thumbnailUrls: ReadonlyMap<number, string>;
  toolboxIdsByAssetId: ReadonlyMap<number, DevelopmentItemToolboxIds>;
  /** Adds a version column after the asset type column. Omitted hides the column. */
  versionLabels?: DevelopmentItemVersionLabels;
};

const NO_WRAP_CELL_CLASS = 'text-no-wrap';
// Table cells ignore max-width, so the name link is capped to the column width minus cell padding.
const NAME_COLUMN_WIDTH_CLASS = '[width:300px] [min-width:250px]';
const NAME_CONTENT_MAX_WIDTH_CLASS = '[max-width:calc(300px_-_2*var(--padding-xlarge))]';
// Fixed so the column keeps its width as sorting changes the rows, with room for longer translations.
const ASSET_TYPE_COLUMN_WIDTH_CLASS = '[width:168px]';
const ASSET_TYPE_CONTENT_MAX_WIDTH_CLASS = '[max-width:calc(168px_-_2*var(--padding-xlarge))]';
// Group names can run to 50 characters, so long creator names truncate instead of widening the
// table.
const CREATOR_CONTENT_MAX_WIDTH_CLASS = '[max-width:200px]';
// Foundation previews ↑ on unsorted columns, but our date columns sort newest-first (↓) on first
// click. Targeting the up-arrow class keeps this a no-op if Foundation adds descending previews.
const DESCENDING_PREVIEW_ARROW_CLASS =
  '[&_.icon-regular-arrow-small-up]:[transform:rotate(180deg)]';

type DevelopmentItemsSortableHeaderCellProps = {
  column: DevelopmentItemsSortColumn;
  label: string;
  sorting?: DevelopmentItemsListSorting;
};

const DevelopmentItemsSortableHeaderCell: FunctionComponent<
  DevelopmentItemsSortableHeaderCellProps
> = ({ column, label, sorting }) => {
  if (sorting == null) {
    return <TableHeaderCell className={NO_WRAP_CELL_CLASS}>{label}</TableHeaderCell>;
  }
  const direction = getDevelopmentItemsColumnSortDirection(sorting.sort, column);
  const nextSort = getNextDevelopmentItemsColumnSort(sorting.sort, column);

  return (
    <TableHeaderCell
      className={clsx(NO_WRAP_CELL_CLASS, direction === 'none' && DESCENDING_PREVIEW_ARROW_CLASS)}
      onSort={() => sorting.onSortChange(nextSort)}
      sortDirection={direction}
      sortLabel={sorting.getSortLabel(nextSort)}>
      {label}
    </TableHeaderCell>
  );
};

const STICKY_ACTIONS_HEADER_CLASS =
  'sticky [right:0] [z-index:2] min-width-1400 !padding-left-small !padding-right-small';
const STICKY_ACTIONS_CELL_CLASS =
  'sticky [right:0] [z-index:1] min-width-1400 !padding-left-small !padding-right-small';

type DevelopmentItemsListRowProps = {
  analyticsSurface?: string;
  getAssetTypeLabel?: (assetType: CreatorInventoryAssetType | undefined) => string;
  getAssetDetailsUrl: (item: DevelopmentItemsInventoryItem) => string;
  getConfigureAssetUrl: (item: DevelopmentItemsInventoryItem) => string;
  getCreatorName?: (item: DevelopmentItemsInventoryItem) => string;
  getSourceLabel?: (item: DevelopmentItemsInventoryItem) => string;
  getItemUrl: (item: DevelopmentItemsInventoryItem) => string;
  isArchivable: boolean;
  item: DevelopmentItemsInventoryItem;
  labels: Pick<DevelopmentItemsListLabels, 'assetIdCopied' | 'assetIdWithValue' | 'package'>;
  limitsNameWidth: boolean;
  onArchiveStateChange: DevelopmentItemArchiveStateChangeHandler;
  onSelectItem: (item: DevelopmentItemsInventoryItem) => void;
  pageNumber: number;
  pageSize: number;
  position: number;
  thumbnailUrl?: string;
  toolboxIds?: DevelopmentItemToolboxIds;
  versionLabels?: DevelopmentItemVersionLabels;
};

const DevelopmentItemsListRow: FunctionComponent<DevelopmentItemsListRowProps> = memo(
  ({
    analyticsSurface,
    getAssetTypeLabel,
    getAssetDetailsUrl,
    getConfigureAssetUrl,
    getCreatorName,
    getSourceLabel,
    getItemUrl,
    isArchivable,
    item,
    labels,
    limitsNameWidth,
    onArchiveStateChange,
    onSelectItem,
    pageNumber,
    pageSize,
    position,
    thumbnailUrl,
    toolboxIds,
    versionLabels,
  }) => {
    const [contextMenuPosition, setContextMenuPosition] =
      useState<DevelopmentItemContextMenuPosition>();
    const logImpression = useCallback(() => {
      logDevelopmentItemImpression({
        item,
        pageNumber,
        pageSize,
        position,
        surface: analyticsSurface,
        view: 'list',
      });
    }, [analyticsSurface, item, pageNumber, pageSize, position]);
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
          surface: analyticsSurface,
          view: 'list',
        });
        onSelectItem(item);
      },
      [analyticsSurface, item, onSelectItem, pageNumber, pageSize, position],
    );
    const handleItemLinkClick = useCallback(
      (event: MouseEvent<HTMLAnchorElement>) => {
        if (event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) {
          logDevelopmentItemClick({
            item,
            pageNumber,
            pageSize,
            position,
            surface: analyticsSurface,
            view: 'list',
          });
          return;
        }
        event.preventDefault();
        handleSelect();
      },
      [analyticsSurface, handleSelect, item, pageNumber, pageSize, position],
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
        logDevelopmentItemsMenuAction(item, 'copy_asset_id', 'table_cell', analyticsSurface);
        void navigator.clipboard.writeText(item.assetId.toString()).then(() => {
          toast({ title: labels.assetIdCopied });
        });
      },
      [analyticsSurface, item, labels.assetIdCopied],
    );
    const handleContextMenu = useCallback((event: MouseEvent<HTMLElement>) => {
      event.preventDefault();
      event.stopPropagation();
      setContextMenuPosition({ x: event.clientX, y: event.clientY });
    }, []);
    const handleCloseContextMenu = useCallback(() => {
      setContextMenuPosition(undefined);
    }, []);
    const showsSourceWithCreator = getCreatorName != null;
    const sourceCell = getSourceLabel != null && (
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
    );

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
            className={clsx(
              'relative [z-index:2] flex items-center gap-medium min-width-0 content-inherit no-underline hover:underline focus-visible:outline-focus',
              limitsNameWidth && NAME_CONTENT_MAX_WIDTH_CLASS,
            )}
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
            <span
              className='text-body-medium content-emphasis text-no-wrap text-truncate-split'
              title={limitsNameWidth ? item.name : undefined}>
              {item.name}
            </span>
          </a>
        </TableCell>
        <TableCell className={NO_WRAP_CELL_CLASS} onClick={handleNonNavigatingCellClick}>
          <Link
            aria-label={labels.assetIdWithValue(item.assetId)}
            as='button'
            className='!content-inherit margin-none [user-select:text]'
            color='Standard'
            onClick={handleCopyAssetId}
            size='Medium'
            underline='none'
            variant='Inline'>
            {item.assetId}
          </Link>
        </TableCell>
        {getAssetTypeLabel != null && (
          <TableCell className={`relative ${NO_WRAP_CELL_CLASS}`}>
            {/* The overlay link covers the label, so it carries the hover tooltip. */}
            <a
              aria-hidden
              className='absolute inset-[0] [z-index:1] focus-visible:outline-focus'
              href={getItemUrl(item)}
              onClick={handleItemLinkClick}
              tabIndex={-1}
              title={getAssetTypeLabel(item.assetType)}
            />
            <span className={clsx('block text-truncate-split', ASSET_TYPE_CONTENT_MAX_WIDTH_CLASS)}>
              {getAssetTypeLabel(item.assetType)}
            </span>
          </TableCell>
        )}
        {versionLabels != null && (
          <TableCell className={`relative ${NO_WRAP_CELL_CLASS}`}>
            <a
              aria-hidden
              className='absolute inset-[0] [z-index:1] focus-visible:outline-focus'
              href={getItemUrl(item)}
              onClick={handleItemLinkClick}
              tabIndex={-1}
            />
            <DevelopmentItemVersionLabel item={item} labels={versionLabels} />
          </TableCell>
        )}
        {!showsSourceWithCreator && sourceCell}
        <TableCell className={`relative ${NO_WRAP_CELL_CLASS}`}>
          <a
            aria-hidden
            className='absolute inset-[0] [z-index:1] focus-visible:outline-focus'
            href={getItemUrl(item)}
            onClick={handleItemLinkClick}
            tabIndex={-1}
          />
          {item.created == null ? undefined : (
            <span>{getInternationalizedFormattedDate(item.created)}</span>
          )}
        </TableCell>
        <TableCell className={`relative ${NO_WRAP_CELL_CLASS}`}>
          <a
            aria-hidden
            className='absolute inset-[0] [z-index:1] focus-visible:outline-focus'
            href={getItemUrl(item)}
            onClick={handleItemLinkClick}
            tabIndex={-1}
          />
          {item.updated == null ? undefined : (
            <span>{getInternationalizedFormattedDate(item.updated)}</span>
          )}
        </TableCell>
        {showsSourceWithCreator && sourceCell}
        {getCreatorName != null && (
          <TableCell className={`relative ${NO_WRAP_CELL_CLASS}`}>
            {/* The overlay link covers the name, so it carries the hover tooltip. */}
            <a
              aria-hidden
              className='absolute inset-[0] [z-index:1] focus-visible:outline-focus'
              href={getItemUrl(item)}
              onClick={handleItemLinkClick}
              tabIndex={-1}
              title={getCreatorName(item)}
            />
            <span className={clsx('block text-truncate-split', CREATOR_CONTENT_MAX_WIDTH_CLASS)}>
              {getCreatorName(item)}
            </span>
          </TableCell>
        )}
        <TableCell
          align='end'
          className={STICKY_ACTIONS_CELL_CLASS}
          onClick={handleNonNavigatingCellClick}>
          <div className='flex justify-end'>
            <DevelopmentItemActionsMenu
              analyticsSurface={analyticsSurface}
              isArchivable={isArchivable}
              item={item}
              getAssetDetailsUrl={getAssetDetailsUrl}
              getConfigureAssetUrl={getConfigureAssetUrl}
              onArchiveStateChange={onArchiveStateChange}
              toolboxIds={toolboxIds}
              variant='OverMedia'
            />
          </div>
          <DevelopmentItemContextMenu
            analyticsSurface={analyticsSurface}
            isArchivable={isArchivable}
            item={item}
            getAssetDetailsUrl={getAssetDetailsUrl}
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
  analyticsSurface,
  archivableAssetIds,
  getAssetTypeLabel,
  getAssetDetailsUrl,
  getConfigureAssetUrl,
  getCreatorName,
  getSourceLabel,
  getItemUrl,
  items,
  labels,
  limitsNameWidth = false,
  onArchiveStateChange,
  onSelectItem,
  pagination,
  sorting,
  thumbnailUrls,
  toolboxIdsByAssetId,
  versionLabels,
}) => {
  const showsSourceWithCreator = getCreatorName != null;
  const sourceHeader = getSourceLabel != null && (
    <TableHeaderCell className={NO_WRAP_CELL_CLASS}>{labels.source}</TableHeaderCell>
  );

  return (
    <div className='flex flex-col width-full min-width-0'>
      <div className='width-full min-width-0 [&>div]:bg-none [&>div]:max-width-full [&>div]:!scroll-x'>
        <Table
          className='[min-width:1000px] [&_th:first-child]:[min-width:260px] [&_td:first-child]:[min-width:260px]'
          hasDivider={false}
          size='Medium'
          variant='Framed'>
          <TableHeader className='[&_th]:bg-none [&_th_div]:content-default [&_th_button:hover_div]:content-emphasis'>
            <TableRow>
              <TableHeaderCell
                className={clsx(NO_WRAP_CELL_CLASS, limitsNameWidth && NAME_COLUMN_WIDTH_CLASS)}>
                {labels.name}
              </TableHeaderCell>
              <TableHeaderCell className={NO_WRAP_CELL_CLASS}>{labels.assetId}</TableHeaderCell>
              {getAssetTypeLabel != null && (
                <TableHeaderCell
                  className={clsx(NO_WRAP_CELL_CLASS, ASSET_TYPE_COLUMN_WIDTH_CLASS)}>
                  {labels.assetType}
                </TableHeaderCell>
              )}
              {versionLabels != null && (
                <TableHeaderCell className={NO_WRAP_CELL_CLASS}>{labels.version}</TableHeaderCell>
              )}
              {!showsSourceWithCreator && sourceHeader}
              <DevelopmentItemsSortableHeaderCell
                column='created'
                label={labels.dateCreated}
                sorting={sorting}
              />
              <DevelopmentItemsSortableHeaderCell
                column='updated'
                label={labels.lastUpdated}
                sorting={sorting}
              />
              {showsSourceWithCreator && sourceHeader}
              {getCreatorName != null && (
                <TableHeaderCell className={NO_WRAP_CELL_CLASS}>{labels.creator}</TableHeaderCell>
              )}
              <TableHeaderCell className={STICKY_ACTIONS_HEADER_CLASS}>
                <VisuallyHidden>{labels.actions}</VisuallyHidden>
              </TableHeaderCell>
            </TableRow>
          </TableHeader>
          <TableBody>
            {items.map((item, index) => (
              <DevelopmentItemsListRow
                analyticsSurface={analyticsSurface}
                getAssetTypeLabel={getAssetTypeLabel}
                getAssetDetailsUrl={getAssetDetailsUrl}
                getConfigureAssetUrl={getConfigureAssetUrl}
                getCreatorName={getCreatorName}
                getSourceLabel={getSourceLabel}
                getItemUrl={getItemUrl}
                isArchivable={archivableAssetIds.has(item.assetId)}
                item={item}
                key={item.id}
                labels={labels}
                limitsNameWidth={limitsNameWidth}
                onArchiveStateChange={onArchiveStateChange}
                onSelectItem={onSelectItem}
                pageNumber={pagination.page + 1}
                pageSize={pagination.pageSize}
                position={pagination.page * pagination.pageSize + index + 1}
                thumbnailUrl={thumbnailUrls.get(item.assetId)}
                toolboxIds={toolboxIdsByAssetId.get(item.assetId)}
                versionLabels={versionLabels}
              />
            ))}
          </TableBody>
        </Table>
      </div>
      <DevelopmentItemsPagination {...pagination} />
    </div>
  );
};

export default DevelopmentItemsList;
