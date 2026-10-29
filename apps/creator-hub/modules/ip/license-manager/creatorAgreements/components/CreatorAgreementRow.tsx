import type { FunctionComponent, MouseEvent } from 'react';
import { useRouter } from 'next/router';
import {
  LicenseDurationType,
  LicenseType,
  type HydratedListAgreementResponse,
} from '@rbx/client-content-licensing-api/v1';
import { useFlag } from '@rbx/flags';
import { Locale, useLocalization, useTranslation } from '@rbx/intl';
import { Skeleton, TableCell, Typography } from '@rbx/ui';
import {
  isAvatarItemLicensingEnabled as isAvatarItemLicensingEnabledFlag,
  isInGameSalesLicensingEnabled as isInGameSalesLicensingEnabledFlag,
} from '@generated/flags/contentLicensing';
import useTranslationWrapper from '@modules/analytics-translations/useTranslationWrapper';
import { formatRoyaltyRate } from '@modules/licenses/utils/format';
import { formatDate } from '@modules/miscellaneous/utils/dateUtils';
import CellError from '../../../components/error/CellError';
import IpTableCellLink from '../../../components/IpTableCellLink';
import IpTableRow from '../../../components/IpTableRow';
import CreationCell from '../../agreements/components/CreationCell';
import LicenseCell from '../../agreements/components/LicenseCell';
import MarketplaceAgreementAssetCount from '../../agreements/components/MarketplaceAgreementAssetCount';
import useSharedAgreementRowStyles, {
  AGREEMENT_ROW_THUMBNAIL_GRID_FIRST_COL_WIDTH_PX,
  AGREEMENT_ROW_THUMBNAIL_SKELETON_CLASSNAME,
  AGREEMENT_ROW_THUMBNAIL_SKELETON_HEIGHT_PX,
} from '../../agreements/components/SharedAgreementRow.styles';
import { NO_GAME_FOUND_FOR_ID, useDebouncedGameDetails } from '../../agreements/hooks/games';
import useMarketplaceAgreementAssetCount from '../../agreements/hooks/useMarketplaceAgreementAssetCount';
import AgreementBadgeCell from '../../contentBadges/components/AgreementBadgeCell';
import { CREATOR_AGREEMENT_DETAILS_HREF } from '../../urls';
import { getAgreementTargetOwnerType } from '../../utils/agreementCreator';
import { normalizeCreatorType } from '../../utils/creatorName';
import { getLicenseTypeTableLabel } from '../../utils/licenseTypeTableLabelKeys';
import { licenseUsesUniverseAgreementTarget } from '../../utils/licenseUsesUniverseAgreementTarget';
import { LicenseManagerClickEvent, useLicenseManagerLogger } from '../../utils/logger';
import { getRevShareTimingKey } from '../../utils/revShareTiming';
import { getDateRangeLabel } from '../../utils/timeLimitedLicense';
import { useGetAccountOwnerCreator } from '../hooks/useGetAccountOwnerCreator';
import { useGetCreatorAgreementDetails } from '../hooks/useGetCreatorAgreementDetails';
import CreatorAgreementStatusLabel from './CreatorAgreementStatusLabel';

interface CreateAgreementRowProps {
  agreement: HydratedListAgreementResponse;
  showBadgeColumn?: boolean;
}

const CREATOR_AGREEMENTS_TABLE_BASE_COLUMN_COUNT = 7;

const CreatorAgreementRow: FunctionComponent<CreateAgreementRowProps> = ({
  agreement,
  showBadgeColumn = false,
}) => {
  const router = useRouter();
  const { locale } = useLocalization();
  const translation = useTranslation();
  const { translate } = translation;
  const { tPendingTranslation } = useTranslationWrapper(translation);
  const { logEvent } = useLicenseManagerLogger();
  const {
    classes: { twoColumnGrid },
  } = useSharedAgreementRowStyles();
  const { value: inGameSalesLicensingFlagValue } = useFlag(isInGameSalesLicensingEnabledFlag);
  const { value: avatarItemLicensingFlagValue } = useFlag(isAvatarItemLicensingEnabledFlag);
  const isInGameSalesLicensingEnabled = inGameSalesLicensingFlagValue ?? false;
  const isAvatarItemLicensingEnabled = avatarItemLicensingFlagValue ?? false;
  const showLicenseTypeColumn = isInGameSalesLicensingEnabled || isAvatarItemLicensingEnabled;
  const columnCount =
    CREATOR_AGREEMENTS_TABLE_BASE_COLUMN_COUNT +
    (showLicenseTypeColumn ? 1 : 0) -
    (isAvatarItemLicensingEnabled ? 1 : 0) +
    (showBadgeColumn ? 1 : 0);

  const handleLinkClick = (event: MouseEvent<HTMLAnchorElement>) => {
    const agreementId = agreement.id;
    if (!agreementId) {
      return;
    }
    logEvent(LicenseManagerClickEvent.CreatorAgreementsTableViewAgreementClickEvent, {
      agreementId,
    });
    if (event.altKey || event.ctrlKey || event.metaKey || event.shiftKey || event.button !== 0) {
      return;
    }
    event.preventDefault();
    void router.push(CREATOR_AGREEMENT_DETAILS_HREF(agreementId));
  };

  const agreementDetailsRequest = useGetCreatorAgreementDetails({
    agreementId: agreement.id ?? undefined,
  });
  const usesUniverseTarget = licenseUsesUniverseAgreementTarget(agreement.license?.licenseType);
  const universeId =
    usesUniverseTarget && agreement.agreementTargets
      ? Number(agreement.agreementTargets?.[0]?.contentId)
      : undefined;
  const universeRequest = useDebouncedGameDetails(universeId);
  const revenueTargetCounts =
    agreement.revenueTargetCounts ?? agreementDetailsRequest.data?.agreement.revenueTargetCounts;
  const marketplaceAssetCount = useMarketplaceAgreementAssetCount({
    hydratedCount: revenueTargetCounts?.revenueTargetsCount,
    licenseType: agreement.license?.licenseType,
  });
  const agreementTarget = agreement.agreementTargets?.[0];
  const agreementTargetOwnerType = getAgreementTargetOwnerType(agreementTarget?.contentType);
  const shouldResolveMarketplaceCreator =
    agreement.license?.licenseType === LicenseType.MarketplaceSale &&
    agreementTargetOwnerType !== undefined &&
    !!agreementTarget?.contentId;
  const marketplaceCreatorRequest = useGetAccountOwnerCreator({
    ownerId: agreementTarget?.contentId ?? undefined,
    ownerType: agreementTargetOwnerType,
    enabled: shouldResolveMarketplaceCreator,
  });
  const isRowPending =
    agreementDetailsRequest.isPending ||
    (usesUniverseTarget && universeRequest.isPending) ||
    marketplaceAssetCount.isPending ||
    (shouldResolveMarketplaceCreator && marketplaceCreatorRequest.isPending);

  if (isRowPending) {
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
        {showLicenseTypeColumn && (
          <TableCell>
            <Skeleton variant='text' animate width='50%' />
          </TableCell>
        )}
        {!isAvatarItemLicensingEnabled && (
          <TableCell>
            <Skeleton variant='text' animate width='50%' />
          </TableCell>
        )}
        <TableCell>
          <Skeleton variant='text' animate width='50%' />
        </TableCell>
        <TableCell>
          <Skeleton variant='text' animate width='50%' />
        </TableCell>
        <TableCell>
          <Skeleton variant='text' animate width='60%' />
        </TableCell>
        <TableCell>
          <Skeleton variant='text' animate width='50%' />
        </TableCell>
        {showBadgeColumn && (
          <TableCell>
            <Skeleton variant='text' animate width='60%' />
          </TableCell>
        )}
      </IpTableRow>
    );
  }

  if (
    agreementDetailsRequest.isError ||
    !agreementDetailsRequest.data ||
    (usesUniverseTarget &&
      (universeRequest.isError || universeRequest.data === NO_GAME_FOUND_FOR_ID))
  ) {
    return (
      <IpTableRow>
        <TableCell colSpan={columnCount}>
          <CellError />
        </TableCell>
      </IpTableRow>
    );
  }

  const { agreement: agreementData, license, listing } = agreementDetailsRequest.data;
  const universe =
    usesUniverseTarget &&
    universeRequest.data != null &&
    universeRequest.data !== NO_GAME_FOUND_FOR_ID
      ? universeRequest.data
      : undefined;

  if (
    listing.thumbnailAssetIds?.[0] === undefined ||
    (usesUniverseTarget && (universe?.id === undefined || universe.name === undefined))
  ) {
    return (
      <IpTableRow>
        <TableCell colSpan={columnCount}>
          <CellError />
        </TableCell>
      </IpTableRow>
    );
  }

  const thumbnailAssetId = listing.thumbnailAssetIds[0];
  const agreementDetailsHref =
    agreement.id === null || agreement.id === undefined
      ? undefined
      : CREATOR_AGREEMENT_DETAILS_HREF(agreement.id);
  const agreementLink = (label?: string) =>
    agreementDetailsHref ? (
      <IpTableCellLink href={agreementDetailsHref} label={label} onClick={handleLinkClick} />
    ) : null;

  return (
    <IpTableRow isInteractive={agreementDetailsHref !== undefined}>
      <TableCell className='relative'>
        {agreementLink(license.name ?? translate('Label.Unknown'))}
        {universe?.id !== undefined && universe.name !== undefined ? (
          <CreationCell
            universeId={universe.id}
            universeName={universe.name}
            creatorName={universe.creator?.name ?? ''}
            creatorType={normalizeCreatorType(universe.creator?.type)}
          />
        ) : agreement.license?.licenseType === LicenseType.MarketplaceSale ? (
          <MarketplaceAgreementAssetCount
            assetCount={marketplaceAssetCount.assetCount}
            creatorName={marketplaceCreatorRequest.data?.creatorName}
            creatorType={marketplaceCreatorRequest.data?.creatorType}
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
        <LicenseCell thumbnailAssetId={thumbnailAssetId} licenseName={license.name ?? ''} />
      </TableCell>
      {showLicenseTypeColumn && (
        <TableCell className='relative'>
          {agreementLink()}
          <Typography variant='body2' color='primary'>
            {getLicenseTypeTableLabel(license.licenseType, translate, tPendingTranslation)}
          </Typography>
        </TableCell>
      )}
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
          {license.royaltyRate && license.royaltyRate > 0
            ? formatRoyaltyRate(license.royaltyRate)
            : translate('Label.NotMonetized')}
        </Typography>
      </TableCell>
      <TableCell className='relative'>
        {agreementLink()}
        <Typography variant='body2' color='primary'>
          {translate(getRevShareTimingKey(agreement))}
        </Typography>
      </TableCell>
      <TableCell className='relative'>
        {agreementLink()}
        <CreatorAgreementStatusLabel agreement={agreementData} isCompact />
      </TableCell>
      {showBadgeColumn && (
        <TableCell className='relative'>
          {agreementLink()}
          <AgreementBadgeCell agreement={{ ...agreement, revenueTargetCounts }} />
        </TableCell>
      )}
      {!isAvatarItemLicensingEnabled && (
        <TableCell className='relative'>
          {agreementLink()}
          <Typography variant='body2' color='primary'>
            {agreement.updatedAt
              ? formatDate(agreement.updatedAt, locale ?? Locale.English)
              : translate('Label.Unknown')}
          </Typography>
        </TableCell>
      )}
    </IpTableRow>
  );
};

export default CreatorAgreementRow;
