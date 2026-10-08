import type { FunctionComponent } from 'react';
import React, { useCallback, useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/router';
import type {
  AffiliateLink,
  CreateAffiliateLinkResponseAffiliateLink,
} from '@rbx/client-affiliate-links-api/v1';
import { useTranslation, withTranslation } from '@rbx/intl';
import { Grid, Button, useSnackbar, LinearProgress, makeStyles } from '@rbx/ui';
import AffiliateProgramBanner from '@modules/affiliate-program/components/AffiliateProgramBanner';
import ShareLinksSubTab from '@modules/analytics-home-page/ShareLinksTab/ShareLinksSubTab';
import AnalyticsQueryParams from '@modules/charts-generic/enums/AnalyticsQueryParams';
import type { GenericTablePaginationSpec } from '@modules/charts-generic/tables/GenericTablePagination';
import type { CreatorLink } from '@modules/clients/creatorLinks';
import itemconfigurationClient from '@modules/clients/itemconfiguration';
import universesClient from '@modules/clients/universes';
import LoadError from '@modules/miscellaneous/error/LoadError';
import { useQueryParams } from '@modules/miscellaneous/hooks';
import { TranslationNamespace } from '@modules/miscellaneous/localization';
import { readQueryValue } from '@modules/miscellaneous/utils/queryToString';
import { useCurrentGroup } from '@modules/providers/groups/GroupsProvider';
import { useGetAffiliateLinks } from '@modules/react-query/affiliateLinks';
import useGetMetadata from '@modules/react-query/itemConfiguration/itemConfigurationQueries';
import MarketplaceShareLinkList from './MarketplaceShareLinkList';
import ShareLinkDialog from './ShareLinkDialog';
import ShareLinkEmptyState from './ShareLinkEmptyState';
import ShareLinkTable from './ShareLinkTable';
import ShareLinkType from './ShareLinkType';
import ShareLinkTypeChips from './ShareLinkTypeChips';

const useStyles = makeStyles()(() => {
  return {
    loading: {
      width: '50%',
    },
  };
});

const linkTypeQueryParamKeys = [AnalyticsQueryParams.ShareLinksTab] as const;
const ROWS_PER_PAGE_OPTIONS = [10, 25, 50, 100];

const ShareLinkContainer: FunctionComponent = () => {
  const { translate } = useTranslation();
  const { enqueue } = useSnackbar();
  const group = useCurrentGroup();
  const {
    classes: { loading },
  } = useStyles();
  const { query } = useRouter();
  const { data: collectiblesMetadata, isPending: isMetadataPending } =
    useGetMetadata(itemconfigurationClient);
  const isMarketplaceAffiliateLinkUiEnabled =
    collectiblesMetadata !== undefined &&
    'isMarketplaceAffiliateLinkUiEnabled' in collectiblesMetadata &&
    collectiblesMetadata.isMarketplaceAffiliateLinkUiEnabled === true;

  const [linkTypeQuery, setLinkTypeQuery] = useQueryParams(linkTypeQueryParamKeys);
  const selectedLinkType =
    readQueryValue(linkTypeQuery[AnalyticsQueryParams.ShareLinksTab]) ===
    ShareLinksSubTab.MarketplaceLinks
      ? ShareLinkType.Marketplace
      : ShareLinkType.Experience;
  const linkType = isMarketplaceAffiliateLinkUiEnabled
    ? selectedLinkType
    : ShareLinkType.Experience;

  const onSelectLinkType = useCallback(
    (type: ShareLinkType) => {
      setLinkTypeQuery({
        [AnalyticsQueryParams.ShareLinksTab]:
          type === ShareLinkType.Marketplace ? ShareLinksSubTab.MarketplaceLinks : null,
      });
    },
    [setLinkTypeQuery],
  );

  const getAnalyticsUrl = (subTab: ShareLinksSubTab) => {
    const params = new URLSearchParams({ tab: 'ShareLinks' });
    if (subTab !== ShareLinksSubTab.ExperienceLinks) {
      params.set(AnalyticsQueryParams.ShareLinksTab, subTab);
    }
    if (typeof query.groupId === 'string') {
      params.set('groupId', query.groupId);
    }
    return `/dashboard/analytics?${params.toString()}`;
  };

  const [createDialogOpen, setCreateDialogOpen] = useState(false);
  const [currentPage, setCurrentPage] = useState(0);
  const [rowsPerPage, setRowsPerPage] = useState(10);
  const [pageTokens, setPageTokens] = useState<[undefined, ...string[]]>([undefined]);
  const [existingAffiliateLink, setExistingAffiliateLink] = useState<AffiliateLink | undefined>(
    undefined,
  );
  const [createdAffiliateLink, setCreatedAffiliateLink] =
    useState<CreateAffiliateLinkResponseAffiliateLink>();
  const [createdMarketplaceShareUrl, setCreatedMarketplaceShareUrl] = useState<string>();
  const { data, refetch, error, isPending } = useGetAffiliateLinks({
    maxPageSize: rowsPerPage,
    pageToken: pageTokens[currentPage],
    groupId: group?.id,
  });

  useEffect(() => {
    if (currentPage === 0) {
      if (data?.nextPageToken) {
        // oxlint-disable-next-line react/set-state-in-effect -- pre-existing pagination token sync
        setPageTokens([undefined, data.nextPageToken]);
      } else {
        // oxlint-disable-next-line react/set-state-in-effect -- pre-existing pagination token sync
        setPageTokens([undefined]);
      }
    }
  }, [currentPage, data?.nextPageToken]);

  const count = useMemo(() => {
    const current = data?.totalCount ?? 0;
    const nextPageMax = (currentPage + 1) * rowsPerPage;
    if (data?.nextPageToken && nextPageMax > current) {
      return nextPageMax;
    }
    return current;
  }, [currentPage, data?.nextPageToken, data?.totalCount, rowsPerPage]);

  useEffect(() => {
    const nextPageToken = data?.nextPageToken;
    if (typeof nextPageToken === 'string') {
      // oxlint-disable-next-line react/set-state-in-effect -- pre-existing pagination token sync
      setPageTokens((prevPageTokens) => [...prevPageTokens, nextPageToken]);
    }
  }, [data?.nextPageToken]);

  const shareLinks = data?.affiliateLinks;
  const hasShareLinks = shareLinks && shareLinks.length > 0;

  const getUniverseId = useCallback(async (placeId: number) => {
    try {
      const results = await universesClient.getUniverseContainingPlace(placeId);
      return results?.universeId ?? null;
    } catch {
      return null;
    }
  }, []);

  const copyLink = useCallback(
    (url: string) => {
      void navigator.clipboard.writeText(url);
      enqueue({
        message: translate('Label.CopiedToClipboard'),
        autoHide: true,
        anchorOrigin: { vertical: 'bottom', horizontal: 'center' },
      });
    },
    [enqueue, translate],
  );

  const editLink = useCallback((affiliateLink: AffiliateLink) => {
    setCreatedAffiliateLink(undefined);
    setExistingAffiliateLink(affiliateLink);
    setCreateDialogOpen(true);
  }, []);

  const onCreateLink = useCallback(() => {
    setCreatedAffiliateLink(undefined);
    setCreatedMarketplaceShareUrl(undefined);
    setExistingAffiliateLink(undefined);
    setCreateDialogOpen(true);
  }, []);

  const pagination: GenericTablePaginationSpec = useMemo(
    () => ({
      page: currentPage,
      total: count,
      pageSize: rowsPerPage,
      pageSizeOptions: ROWS_PER_PAGE_OPTIONS,
      setPageSize: (newPageSize: number) => {
        setRowsPerPage(newPageSize);
        setCurrentPage(0);
        setPageTokens([undefined]);
      },
      onNextPage: () => setCurrentPage((page) => page + 1),
      onPreviousPage: () => setCurrentPage((page) => Math.max(0, page - 1)),
      hasNext: Boolean(data?.nextPageToken),
      hasPrevious: currentPage > 0,
    }),
    [count, currentPage, data?.nextPageToken, rowsPerPage],
  );

  const onCreateMarketplaceLink = useCallback((link: CreatorLink) => {
    if (link.shareUrl) {
      setCreatedMarketplaceShareUrl(link.shareUrl);
    } else {
      setCreateDialogOpen(false);
    }
  }, []);

  const onCreateOrUpdateLink = useCallback(() => {
    setCurrentPage(0);
    setPageTokens([undefined]);
    void refetch();
  }, [refetch]);

  const isExperience = linkType === ShareLinkType.Experience;

  const pageLoading = (
    <Grid container flex='1' justifyContent='center' alignItems='center'>
      <LinearProgress title={translate('Label.Loading')} classes={{ root: loading }} />
    </Grid>
  );

  if (isMetadataPending && selectedLinkType === ShareLinkType.Marketplace) {
    return pageLoading;
  }

  let experienceListContent: React.ReactNode;
  if (error) {
    experienceListContent = (
      <Grid>
        <LoadError onReload={refetch} />
      </Grid>
    );
  } else if (isPending) {
    experienceListContent = pageLoading;
  } else if (hasShareLinks) {
    experienceListContent = (
      <Grid container gap='32px'>
        <Grid container gap='12px'>
          <Button onClick={onCreateLink} variant='contained' size='large'>
            {translate('Action.CreateLink')}
          </Button>
          <Button
            variant='contained'
            color='secondary'
            size='large'
            component={Link}
            href={getAnalyticsUrl(ShareLinksSubTab.ExperienceLinks)}>
            {translate('Action.ViewAnalytics')}
          </Button>
        </Grid>
        <ShareLinkTable
          copyLink={copyLink}
          editLink={editLink}
          shareLinks={shareLinks}
          pagination={pagination}
        />
      </Grid>
    );
  } else {
    experienceListContent = <ShareLinkEmptyState showPayoutAlert openCreateLink={onCreateLink} />;
  }

  const isExperienceLoaded = !error && !isPending;
  if (!isMarketplaceAffiliateLinkUiEnabled && !isExperienceLoaded) {
    return experienceListContent;
  }

  return (
    <Grid container gap='24px' direction='column'>
      {isMarketplaceAffiliateLinkUiEnabled && (
        <ShareLinkTypeChips value={linkType} onChange={onSelectLinkType} />
      )}
      {isExperience ? (
        <>
          {isExperienceLoaded && <AffiliateProgramBanner />}
          {experienceListContent}
        </>
      ) : (
        <MarketplaceShareLinkList
          copyLink={copyLink}
          openCreateLink={onCreateLink}
          analyticsUrl={getAnalyticsUrl(ShareLinksSubTab.MarketplaceLinks)}
        />
      )}
      <ShareLinkDialog
        copyLink={copyLink}
        isOpen={createDialogOpen}
        linkType={linkType}
        createdMarketplaceShareUrl={createdMarketplaceShareUrl}
        onCreateMarketplaceLink={onCreateMarketplaceLink}
        close={() => setCreateDialogOpen(false)}
        onCreateOrUpdateLink={onCreateOrUpdateLink}
        getUniverseId={getUniverseId}
        existingAffiliateLink={existingAffiliateLink}
        createdAffiliateLink={createdAffiliateLink}
        setCreatedAffiliateLink={setCreatedAffiliateLink}
      />
    </Grid>
  );
};

export default withTranslation(ShareLinkContainer, [
  TranslationNamespace.Error,
  TranslationNamespace.ShareLinksManagement,
]);
