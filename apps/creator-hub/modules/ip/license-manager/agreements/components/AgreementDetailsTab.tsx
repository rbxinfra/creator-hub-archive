import type { FunctionComponent } from 'react';
import React, { useCallback, useState } from 'react';
import type {
  HydratedAgreementWithHydratedTargetsResponse,
  LicenseResponse,
  ListingResponse,
} from '@rbx/client-content-licensing-api/v1';
import {
  AgreementStatus,
  LicenseDurationType,
  LicenseType,
} from '@rbx/client-content-licensing-api/v1';
import type { RobloxApiDevelopModelsUniverseModel } from '@rbx/client-develop/v1';
import { useFlag } from '@rbx/flags';
import { Icon } from '@rbx/foundation-ui';
import { Locale, useLocalization, useTranslation } from '@rbx/intl';
import { Typography } from '@rbx/ui';
import { isCreatorVerifiedBadgeEnabled } from '@generated/flags/contentLicensing';
import useTranslationWrapper from '@modules/analytics-translations/useTranslationWrapper';
import { translationKey } from '@modules/analytics-translations/wrapperFunctions';
import { formatRoyaltyRate } from '@modules/licenses/utils/format';
import {
  getEffectiveLicenseTypeForDisplay,
  getLicenseTypeDetailText,
  getLicenseTypeTooltipText,
} from '@modules/licenses/utils/licenseTypeTranslationKeys';
import { Flex } from '@modules/miscellaneous/components/Flex';
import { TranslationNamespace } from '@modules/miscellaneous/localization';
import LinkButton from '../../../components/LinkButton';
import BadgeOnlyLicenseDetails from '../../badgeOnlyAgreements/components/BadgeOnlyLicenseDetails';
import AgreementCreatorLink from '../../components/AgreementCreatorLink';
import AmDivider from '../../components/AmDivider';
import { ContentTile, ContentType } from '../../components/ContentTile';
import CreatorName from '../../components/CreatorName';
import GuidelinesAndRestrictionsSummaryModal from '../../components/GuidelinesAndRestrictionsSummaryModal';
import { KeyValuePair, KeyValuePairContainer } from '../../components/KeyValuePair';
import OverviewCard from '../../components/OverviewCard';
import { useContentBadgeOverlays } from '../../contentBadges/useContentBadgeOverlays';
import { useCreatorVerifiedBadgeQuery } from '../../hooks/useCreatorVerifiedBadgeQuery';
import { EXTERNAL_EXPERIENCE_HREF, IP_LISTING_DETAILS_HREF } from '../../urls';
import type { AgreementCreator } from '../../utils/agreementCreator';
import { normalizeCreatorType } from '../../utils/creatorName';
import {
  getDauLicenseLabelFromEnum,
  getCreationDauRangeLabelFromEnum,
  getLifetimeVisitsRangeLabelFromEnum,
} from '../../utils/dauEnum';
import { getMaturityRatingLabel } from '../../utils/maturityRating';
import { getRevShareTimingKeys } from '../../utils/revShareTiming';
import { getDateRangeLabel } from '../../utils/timeLimitedLicense';
import { useAgreementRevenueTargetsEligibilityImpression } from '../utils/revenueTargetAnalytics';
import AgreementRevenueTargetsSection from './AgreementRevenueTargetsSection';
import IphViewOfCreatorIntent from './IphViewOfCreatorIntent';

interface AgreementDetailsTabProps {
  agreement: HydratedAgreementWithHydratedTargetsResponse;
  license: LicenseResponse;
  listing: ListingResponse;
  /** Absent for licenses that do not target a universe, e.g. Avatar Marketplace. */
  universe?: RobloxApiDevelopModelsUniverseModel;
  /** Creator's name, resolved from the universe or the agreement's target account. */
  creatorName?: string;
  creator?: AgreementCreator;
  experienceGuidelines: string;
  transactionsCard: React.ReactElement | null;
}

const CreationDetails: React.FC<{
  universe?: RobloxApiDevelopModelsUniverseModel;
  effectiveLicenseType: LicenseType;
  agreement: HydratedAgreementWithHydratedTargetsResponse;
  experienceGuidelines: string;
  creator?: AgreementCreator;
}> = ({ universe, effectiveLicenseType, agreement, experienceGuidelines, creator }) => {
  const translation = useTranslation();
  const { translate } = translation;
  const { tPendingTranslation } = useTranslationWrapper(translation);
  const { ready: isVerifiedBadgeFlagReady, value: isVerifiedBadgeEnabled } = useFlag(
    isCreatorVerifiedBadgeEnabled,
  );

  const universeDisplayName = universe?.name ?? '';
  const universeCreatorType = normalizeCreatorType(universe?.creatorType);
  const verifiedBadgeQuery = useCreatorVerifiedBadgeQuery({
    creatorType: universeCreatorType,
    creatorId: universe?.creatorTargetId,
    enabled:
      isVerifiedBadgeFlagReady &&
      isVerifiedBadgeEnabled &&
      (universe?.creatorName?.length ?? 0) > 0,
  });
  const universeNumericId = universe?.id ?? 0;
  const universeExperienceHref =
    universe?.rootPlaceId != null ? EXTERNAL_EXPERIENCE_HREF(universe.rootPlaceId) : undefined;
  const badgeOverlays = useContentBadgeOverlays({
    agreement,
    licenseType: effectiveLicenseType,
    universeId: universe?.id,
  });

  const isMarketplaceSaleLicense = effectiveLicenseType === LicenseType.MarketplaceSale;
  const isInternalLicenseAvatarItem =
    effectiveLicenseType === LicenseType.InternalLicense && !universe;
  const showAgreementRevenueTargets =
    effectiveLicenseType === LicenseType.CollaborationInExperienceSale ||
    isMarketplaceSaleLicense ||
    isInternalLicenseAvatarItem;

  return (
    <>
      <Typography variant='h5'>{translate('Heading.CreationDetails')}</Typography>

      {creator && (
        <KeyValuePairContainer>
          <KeyValuePair
            label={translate('Label.Creator')}
            value={<AgreementCreatorLink creator={creator} />}
          />
        </KeyValuePairContainer>
      )}

      {universe && (
        <ContentTile
          header={universeDisplayName}
          subheader={
            universe.creatorName ? (
              <CreatorName
                creatorName={universe.creatorName}
                creatorType={universe.creatorType}
                hasVerifiedBadge={verifiedBadgeQuery.data === true}
              />
            ) : (
              ''
            )
          }
          thumbnailTargetId={universeNumericId}
          type={ContentType.Universe}
          link={universeExperienceHref}
          thumbnailOverlay={badgeOverlays.experienceOverlay}
        />
      )}

      {showAgreementRevenueTargets && (
        <AgreementRevenueTargetsSection
          agreementId={agreement.id ?? undefined}
          agreementStatus={agreement.status}
          audience='iph'
          isBadgeOnly={isInternalLicenseAvatarItem}
          marketplaceEmptyStateAudience={
            isMarketplaceSaleLicense || isInternalLicenseAvatarItem ? 'iph' : undefined
          }
          maxRevenueTargets={agreement.revenueTargetCounts?.maxRevenueTargets}
          renderCollectibleTileOverlay={badgeOverlays.renderCollectibleTileOverlay}
          universeId={universeNumericId}
        />
      )}

      {/* TODO(MUS-2724): Add a KeyValuePair for the creator's identified L90 sales bucket. */}

      {universe && !isMarketplaceSaleLicense && (
        <KeyValuePairContainer>
          {agreement.status === AgreementStatus.Active && (
            <KeyValuePair label={translate('Label.ExperienceId')} value={universe.rootPlaceId} />
          )}

          <KeyValuePair
            label={translate('Label.ContentMaturity')}
            value={experienceGuidelines}
            tooltipText={tPendingTranslation(
              'This is the current content maturity rating for this creation',
              'Tooltip that explains what content maturity in the creation details section means',
              translationKey('Label.TooltipContentMaturity', TranslationNamespace.Licenses),
            )}
          />

          <KeyValuePair
            label={translate('Label.RangeDau')}
            value={translate(
              getCreationDauRangeLabelFromEnum(
                agreement.agreementTargets?.[0].universeMetrics?.dau7DayBucket,
              ),
            )}
          />

          <KeyValuePair
            label={translate('Label.LifetimeVisitsRangeVerbose')}
            value={translate(
              getLifetimeVisitsRangeLabelFromEnum(
                agreement.creatorLifetimeVisitBucket ?? undefined,
              ),
            )}
          />

          <KeyValuePair
            label={translate('Label.Description')}
            value={
              // Ensures description matches formatting on Experience Detail Page
              <Typography whiteSpace='pre-wrap'>{universe.description}</Typography>
            }
          />
        </KeyValuePairContainer>
      )}
    </>
  );
};

/**
 * This component is rendered as the content for the IP Holder Agreement Details Page > Details tab.
 */
const AgreementDetailsTab: FunctionComponent<AgreementDetailsTabProps> = ({
  agreement,
  license,
  listing,
  universe,
  creatorName = '',
  creator,
  experienceGuidelines,
  transactionsCard,
}) => {
  const { locale } = useLocalization();
  const translation = useTranslation();
  const { translate } = translation;
  const { tPendingTranslation } = useTranslationWrapper(translation);
  const effectiveLicenseType = getEffectiveLicenseTypeForDisplay(license.licenseType);
  const licenseTypeDetailText = getLicenseTypeDetailText(
    effectiveLicenseType,
    translate,
    tPendingTranslation,
  );
  const licenseTypeTooltipText = getLicenseTypeTooltipText(
    effectiveLicenseType,
    translate,
    tPendingTranslation,
  );
  const isMarketplaceSaleLicense = effectiveLicenseType === LicenseType.MarketplaceSale;
  const isInternalLicense = effectiveLicenseType === LicenseType.InternalLicense;
  const isTimeLimitedLicense =
    license.licenseDuration?.durationType === LicenseDurationType.TimeLimited;
  const keys = getRevShareTimingKeys(agreement, false, isTimeLimitedLicense);

  const [isGuidelinesAndRestrictionsModalOpen, setIsGuidelinesAndRestrictionsModalOpen] =
    useState(false);

  useAgreementRevenueTargetsEligibilityImpression({
    agreementId: agreement.id ?? undefined,
    agreementStatus: agreement.status,
    audience: 'iph',
    effectiveLicenseType,
    inGameSalesLicensingEnabled: true,
    inGameSalesLicensingFlagReady: true,
    isPageReady: true,
    licenseType: license.licenseType,
  });

  const openGuidelinesAndRestrictionsModal = useCallback(() => {
    setIsGuidelinesAndRestrictionsModalOpen(true);
  }, [setIsGuidelinesAndRestrictionsModalOpen]);

  let mediumValue = 6;
  if (((license.royaltyRate ?? 0) > 0 && transactionsCard) || isTimeLimitedLicense) {
    mediumValue = 4;
  }

  return (
    <>
      {!isInternalLicense && (
        <>
          <Typography variant='h5' component='h2'>
            {translate('Heading.Overview')}
          </Typography>

          <div
            className={`grid gap-medium [grid-template-columns:minmax(0,1fr)] ${
              mediumValue === 4
                ? 'medium:[grid-template-columns:repeat(3,minmax(0,576px))]'
                : 'medium:[grid-template-columns:repeat(2,minmax(0,576px))]'
            }`}>
            {isTimeLimitedLicense && (
              <OverviewCard
                heading={translate('Header.AgreementDuration')}
                subheading={translate('Body.AgreementDuration')}>
                <div className='inline-flex items-center gap-small text-heading-medium content-emphasis'>
                  <Icon name='icon-regular-calendar' size='Large' />
                  <span>
                    {getDateRangeLabel(
                      agreement.startTime,
                      agreement.endTime,
                      locale ?? Locale.English,
                    )}
                  </span>
                </div>
              </OverviewCard>
            )}

            {(license.royaltyRate ?? 0) > 0 && (
              <OverviewCard
                heading={translate('Label.RevenueShareTiming')}
                subheading={translate(keys.description)}>
                <div className='inline-flex items-center gap-small text-heading-medium content-emphasis'>
                  <Icon name='icon-filled-robux' size='Large' />
                  <span>{translate(keys.iconLabel)}</span>
                </div>
              </OverviewCard>
            )}

            <OverviewCard
              heading={translate('Label.RevenueShareRate')}
              subheading={translate('Description.RevenueShareCardIph')}>
              <div className='inline-flex items-center gap-small text-heading-medium content-emphasis'>
                <Icon name='icon-filled-robux' size='Large' />
                <span>{formatRoyaltyRate(license.royaltyRate)}</span>
              </div>
            </OverviewCard>

            {transactionsCard}
          </div>
        </>
      )}

      <IphViewOfCreatorIntent
        agreement={agreement}
        creatorName={creatorName}
        listingName={listing.name ?? ''}
      />

      {!isInternalLicense && <AmDivider />}

      <CreationDetails
        agreement={agreement}
        effectiveLicenseType={effectiveLicenseType}
        experienceGuidelines={experienceGuidelines}
        universe={universe}
        creator={creator}
      />

      <AmDivider />

      <Typography variant='h5'>{translate('Heading.LicenseDetails')}</Typography>

      {isInternalLicense ? (
        <BadgeOnlyLicenseDetails licenseName={license.name ?? ''} />
      ) : (
        <>
          <ContentTile
            thumbnailTargetId={listing.thumbnailAssetIds?.[0] ?? 0}
            header={license.name ?? ''}
            subheader={listing.name ?? ''}
            type={ContentType.License}
            link={listing.id != null ? IP_LISTING_DETAILS_HREF(listing.id) : undefined}
          />

          <KeyValuePairContainer>
            <KeyValuePair
              label={translate('Label.LicenseType')}
              value={licenseTypeDetailText}
              tooltipText={licenseTypeTooltipText}
            />

            <KeyValuePair
              label={translate('Label.RevenueShare')}
              value={formatRoyaltyRate(license.royaltyRate)}
              tooltipText={translate('Label.TooltipGrossRevShare')}
            />

            <KeyValuePair
              label={translate('Label.GuidelinesAndRestrictions')}
              value={
                <Flex>
                  <LinkButton onClick={openGuidelinesAndRestrictionsModal}>
                    <Typography variant='body1'>{translate('Action.View')}</Typography>
                  </LinkButton>
                </Flex>
              }
              tooltipText={tPendingTranslation(
                'This is a document that describes the restrictions and useful reference materials on how to use this IP',
                'Tooltip shown to explain guidelines and restrictions',
                translationKey(
                  'Label.TooltipGuidelinesAndRestrictions',
                  TranslationNamespace.Licenses,
                ),
              )}
            />

            {!isMarketplaceSaleLicense && (
              <>
                <KeyValuePair
                  label={translate('Label.MaximumContentMaturity')}
                  value={translate(getMaturityRatingLabel(license.maxAgeRating))}
                  tooltipText={translate('Label.TooltipMaxContentMaturity')}
                />

                <KeyValuePair
                  label={translate('Label.MinimumAverageL7DAU')}
                  value={translate(getDauLicenseLabelFromEnum(license.dau7DayThreshold))}
                />
              </>
            )}

            <KeyValuePair
              label={translate('Label.Description')}
              value={<Typography whiteSpace='pre-wrap'>{license.description}</Typography>}
            />
          </KeyValuePairContainer>
        </>
      )}

      {(agreement.status === AgreementStatus.Active ||
        agreement.status === AgreementStatus.Expired ||
        agreement.status === AgreementStatus.Terminated) && (
        <Flex flexDirection='column' gap={16}>
          <AmDivider />

          <Typography variant='h5'>{translate('Heading.ActionsYouCanTake')}</Typography>
          <Typography variant='body1'>
            {agreement.status === AgreementStatus.Active
              ? translate('Description.IphActionsYouCanTakeV1')
              : // AgreementStatus.Expired  || AgreementStatus.Terminated case
                translate('Description.IphActionsYouCanTakeAfter')}
          </Typography>
        </Flex>
      )}

      <GuidelinesAndRestrictionsSummaryModal
        isOpen={isGuidelinesAndRestrictionsModalOpen}
        setOpen={setIsGuidelinesAndRestrictionsModalOpen}
        license={license}
      />
    </>
  );
};

export default AgreementDetailsTab;
