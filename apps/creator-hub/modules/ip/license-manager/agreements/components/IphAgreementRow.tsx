import type { FunctionComponent, MouseEvent } from 'react';
import { useRouter } from 'next/router';
import {
  LicenseDurationType,
  LicenseType,
  type HydratedListAgreementResponse,
} from '@rbx/client-content-licensing-api/v1';
import { Locale, useLocalization, useTranslation } from '@rbx/intl';
import { Skeleton, TableCell, Typography } from '@rbx/ui';
import useTranslationWrapper from '@modules/analytics-translations/useTranslationWrapper';
import { formatDate } from '@modules/miscellaneous/utils/dateUtils';
import CellError from '../../../components/error/CellError';
import IpTableCellLink from '../../../components/IpTableCellLink';
import IpTableRow from '../../../components/IpTableRow';
import { useIpFamilyQuery } from '../../../ipFamilies/hooks/ipFamily';
import AgreementBadgeCell from '../../contentBadges/components/AgreementBadgeCell';
import { useGetAccountOwnerCreator } from '../../creatorAgreements/hooks/useGetAccountOwnerCreator';
import { useIpListingQuery } from '../../ipListings/hooks/ipListings';
import { IPH_AGREEMENT_DETAILS_HREF } from '../../urls';
import { getAgreementTargetOwnerType } from '../../utils/agreementCreator';
import { normalizeCreatorType } from '../../utils/creatorName';
import { getLicenseTypeTableLabel } from '../../utils/licenseTypeTableLabelKeys';
import { licenseUsesUniverseAgreementTarget } from '../../utils/licenseUsesUniverseAgreementTarget';
import { LicenseManagerClickEvent, useLicenseManagerLogger } from '../../utils/logger';
import { getDateRangeLabel } from '../../utils/timeLimitedLicense';
import { NO_GAME_FOUND_FOR_ID, useDebouncedGameDetails } from '../hooks/games';
import useMarketplaceAgreementAssetCount from '../hooks/useMarketplaceAgreementAssetCount';
import CreationCell from './CreationCell';
import IphAgreementStatusLabel from './IphAgreementStatusLabel';
import LicenseCell from './LicenseCell';
import MarketplaceAgreementAssetCount from './MarketplaceAgreementAssetCount';
import useSharedAgreementRowStyles, {
  AGREEMENT_ROW_THUMBNAIL_GRID_FIRST_COL_WIDTH_PX,
  AGREEMENT_ROW_THUMBNAIL_SKELETON_CLASSNAME,
  AGREEMENT_ROW_THUMBNAIL_SKELETON_HEIGHT_PX,
} from './SharedAgreementRow.styles';

interface IphAgreementRowProps {
  agreement: HydratedListAgreementResponse;
  showBadgeColumn?: boolean;
}

const IPH_AGREEMENTS_TABLE_COLUMN_COUNT = 6;

const IphAgreementRow: FunctionComponent<IphAgreementRowProps> = ({
  agreement,
  showBadgeColumn = false,
}) => {
  const router = useRouter();
  const { locale } = useLocalization();
  const translation = useTranslation();
  const { translate } = translation;
  const { tPendingTranslation } = useTranslationWrapper(translation);
  const {
    classes: { twoColumnGrid },
  } = useSharedAgreementRowStyles();
  const { logEvent } = useLicenseManagerLogger();
  const columnCount = IPH_AGREEMENTS_TABLE_COLUMN_COUNT + (showBadgeColumn ? 1 : 0);

  const handleLinkClick = (event: MouseEvent<HTMLAnchorElement>) => {
    const agreementId = agreement.id;
    if (!agreementId) {
      return;
    }
    logEvent(LicenseManagerClickEvent.IphAgreementsTableViewAgreementClickEvent, {
      agreementId,
    });
    if (event.altKey || event.ctrlKey || event.metaKey || event.shiftKey || event.button !== 0) {
      return;
    }
    event.preventDefault();
    void router.push(IPH_AGREEMENT_DETAILS_HREF(agreementId));
  };

  const license = agreement.license;
  const isInternalLicense = license?.licenseType === LicenseType.InternalLicense;
  const isAvatarItemAgreement =
    license?.licenseType === LicenseType.MarketplaceSale || isInternalLicense;
  const usesUniverseTarget = licenseUsesUniverseAgreementTarget(
    license?.licenseType,
    agreement.agreementTargets?.[0]?.contentType,
  );
  const ipListingRequest = useIpListingQuery(license?.listingId ?? undefined);
  const ipFamilyRequest = useIpFamilyQuery(ipListingRequest.data?.ipFamilyId ?? undefined);
  const universeId = usesUniverseTarget
    ? Number(agreement.agreementTargets?.[0]?.contentId)
    : undefined;
  const gameDetailsRequest = useDebouncedGameDetails(universeId);
  const marketplaceAssetCount = useMarketplaceAgreementAssetCount({
    hydratedCount: agreement.revenueTargetCounts?.revenueTargetsCount,
    licenseType: license?.licenseType,
  });
  const agreementTarget = agreement.agreementTargets?.[0];
  const agreementTargetOwnerType = getAgreementTargetOwnerType(agreementTarget?.contentType);
  const shouldResolveMarketplaceCreator =
    isAvatarItemAgreement && agreementTargetOwnerType !== undefined && !!agreementTarget?.contentId;
  const marketplaceCreatorRequest = useGetAccountOwnerCreator({
    ownerId: agreementTarget?.contentId ?? undefined,
    ownerType: agreementTargetOwnerType,
    enabled: shouldResolveMarketplaceCreator,
  });
  const isRowPending =
    ipListingRequest.isPending ||
    ipFamilyRequest.isPending ||
    (usesUniverseTarget && gameDetailsRequest.isPending) ||
    marketplaceAssetCount.isPending ||
    (shouldResolveMarketplaceCreator && marketplaceCreatorRequest.isPending);

  if (
    ipListingRequest.isError ||
    ipFamilyRequest.isError ||
    (usesUniverseTarget &&
      (gameDetailsRequest.isError || gameDetailsRequest.data === NO_GAME_FOUND_FOR_ID))
  ) {
    return (
      <IpTableRow>
        <TableCell colSpan={columnCount}>
          <CellError />
        </TableCell>
      </IpTableRow>
    );
  }

  if (isRowPending) {
    const badgeSkeletonCell = showBadgeColumn ? (
      <TableCell>
        <Skeleton variant='text' animate width='60%' />
      </TableCell>
    ) : null;

    return (
      <IpTableRow>
        <TableCell>
          <div className={twoColumnGrid}>
            <Skeleton
              variant='rectangular'
              animate
              width={AGREEMENT_ROW_THUMBNAIL_GRID_FIRST_COL_WIDTH_PX}
              height={AGREEMENT_ROW_THUMBNAIL_SKELETON_HEIGHT_PX}
              className={AGREEMENT_ROW_THUMBNAIL_SKELETON_CLASSNAME}
            />
            <div>
              <Skeleton variant='text' animate width='50%' />
              <Skeleton variant='text' animate width='50%' />
            </div>
          </div>
        </TableCell>
        <TableCell>
          <div className={twoColumnGrid}>
            <Skeleton
              variant='rectangular'
              animate
              width={AGREEMENT_ROW_THUMBNAIL_GRID_FIRST_COL_WIDTH_PX}
              height={AGREEMENT_ROW_THUMBNAIL_SKELETON_HEIGHT_PX}
              className={AGREEMENT_ROW_THUMBNAIL_SKELETON_CLASSNAME}
            />
            <div>
              <Skeleton variant='text' animate width='70%' />
            </div>
          </div>
        </TableCell>
        <TableCell>
          <Skeleton variant='text' animate width='50%' />
        </TableCell>
        <TableCell>
          <Skeleton variant='text' animate width='60%' />
        </TableCell>
        {badgeSkeletonCell}
        <TableCell>
          <Skeleton variant='text' animate width='50%' />
        </TableCell>
        <TableCell>
          <Skeleton variant='text' animate width='50%' />
        </TableCell>
      </IpTableRow>
    );
  }

  const listing = ipListingRequest.data;
  const ipFamily = ipFamilyRequest.data;
  const gameData =
    usesUniverseTarget &&
    gameDetailsRequest.data != null &&
    gameDetailsRequest.data !== NO_GAME_FOUND_FOR_ID
      ? gameDetailsRequest.data
      : undefined;

  if (
    !license ||
    !listing ||
    !ipFamily ||
    (!isInternalLicense && listing.thumbnailAssetIds?.[0] === undefined) ||
    (usesUniverseTarget && (gameData?.id === undefined || gameData.name === undefined))
  ) {
    return (
      <IpTableRow>
        <TableCell colSpan={columnCount}>
          <CellError />
        </TableCell>
      </IpTableRow>
    );
  }

  const thumbnailAssetId = listing.thumbnailAssetIds?.[0];
  const licenseName = license.name ?? '';
  const agreementDetailsHref =
    agreement.id === null || agreement.id === undefined
      ? undefined
      : IPH_AGREEMENT_DETAILS_HREF(agreement.id);
  const agreementLink = (label?: string) =>
    agreementDetailsHref ? (
      <IpTableCellLink href={agreementDetailsHref} label={label} onClick={handleLinkClick} />
    ) : null;
  const badgeCell = showBadgeColumn ? (
    <TableCell className='relative'>
      {agreementLink()}
      <AgreementBadgeCell agreement={agreement} />
    </TableCell>
  ) : null;

  return (
    <IpTableRow isInteractive={agreementDetailsHref !== undefined}>
      <TableCell className='relative'>
        {agreementLink(license.name ?? translate('Label.Unknown'))}
        {gameData?.id !== undefined && gameData.name !== undefined ? (
          <CreationCell
            universeId={gameData.id}
            universeName={gameData.name}
            creatorName={gameData.creator?.name ?? ''}
            creatorType={normalizeCreatorType(gameData.creator?.type)}
            hasVerifiedBadge={gameData.creator?.hasVerifiedBadge === true}
          />
        ) : isAvatarItemAgreement ? (
          <MarketplaceAgreementAssetCount
            assetCount={marketplaceAssetCount.assetCount}
            creatorName={marketplaceCreatorRequest.data?.creatorName}
            creatorType={marketplaceCreatorRequest.data?.creatorType}
            hasVerifiedBadge={marketplaceCreatorRequest.data?.hasVerifiedBadge}
            isError={marketplaceAssetCount.isError}
          />
        ) : (
          <Typography variant='body2' color='primary'>
            {translate('Label.NotApplicable')}
          </Typography>
        )}
      </TableCell>
      <TableCell className='relative'>
        {agreementLink()}
        <LicenseCell thumbnailAssetId={thumbnailAssetId} licenseName={licenseName} />
      </TableCell>
      <TableCell className='relative'>
        {agreementLink()}
        <Typography variant='body2' color='primary'>
          {getLicenseTypeTableLabel(license.licenseType, translate, tPendingTranslation)}
        </Typography>
      </TableCell>
      <TableCell className='relative'>
        {agreementLink()}
        <IphAgreementStatusLabel agreement={agreement} isCompact />
      </TableCell>
      {badgeCell}
      <TableCell className='relative'>
        {agreementLink()}
        <Typography variant='body2' color='primary'>
          {license.licenseDuration?.durationType === LicenseDurationType.TimeLimited
            ? getDateRangeLabel(agreement.startTime, agreement.endTime, locale ?? Locale.English)
            : translate('Label.Perpetual')}
        </Typography>
      </TableCell>
      <TableCell className='relative'>
        {agreementLink()}
        <Typography variant='body2' color='primary'>
          {agreement.updatedAt
            ? formatDate(agreement.updatedAt, locale ?? Locale.English)
            : translate('Label.Unknown')}
        </Typography>
      </TableCell>
    </IpTableRow>
  );
};

export default IphAgreementRow;
