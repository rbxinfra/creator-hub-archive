import type { FunctionComponent } from 'react';
import React, { useCallback, useMemo, useState } from 'react';
import NextLink from 'next/link';
import { ProgressCircle } from '@rbx/foundation-ui';
import { useTranslation, withTranslation } from '@rbx/intl';
import { Button, Dialog, DialogTemplate, useSnackbar } from '@rbx/ui';
import type { GenericTablePaginationSpec } from '@modules/charts-generic/tables/GenericTablePagination';
import type { CreatorLink } from '@modules/clients/creatorLinks';
import creatorLinksClient from '@modules/clients/creatorLinks';
import EmptyState from '@modules/miscellaneous/components/EmptyState/EmptyState';
import LoadError from '@modules/miscellaneous/error/LoadError';
import { TranslationNamespace } from '@modules/miscellaneous/localization';
import { useCurrentGroup } from '@modules/providers/groups/GroupsProvider';
import {
  useCreatorLinksInfiniteQuery,
  useDeleteCreatorLinkMutation,
} from '@modules/react-query/creatorLinks/creatorLinksQueries';
import MarketplaceShareLinkTable from './MarketplaceShareLinkTable';

const DEFAULT_ROWS_PER_PAGE = 10;
const ROWS_PER_PAGE_OPTIONS = [10, 25, 50, 100];

type TMarketplaceShareLinkListProps = {
  copyLink: (url: string) => void;
  openCreateLink: VoidFunction;
  analyticsUrl: string;
};

const MarketplaceShareLinkList: FunctionComponent<TMarketplaceShareLinkListProps> = ({
  copyLink,
  openCreateLink,
  analyticsUrl,
}) => {
  const { translate, translateWithNamespace } = useTranslation();
  const group = useCurrentGroup();
  const { enqueue } = useSnackbar();

  const [page, setPage] = useState(0);
  const [linkToDelete, setLinkToDelete] = useState<CreatorLink>();
  const { mutate: deleteLink, isPending: isDeleting } =
    useDeleteCreatorLinkMutation(creatorLinksClient);
  const [rowsPerPage, setRowsPerPage] = useState(DEFAULT_ROWS_PER_PAGE);

  const { data, error, isPending, refetch, hasNextPage, fetchNextPage } =
    useCreatorLinksInfiniteQuery(creatorLinksClient, {
      ownerGroupId: group?.id,
      status: 'active',
      pageSize: rowsPerPage,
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

  if (error) {
    return <LoadError onReload={() => refetch()} />;
  }

  if (isPending) {
    return (
      <div className='flex justify-center padding-large'>
        <ProgressCircle
          variant='Indeterminate'
          size='Medium'
          ariaLabel={translate('Label.LoadingAvatarItemLinks')}
        />
      </div>
    );
  }

  const createLinkButton = (
    <Button variant='contained' size='large' onClick={openCreateLink}>
      {translate('Action.CreateLink')}
    </Button>
  );

  if (loadedLinkCount === 0) {
    return (
      <EmptyState
        title={translate('Header.CreateAvatarItemLinks')}
        description={translate('Description.CreateAvatarItemLinks')}
        size='large'
        illustration='shareLinks'>
        {createLinkButton}
      </EmptyState>
    );
  }

  return (
    <div className='flex flex-col gap-[var(--size-800)] width-full'>
      <div className='flex wrap gap-medium'>
        {createLinkButton}
        <Button
          variant='contained'
          color='secondary'
          size='large'
          component={NextLink}
          href={analyticsUrl}>
          {translate('Action.ViewAnalytics')}
        </Button>
      </div>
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
    </div>
  );
};

export default withTranslation(MarketplaceShareLinkList, [
  TranslationNamespace.Controls,
  TranslationNamespace.ShareLinksManagement,
]);
