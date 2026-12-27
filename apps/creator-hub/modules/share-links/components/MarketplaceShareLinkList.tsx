import type { FunctionComponent, ReactElement } from 'react';
import React, { useCallback, useMemo, useState } from 'react';
import { Chip, ProgressCircle } from '@rbx/foundation-ui';
import { useTranslation, withTranslation } from '@rbx/intl';
import { Button, Dialog, DialogTemplate, useSnackbar } from '@rbx/ui';
import type { GenericTablePaginationSpec } from '@modules/charts-generic/tables/GenericTablePagination';
import type { CreatorLink, CreatorLinkTarget } from '@modules/clients/creatorLinks';
import creatorLinksClient from '@modules/clients/creatorLinks';
import EmptyState from '@modules/miscellaneous/components/EmptyState/EmptyState';
import LoadError from '@modules/miscellaneous/error/LoadError';
import { TranslationNamespace } from '@modules/miscellaneous/localization';
import { useCurrentGroup } from '@modules/providers/groups/GroupsProvider';
import {
  useCreatorLinksInfiniteQuery,
  useDeleteCreatorLinkMutation,
} from '@modules/react-query/creatorLinks/creatorLinksQueries';
import type { TMarketplaceItem } from '../hooks/useMarketplaceItemSearch';
import MarketplaceItemSearch from './MarketplaceItemSearch';
import MarketplaceShareLinkTable from './MarketplaceShareLinkTable';
import ShareLinkPageActions from './ShareLinkPageActions';
import ShareLinksHeader from './ShareLinksHeader';

const DEFAULT_ROWS_PER_PAGE = 10;
const ROWS_PER_PAGE_OPTIONS = [10, 25, 50, 100];

type TMarketplaceShareLinkListProps = {
  typeChips: ReactElement;
  copyLink: (url: string) => void;
  openCreateLink: VoidFunction;
  analyticsUrl: string;
  targetFilter?: CreatorLinkTarget;
  /** The filtered item's name; falls back to its id. */
  targetName?: string;
  onTargetFilterChange: (target: CreatorLinkTarget | undefined, name?: string) => void;
};

const MarketplaceShareLinkList: FunctionComponent<TMarketplaceShareLinkListProps> = ({
  typeChips,
  copyLink,
  openCreateLink,
  analyticsUrl,
  targetFilter,
  targetName,
  onTargetFilterChange,
}) => {
  const { translate, translateWithNamespace } = useTranslation();
  const group = useCurrentGroup();
  const { enqueue } = useSnackbar();

  const [page, setPage] = useState(0);
  const filterKey = targetFilter ? `${targetFilter.targetType}:${targetFilter.targetId}` : '';
  const [pageFilterKey, setPageFilterKey] = useState(filterKey);
  if (pageFilterKey !== filterKey) {
    setPageFilterKey(filterKey);
    setPage(0);
  }
  const [linkToDelete, setLinkToDelete] = useState<CreatorLink>();
  const { mutate: deleteLink, isPending: isDeleting } =
    useDeleteCreatorLinkMutation(creatorLinksClient);
  const [rowsPerPage, setRowsPerPage] = useState(DEFAULT_ROWS_PER_PAGE);

  const { data, error, isPending, refetch, hasNextPage, fetchNextPage } =
    useCreatorLinksInfiniteQuery(creatorLinksClient, {
      ownerGroupId: group?.id,
      status: 'active',
      pageSize: rowsPerPage,
      ...targetFilter,
    });

  const loadedPages = data?.pages ?? [];
  const loadedLinkCount = loadedPages.reduce(
    (total, loadedPage) => total + loadedPage.links.length,
    0,
  );
  const lastPageWithLinks = loadedPages.findLastIndex((loadedPage) => loadedPage.links.length > 0);
  const visiblePage = Math.min(page, Math.max(lastPageWithLinks, 0));
  const visibleLinks = loadedPages[visiblePage]?.links ?? [];

  const goToPage = useCallback(
    (newPage: number) => {
      if (newPage < loadedPages.length) {
        setPage(newPage);
        return;
      }
      void fetchNextPage().then(() => setPage(newPage));
    },
    [fetchNextPage, loadedPages.length],
  );

  const pagination: GenericTablePaginationSpec = useMemo(
    () => ({
      page: visiblePage,
      total: hasNextPage ? undefined : loadedLinkCount,
      pageSize: rowsPerPage,
      pageSizeOptions: ROWS_PER_PAGE_OPTIONS,
      setPageSize: (newPageSize: number) => {
        setRowsPerPage(newPageSize);
        setPage(0);
      },
      onNextPage: () => goToPage(visiblePage + 1),
      onPreviousPage: () => goToPage(Math.max(0, visiblePage - 1)),
      hasNext: visiblePage < lastPageWithLinks || hasNextPage,
      hasPrevious: visiblePage > 0,
    }),
    [goToPage, hasNextPage, lastPageWithLinks, loadedLinkCount, rowsPerPage, visiblePage],
  );

  const showSnackbar = useCallback(
    (message: string) =>
      enqueue({
        message,
        autoHide: true,
        anchorOrigin: { vertical: 'bottom', horizontal: 'center' },
      }),
    [enqueue],
  );

  const onConfirmDelete = useCallback(() => {
    if (!linkToDelete) {
      return;
    }
    deleteLink(linkToDelete.linkId, {
      onSuccess: () => {
        setLinkToDelete(undefined);
        showSnackbar(translate('Message.ShareLinkDeleted'));
      },
      onError: () => showSnackbar(translate('Label.SomethingWentWrong')),
    });
  }, [deleteLink, linkToDelete, showSnackbar, translate]);

  const closeDeleteDialog = useCallback(() => {
    if (!isDeleting) {
      setLinkToDelete(undefined);
    }
  }, [isDeleting]);

  const createLinkButton = (
    <Button variant='contained' size='large' onClick={openCreateLink}>
      {translate('Action.CreateLink')}
    </Button>
  );

  const clearTargetFilter = () => onTargetFilterChange(undefined);

  // Looks aren't in the catalog search, so a look filter (only reachable by URL) shows as a chip.
  const selectedItem: TMarketplaceItem | undefined = useMemo(
    () =>
      targetFilter && targetFilter.targetType !== 'look'
        ? { targetType: targetFilter.targetType, targetId: targetFilter.targetId, name: targetName }
        : undefined,
    [targetFilter, targetName],
  );

  const onSearchChange = useCallback(
    (item: TMarketplaceItem | undefined) =>
      onTargetFilterChange(
        item && { targetType: item.targetType, targetId: item.targetId },
        item?.name,
      ),
    [onTargetFilterChange],
  );

  const filterControl =
    targetFilter?.targetType === 'look' ? (
      <div className='flex wrap items-center gap-small'>
        <span className='text-body-medium content-muted'>{translate('Label.ShowingLinksFor')}</span>
        <Chip
          text={targetName ?? targetFilter.targetId}
          size='Medium'
          isChecked
          trailingIconName='icon-filled-x'
          aria-label={translate('Action.ShowLinksForAllItems')}
          onCheckedChange={clearTargetFilter}
        />
      </div>
    ) : (
      <div className='width-full max-width-[320px]'>
        <MarketplaceItemSearch
          value={selectedItem}
          onChange={onSearchChange}
          placeholder={translate('Label.FilterByItem')}
          size='Medium'
          keepsValueWhileEditing
        />
      </div>
    );

  // The filter stays at one tree position across states so changing it doesn't remount the search.
  const withHeader = (content: React.JSX.Element, showFilter = true) => (
    <div className='flex flex-col gap-[var(--size-800)] width-full'>
      <ShareLinksHeader
        chips={typeChips}
        actions={<ShareLinkPageActions onCreateLink={openCreateLink} analyticsUrl={analyticsUrl} />}
      />
      {showFilter ? filterControl : null}
      {content}
    </div>
  );

  if (error) {
    return withHeader(<LoadError onReload={() => refetch()} />);
  }

  if (isPending) {
    return withHeader(
      <div className='flex justify-center padding-large'>
        <ProgressCircle
          variant='Indeterminate'
          size='Medium'
          ariaLabel={translate('Label.LoadingAvatarItemLinks')}
        />
      </div>,
    );
  }

  if (loadedLinkCount === 0 && targetFilter) {
    return withHeader(
      <EmptyState
        title={translate('Header.NoLinksForItem')}
        description={translate('Description.NoLinksForItem')}
        size='large'
        illustration='shareLinks'>
        {createLinkButton}
      </EmptyState>,
    );
  }

  if (loadedLinkCount === 0) {
    return withHeader(
      <EmptyState
        title={translate('Header.CreateAvatarItemLinks')}
        description={translate('Description.CreateAvatarItemLinks')}
        size='large'
        illustration='shareLinks'>
        {createLinkButton}
      </EmptyState>,
      false,
    );
  }

  return withHeader(
    <>
      <MarketplaceShareLinkTable
        links={visibleLinks}
        copyLink={copyLink}
        deleteLink={setLinkToDelete}
        pagination={pagination}
      />
      <Dialog
        open={linkToDelete !== undefined}
        maxWidth='Medium'
        fullWidth
        onClose={closeDeleteDialog}>
        <DialogTemplate
          title={translate('Heading.DeleteShareLink')}
          content={translate('Description.DeleteShareLink')}
          confirmText={translateWithNamespace(TranslationNamespace.Controls, 'Action.Delete')}
          cancelText={translate('Action.Cancel')}
          loading={isDeleting}
          onConfirm={onConfirmDelete}
          onCancel={closeDeleteDialog}
        />
      </Dialog>
    </>,
  );
};

export default withTranslation(MarketplaceShareLinkList, [
  TranslationNamespace.Controls,
  TranslationNamespace.ShareLinksManagement,
]);
