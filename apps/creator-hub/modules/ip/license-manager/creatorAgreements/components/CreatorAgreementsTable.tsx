import type { FunctionComponent } from 'react';
import Link from 'next/link';
import type { AgreementStatus } from '@rbx/client-content-licensing-api/v1';
import { useFlag } from '@rbx/flags';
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
  TableRow,
} from '@rbx/ui';
import {
  isAvatarItemLicensingEnabled as isAvatarItemLicensingEnabledFlag,
  isInGameSalesLicensingEnabled as isInGameSalesLicensingEnabledFlag,
} from '@generated/flags/contentLicensing';
import EmptyState from '@modules/miscellaneous/components/EmptyState/EmptyState';
import EmptyStateBorder from '@modules/miscellaneous/components/EmptyState/EmptyStateBorder';
import IpLoadError from '../../../components/error/IpLoadError';
import {
  IP_AGREEMENTS_TABLE_BADGE_COL_WIDTH_PX,
  IP_AGREEMENTS_TABLE_CREATION_COL_WIDTH_PX,
  IP_AGREEMENTS_TABLE_DURATION_COL_WIDTH_PX,
  IP_AGREEMENTS_TABLE_LAST_UPDATED_COL_WIDTH_PX,
  IP_AGREEMENTS_TABLE_LICENSE_COL_WIDTH_PX,
  IP_AGREEMENTS_TABLE_LICENSE_TYPE_COL_WIDTH_PX,
  IP_AGREEMENTS_TABLE_REVENUE_SHARE_COL_WIDTH_PX,
  IP_AGREEMENTS_TABLE_REVENUE_SHARE_TIMING_COL_WIDTH_PX,
  IP_AGREEMENTS_TABLE_STATUS_COL_WIDTH_PX,
} from '../../agreements/components/IpAgreementsTable.style';
import { hasBadgeColumn } from '../../contentBadges/contentBadges';
import { useContentBadgeCopy } from '../../contentBadges/hooks/useContentBadgeCopy';
import { useContentBadgesEnabled } from '../../contentBadges/hooks/useContentBadgesEnabled';
import { LICENSE_TYPE_TABLE_HEADER_KEY } from '../../utils/licenseTypeTableLabelKeys';
import type { LicenseManagerImpressionEvent } from '../../utils/logger';
import { useLicenseManagerLoggerLogOnce } from '../../utils/logger';
import { creatorAgreementTabsConfig, type EmptyStateKeys } from '../constants';
import { useGetCreatorAgreementsByStatus } from '../hooks/useGetCreatorAgreementsByStatus';
import CreatorAgreementRow from './CreatorAgreementRow';

const useStyles = makeStyles()({
  loading: {
    display: 'flex',
    justifyContent: 'center',
    alignItems: 'center',
    height: 200,
  },
  emptyStateContainer: {
    marginTop: 24,
  },
  tableHeaders: {
    whiteSpace: 'nowrap',
  },
});

const getAgreementEnumsForTab = (tabKey: string | undefined): AgreementStatus[] => {
  const filter = creatorAgreementTabsConfig.find((config) => config.keyName === tabKey);
  return filter?.statusEnums ?? [];
};

const getEmptyStateKeysForTab = (tabKey: string | undefined): EmptyStateKeys => {
  const filter = creatorAgreementTabsConfig.find((config) => config.keyName === tabKey);
  return filter?.translationKeys ?? { headingKey: '', descriptionKey: '', button: undefined };
};

const getEmptyStateImpressionEventForTab = (
  tabKey: string | undefined,
): LicenseManagerImpressionEvent | undefined => {
  const filter = creatorAgreementTabsConfig.find((config) => config.keyName === tabKey);
  return filter?.emptyTableImpressionEvent ?? undefined;
};

/**
 * This component displays a table of agreements that the creator manages,
 * grouped in tabs based on the status of the agreement.
 *
 * Tabs: Offers, My Requests, Active, Inactive.
 */

interface CreatorAgreementsTableProps {
  selectedTab?: string;
}

const CreatorAgreementsTable: FunctionComponent<CreatorAgreementsTableProps> = ({
  selectedTab,
}) => {
  const { translate } = useTranslation();
  const { classes } = useStyles();
  const { logOnce } = useLicenseManagerLoggerLogOnce();
  const { ready: isInGameSalesLicensingFlagReady, value: inGameSalesLicensingFlagValue } = useFlag(
    isInGameSalesLicensingEnabledFlag,
  );
  const { ready: isAvatarItemLicensingFlagReady, value: avatarItemLicensingFlagValue } = useFlag(
    isAvatarItemLicensingEnabledFlag,
  );
  const isInGameSalesLicensingEnabled = inGameSalesLicensingFlagValue ?? false;
  const isAvatarItemLicensingEnabled = avatarItemLicensingFlagValue ?? false;
  const showLicenseTypeColumn = isInGameSalesLicensingEnabled || isAvatarItemLicensingEnabled;
  const isContentBadgesEnabled = useContentBadgesEnabled();
  const showBadgeColumn = isContentBadgesEnabled && hasBadgeColumn(selectedTab);
  const { columnHeader: badgeColumnHeader } = useContentBadgeCopy();

  const creatorAgreementsRequest = useGetCreatorAgreementsByStatus({
    agreementStatus: getAgreementEnumsForTab(selectedTab),
  });

  if (
    creatorAgreementsRequest.isPending ||
    !isInGameSalesLicensingFlagReady ||
    !isAvatarItemLicensingFlagReady
  ) {
    return (
      <div className={classes.loading}>
        <CircularProgress />
      </div>
    );
  }

  if (creatorAgreementsRequest.isError) {
    return <IpLoadError error={creatorAgreementsRequest.error} />;
  }

  const { agreements } = creatorAgreementsRequest.data;

  if (agreements.length === 0) {
    const impressionEvent = getEmptyStateImpressionEventForTab(selectedTab);
    if (impressionEvent) {
      logOnce(impressionEvent);
    }

    const emptyTableKeys = getEmptyStateKeysForTab(selectedTab);

    return (
      <div className={classes.emptyStateContainer}>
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
            {showLicenseTypeColumn && (
              <TableCell width={`${IP_AGREEMENTS_TABLE_LICENSE_TYPE_COL_WIDTH_PX}px`}>
                {translate(LICENSE_TYPE_TABLE_HEADER_KEY)}
              </TableCell>
            )}
            <TableCell width={`${IP_AGREEMENTS_TABLE_DURATION_COL_WIDTH_PX}px`}>
              {translate('Label.Duration')}
            </TableCell>
            <TableCell width={`${IP_AGREEMENTS_TABLE_REVENUE_SHARE_COL_WIDTH_PX}px`}>
              {translate('Label.RevenueShare')}
            </TableCell>
            <TableCell width={`${IP_AGREEMENTS_TABLE_REVENUE_SHARE_TIMING_COL_WIDTH_PX}px`}>
              {translate('Label.RevenueShareTiming')}
            </TableCell>
            <TableCell width={`${IP_AGREEMENTS_TABLE_STATUS_COL_WIDTH_PX}px`}>
              {translate('Label.Status')}
            </TableCell>
            {showBadgeColumn && (
              <TableCell width={`${IP_AGREEMENTS_TABLE_BADGE_COL_WIDTH_PX}px`}>
                {badgeColumnHeader}
              </TableCell>
            )}
            {!isAvatarItemLicensingEnabled && (
              <TableCell width={`${IP_AGREEMENTS_TABLE_LAST_UPDATED_COL_WIDTH_PX}px`}>
                {translate('Label.LastUpdated')}
              </TableCell>
            )}
          </TableRow>
        </TableHead>
        <TableBody>
          {agreements.map((agreement) => (
            <CreatorAgreementRow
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

export default CreatorAgreementsTable;
