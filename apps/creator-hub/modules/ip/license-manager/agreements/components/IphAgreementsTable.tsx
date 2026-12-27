import type { ReactElement } from 'react';
import { useState } from 'react';
import Link from 'next/link';
import { useTranslation } from '@rbx/intl';
import {
  Button,
  CircularProgress,
  makeStyles,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TablePagination,
  TableRow,
} from '@rbx/ui';
import useTranslationWrapper from '@modules/analytics-translations/useTranslationWrapper';
import { translationKey } from '@modules/analytics-translations/wrapperFunctions';
import EmptyState from '@modules/miscellaneous/components/EmptyState/EmptyState';
import EmptyStateBorder from '@modules/miscellaneous/components/EmptyState/EmptyStateBorder';
import { TranslationNamespace } from '@modules/miscellaneous/localization';
import IpLoadError from '../../../components/error/IpLoadError';
import { hasBadgeColumn } from '../../contentBadges/contentBadges';
import { useContentBadgeCopy } from '../../contentBadges/hooks/useContentBadgeCopy';
import { useContentBadgesEnabled } from '../../contentBadges/hooks/useContentBadgesEnabled';
import type { EmptyStateKeys } from '../../creatorAgreements/constants';
import { useIpListingsQuery } from '../../ipListings/hooks/ipListings';
import { IP_LISTINGS_HREF, IP_MATCHES_HREF } from '../../urls';
import { LICENSE_TYPE_TABLE_HEADER_KEY } from '../../utils/licenseTypeTableLabelKeys';
import {
  LicenseManagerClickEvent,
  LicenseManagerImpressionEvent,
  useLicenseManagerLogger,
  useLicenseManagerLoggerLogOnce,
} from '../../utils/logger';
import useAgreementFilters from '../hooks/useAgreementFilters';
import { useGetIphAgreementsByStatus } from '../hooks/useGetIphAgreementsByStatus';
import { AgreementFilterKeys, isAgreementFilterKey } from '../utils/constants';
import AgreementTableFilters, { getAgreementEnumsForFilter } from './AgreementTableFilters';
import {
  IP_AGREEMENTS_TABLE_BADGE_COL_WIDTH_PX,
  IP_AGREEMENTS_TABLE_CREATION_COL_WIDTH_PX,
  IP_AGREEMENTS_TABLE_DURATION_COL_WIDTH_PX,
  IP_AGREEMENTS_TABLE_LICENSE_TYPE_COL_WIDTH_PX,
  IP_AGREEMENTS_TABLE_LAST_UPDATED_COL_WIDTH_PX,
  IP_AGREEMENTS_TABLE_LICENSE_COL_WIDTH_PX,
  IP_AGREEMENTS_TABLE_STATUS_COL_WIDTH_PX,
} from './IpAgreementsTable.style';
import IphAgreementRow from './IphAgreementRow';

export const IPH_AGREEMENTS_TABLE_ROWS_PER_PAGE = 100;

const filterToEmptyTableKeys: { [key in AgreementFilterKeys]: EmptyStateKeys } = {
  [AgreementFilterKeys.Requests]: {
    headingKey: 'Heading.NoRequestsYet',
    descriptionKey: 'Description.NoRequestsYetIph',
    button: undefined,
  },
  [AgreementFilterKeys.Offers]: {
    headingKey: 'Heading.NoOffersYet',
    descriptionKey: 'Description.NoOffersYetIph',
    button: {
      href: IP_MATCHES_HREF,
      key: 'Button.ViewMatches',
    },
  },
  [AgreementFilterKeys.Active]: {
    headingKey: 'Heading.NoActiveAgreementsYetIph',
    descriptionKey: 'Description.NoActiveAgreementsYetIph',
    button: undefined,
  },
  [AgreementFilterKeys.Inactive]: {
    headingKey: 'Heading.NoInactiveAgreementsYetIph',
    descriptionKey: 'Description.NoInactiveAgreementsYetIph',
    button: undefined,
  },
};

const filterToEmptyTableImpressionEvent: {
  [key in AgreementFilterKeys]: LicenseManagerImpressionEvent;
} = {
  [AgreementFilterKeys.Offers]:
    LicenseManagerImpressionEvent.EmptyStateIphAgreementsTableNoOffersImpressionEvent,
  [AgreementFilterKeys.Requests]:
    LicenseManagerImpressionEvent.EmptyStateIphAgreementsTableNoRequestsImpressionEvent,
  [AgreementFilterKeys.Active]:
    LicenseManagerImpressionEvent.EmptyStateIphAgreementsTableNoActiveImpressionEvent,
  [AgreementFilterKeys.Inactive]:
    LicenseManagerImpressionEvent.EmptyStateIphAgreementsTableNoInactiveImpressionEvent,
};

const useStyles = makeStyles()({
  loading: {
    display: 'flex',
    justifyContent: 'center',
    alignItems: 'center',
    height: 200,
  },
  emptyState: {
    paddingTop: 24,
  },
  tableHeaders: {
    whiteSpace: 'nowrap',
  },
});

/**
 * This component displays a table of agreements for the IPH to manage.
 */

const IphAgreementsTable = () => {
  const translation = useTranslation();
  const { translate } = translation;
  const { translate: translateKey } = useTranslationWrapper(translation);
  const { classes } = useStyles();
  const { filtersWithCounts, effectiveSelectedFilter, setUserSelectedFilter, countsQuery } =
    useAgreementFilters();
  const { logEvent } = useLicenseManagerLogger();
  const { logOnce } = useLicenseManagerLoggerLogOnce();
  const isContentBadgesEnabled = useContentBadgesEnabled();
  const showBadgeColumn = isContentBadgesEnabled && hasBadgeColumn(effectiveSelectedFilter);
  const { columnHeader: badgeColumnHeader } = useContentBadgeCopy();

  const ipListingsReq = useIpListingsQuery();
  const iphAgreementsRequest = useGetIphAgreementsByStatus({
    agreementStatus: isAgreementFilterKey(effectiveSelectedFilter)
      ? getAgreementEnumsForFilter(effectiveSelectedFilter)
      : undefined,
  });
  const [page, setPage] = useState(0);
  // Any filter change, including one from the URL, starts back on the first page.
  const [pageFilter, setPageFilter] = useState(effectiveSelectedFilter);
  if (pageFilter !== effectiveSelectedFilter) {
    setPageFilter(effectiveSelectedFilter);
    setPage(0);
  }

  const setFilter = (filter: string | undefined) => {
    logEvent(LicenseManagerClickEvent.IphAgreementsTableSelectFilterClickEvent, {
      selectedFilter: filter ?? '',
    });
    setUserSelectedFilter(filter);
  };

  const isDataReady =
    !ipListingsReq.isPending &&
    !iphAgreementsRequest.isPending &&
    !ipListingsReq.error &&
    !iphAgreementsRequest.error;

  const ipListings = ipListingsReq.data?.listings ?? [];
  const agreements = iphAgreementsRequest.data?.agreements ?? [];
  const lastPage = Math.max(
    0,
    Math.ceil(agreements.length / IPH_AGREEMENTS_TABLE_ROWS_PER_PAGE) - 1,
  );
  const currentPage = Math.min(page, lastPage);
  const pageAgreements = agreements.slice(
    currentPage * IPH_AGREEMENTS_TABLE_ROWS_PER_PAGE,
    (currentPage + 1) * IPH_AGREEMENTS_TABLE_ROWS_PER_PAGE,
  );
  const handlePageChange = (_event: unknown, newPage: number) => {
    setPage(newPage);
  };
  // Badge-only agreements sit on hidden listings that the listings call leaves out, and failed
  // counts read as 0.
  const hasAgreements =
    agreements.length > 0 || filtersWithCounts.some((filter) => filter.count > 0);
  const showCreateLicenseEmptyState =
    ipListings.length === 0 && !hasAgreements && !countsQuery.isError;
  const resolvedFilter: AgreementFilterKeys = isAgreementFilterKey(effectiveSelectedFilter)
    ? effectiveSelectedFilter
    : AgreementFilterKeys.Offers;
  const emptyTableKeys = filterToEmptyTableKeys[resolvedFilter];

  // Check if only the agreements table is loading (filters can stay visible)
  const isTableContentLoading = iphAgreementsRequest.isPending;

  if (isDataReady) {
    if (showCreateLicenseEmptyState) {
      logOnce(
        LicenseManagerImpressionEvent.EmptyStateIphAgreementsTableCreateLicenseImpressionEvent,
      );
    } else if (agreements.length === 0) {
      const impressionEvent = filterToEmptyTableImpressionEvent[resolvedFilter];
      logOnce(impressionEvent);
    }
  }

  // Show full loading state only when initial data (listings, counts) is loading
  if (ipListingsReq.isPending || countsQuery.isPending) {
    return (
      <div className={classes.loading}>
        <CircularProgress />
      </div>
    );
  }

  if (ipListingsReq.isLoadingError || iphAgreementsRequest.isLoadingError) {
    return (
      <IpLoadError
        error={ipListingsReq.isLoadingError ? ipListingsReq.error : iphAgreementsRequest.error}
      />
    );
  }

  if (showCreateLicenseEmptyState) {
    return (
      <EmptyStateBorder>
        <EmptyState
          size='small'
          title={translate('Heading.NoLicenseAgreementsMadeYet')}
          description={translate('Description.NoLicenseAgreementsMadeYet')}>
          <Button component={Link} href={IP_LISTINGS_HREF} variant='contained' color='primaryBrand'>
            {translate('Button.CreateLicense')}
          </Button>
        </EmptyState>
      </EmptyStateBorder>
    );
  }

  // Render table content based on loading/data state
  const renderTableContent = (): ReactElement => {
    if (isTableContentLoading) {
      return (
        <div className={classes.loading}>
          <CircularProgress />
        </div>
      );
    }

    if (agreements.length === 0) {
      return (
        <div className={classes.emptyState}>
          <EmptyStateBorder>
            <EmptyState
              size='small'
              title={translate(emptyTableKeys.headingKey)}
              description={translate(emptyTableKeys.descriptionKey)}>
              {emptyTableKeys.button && (
                <Button
                  component={Link}
                  href={emptyTableKeys.button.href}
                  variant='contained'
                  color='primaryBrand'>
                  {translate(emptyTableKeys.button.key)}
                </Button>
              )}
            </EmptyState>
          </EmptyStateBorder>
        </div>
      );
    }

    const badgeHeaderCell = showBadgeColumn ? (
      <TableCell width={`${IP_AGREEMENTS_TABLE_BADGE_COL_WIDTH_PX}px`}>
        {badgeColumnHeader}
      </TableCell>
    ) : null;

    return (
      <TableContainer>
        <Table>
          <TableHead>
            <TableRow className={classes.tableHeaders}>
              <TableCell width={`${IP_AGREEMENTS_TABLE_CREATION_COL_WIDTH_PX}px`}>
                {translate('Label.Creation')}
              </TableCell>
              <TableCell width={`${IP_AGREEMENTS_TABLE_LICENSE_COL_WIDTH_PX}px`}>
                {translate('Label.License')}
              </TableCell>
              <TableCell width={`${IP_AGREEMENTS_TABLE_LICENSE_TYPE_COL_WIDTH_PX}px`}>
                {translate(LICENSE_TYPE_TABLE_HEADER_KEY)}
              </TableCell>
              <TableCell width={`${IP_AGREEMENTS_TABLE_STATUS_COL_WIDTH_PX}px`}>
                {translate('Label.Status')}
              </TableCell>
              {badgeHeaderCell}
              <TableCell width={`${IP_AGREEMENTS_TABLE_DURATION_COL_WIDTH_PX}px`}>
                {translate('Label.Duration')}
              </TableCell>
              <TableCell width={`${IP_AGREEMENTS_TABLE_LAST_UPDATED_COL_WIDTH_PX}px`}>
                {translate('Label.LastUpdated')}
              </TableCell>
            </TableRow>
          </TableHead>
          <TableBody>
            {pageAgreements.map((agreement) => (
              <IphAgreementRow
                key={agreement.id}
                agreement={agreement}
                showBadgeColumn={showBadgeColumn}
              />
            ))}
          </TableBody>
        </Table>
      </TableContainer>
    );
  };

  return (
    <>
      <AgreementTableFilters
        selectedFilter={effectiveSelectedFilter}
        onFilterChange={setFilter}
        filtersWithCounts={filtersWithCounts}
      />
      {renderTableContent()}
      {!isTableContentLoading && agreements.length > IPH_AGREEMENTS_TABLE_ROWS_PER_PAGE && (
        <TablePagination
          component='div'
          count={agreements.length}
          page={currentPage}
          rowsPerPage={IPH_AGREEMENTS_TABLE_ROWS_PER_PAGE}
          rowsPerPageOptions={[]}
          onPageChange={handlePageChange}
          labelDisplayedRows={({ from, to, count }) =>
            translateKey(translationKey('Label.PageRange', TranslationNamespace.Table), {
              pageRange: `${from}-${to}`,
              totalPageCount: `${count}`,
            })
          }
        />
      )}
    </>
  );
};

export default IphAgreementsTable;
