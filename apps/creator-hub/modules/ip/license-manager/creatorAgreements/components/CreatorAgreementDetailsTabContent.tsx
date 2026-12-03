import React, { useCallback, useState } from 'react';
import type {
  HydratedAgreementWithHydratedTargetsResponse,
  LicenseResponse,
  ListingResponse,
} from '@rbx/client-content-licensing-api/v1';
import {
  AgreementStatus,
  AgreementTransition,
  LicenseDurationType,
  LicenseType,
  LicenseVisibility,
} from '@rbx/client-content-licensing-api/v1';
import type { RobloxGamesApiModelsResponseGameDetailResponse } from '@rbx/client-games/v1';
import { useFlag } from '@rbx/flags';
import { Button, Icon } from '@rbx/foundation-ui';
import { Locale, useLocalization, useTranslation, withTranslation } from '@rbx/intl';
import { Typography, Link, makeStyles } from '@rbx/ui';
import { isCreatorAcceptLicenseOfferEnabled } from '@generated/flags/contentLicensing';
import useTranslationWrapper from '@modules/analytics-translations/useTranslationWrapper';
import { translationKey } from '@modules/analytics-translations/wrapperFunctions';
import { EXPLORE_LISTING_DETAILS } from '@modules/licenses/urls';
import { formatRoyaltyRate } from '@modules/licenses/utils/format';
import {
  getEffectiveLicenseTypeForDisplay,
  getLicenseTypeDetailText,
  getLicenseTypeTooltipText,
} from '@modules/licenses/utils/licenseTypeTranslationKeys';
import { Flex } from '@modules/miscellaneous/components/Flex';
import { TranslationNamespace } from '@modules/miscellaneous/localization';
import { isNonEmptyString } from '@modules/miscellaneous/utils';
import LinkButton from '../../../components/LinkButton';
import AgreementRevenueTargetsSection from '../../agreements/components/AgreementRevenueTargetsSection';
import { useAgreementRevenueTargetsEligibilityImpression } from '../../agreements/utils/revenueTargetAnalytics';
import BadgeOnlyLicenseDetails from '../../badgeOnlyAgreements/components/BadgeOnlyLicenseDetails';
import AgreementCreatorLink from '../../components/AgreementCreatorLink';
import AmDivider from '../../components/AmDivider';
import { ContentTile, ContentType } from '../../components/ContentTile';
import CreatorName from '../../components/CreatorName';
import GuidelinesAndRestrictionsSummaryModal from '../../components/GuidelinesAndRestrictionsSummaryModal';
import { KeyValuePair, KeyValuePairContainer } from '../../components/KeyValuePair';
import OverviewCard from '../../components/OverviewCard';
import { useContentBadgeOverlays } from '../../contentBadges/useContentBadgeOverlays';
import {
  EXTERNAL_EXPERIENCE_HREF,
  ROBLOX_CREATOR_DOCS_REVIEW_LICENSE_OFFER_HREF,
} from '../../urls';
import type { AgreementCreator } from '../../utils/agreementCreator';
import { getDauLicenseLabelFromEnum, getCreationDauRangeLabelFromEnum } from '../../utils/dauEnum';
import { LicenseManagerClickEvent, useLicenseManagerLogger } from '../../utils/logger';
import { getMaturityRatingLabel } from '../../utils/maturityRating';
import { getRevShareTimingKeys } from '../../utils/revShareTiming';
import { getDateRangeLabel } from '../../utils/timeLimitedLicense';
import { isCreatorAcceptableOffer } from '../utils/isCreatorAcceptableOffer';
import CreatorIntent from './CreatorIntent';

const useStyles = makeStyles()((theme) => ({
  inlineLinkButton: {
    color: theme.palette.content.standard,
    paddingTop: '2px',
    textDecoration: 'underline',
    '&:hover': {
      color: theme.palette.content.standard,
    },
  },
}));

interface CreatorAgreementDetailsProps {
  agreement: HydratedAgreementWithHydratedTargetsResponse;
  license: LicenseResponse;
  listing: ListingResponse;
  experienceGuidelines: string;
  /** Absent for licenses that do not target a universe, e.g. Avatar Marketplace. */
  universe?: RobloxGamesApiModelsResponseGameDetailResponse;
  creator?: AgreementCreator;
  handleDisputeClick: () => void;
  handleAcceptClick: () => void;
}

const CreationDetails: React.FC<{
  universe?: RobloxGamesApiModelsResponseGameDetailResponse;
  effectiveLicenseType: LicenseType;
  agreement: HydratedAgreementWithHydratedTargetsResponse;
  experienceGuidelines: string;
  creator?: AgreementCreator;
}> = ({ universe, effectiveLicenseType, agreement, experienceGuidelines, creator }) => {
  const translation = useTranslation();
  const { translate } = translation;
  const { tPendingTranslation } = useTranslationWrapper(translation);

  const universeDisplayName = universe?.name ?? '';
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
            universe.creator?.name ? (
              <CreatorName
                creatorName={universe.creator.name}
                creatorType={universe.creator.type}
                hasVerifiedBadge={universe.creator.hasVerifiedBadge === true}
              />
            ) : (
              ''
            )
          }
          thumbnailTargetId={universeNumericId ?? 0}
          type={ContentType.Universe}
          link={universeExperienceHref}
          thumbnailOverlay={badgeOverlays.experienceOverlay}
        />
      )}

      {showAgreementRevenueTargets && (
        <AgreementRevenueTargetsSection
          agreementId={agreement.id ?? undefined}
          agreementStatus={agreement.status}
          audience='creator'
          isBadgeOnly={isInternalLicenseAvatarItem}
          marketplaceEmptyStateAudience={
            isMarketplaceSaleLicense || isInternalLicenseAvatarItem ? 'creator' : undefined
          }
          maxRevenueTargets={agreement.revenueTargetCounts?.maxRevenueTargets}
          renderCollectibleTileOverlay={badgeOverlays.renderCollectibleTileOverlay}
          showMonetizationLinks
          universeId={universeNumericId}
        />
      )}

      {/* TODO(MUS-2724): Add a KeyValuePair for the creator's identified L90 sales bucket. */}

      {universe && !isMarketplaceSaleLicense && (
        <KeyValuePairContainer>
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
 * This component is rendered as the content for the Creator Agreement Details Page > Details tab.
 */
const CreatorAgreementDetailsTabContent: React.FC<CreatorAgreementDetailsProps> = ({
  agreement,
  license,
  listing,
  experienceGuidelines,
  universe,
  creator,
  handleDisputeClick,
  handleAcceptClick,
}) => {
  const { classes } = useStyles();
  const translation = useTranslation();
  const { translate, translateHTML } = translation;
  const { tPendingHtmlTranslation, tPendingTranslation } = useTranslationWrapper(translation);
  const { locale } = useLocalization();
  const { logEvent } = useLicenseManagerLogger();
  const { ready: isAcceptOfferFlagReady, value: isAcceptOfferEnabled } = useFlag(
    isCreatorAcceptLicenseOfferEnabled,
  );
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
  const keys = getRevShareTimingKeys(agreement, true, isTimeLimitedLicense);
  const [isGuidelinesAndRestrictionsModalOpen, setIsGuidelinesAndRestrictionsModalOpen] =
    useState(false);

  useAgreementRevenueTargetsEligibilityImpression({
    agreementId: agreement.id ?? undefined,
    agreementStatus: agreement.status,
    audience: 'creator',
    effectiveLicenseType,
    inGameSalesLicensingEnabled: true,
    inGameSalesLicensingFlagReady: true,
    isPageReady: true,
    licenseType: license.licenseType,
  });

  const handleGuidelinesAndRestrictionsClick = useCallback(async () => {
    const id = agreement.id;
    if (isNonEmptyString(id)) {
      logEvent(LicenseManagerClickEvent.CreatorAgreementDetailsPageViewContentStandardsClickEvent, {
        agreementId: id,
      });
    }

    setIsGuidelinesAndRestrictionsModalOpen(true);
  }, [logEvent, agreement.id, setIsGuidelinesAndRestrictionsModalOpen]);

  const licenseEducationText = universe && (
    <Typography variant='body1'>
      {translateHTML(
        'Description.ReceivedLicenseEducation',
        [
          {
            opening: 'listingStart',
            closing: 'listingEnd',
            content(chunks) {
              return <b>{chunks}</b>;
            },
          },
          {
            opening: 'creationStart',
            closing: 'creationEnd',
            content(chunks) {
              const rootPlaceId = universe.rootPlaceId;
              if (rootPlaceId == null) {
                return <Typography variant='h6'>{chunks}</Typography>;
              }
              return (
                <Link href={EXTERNAL_EXPERIENCE_HREF(rootPlaceId)} target='_blank'>
                  <Typography variant='h6'>{chunks}</Typography>
                </Link>
              );
            },
          },
          {
            opening: 'linkStart',
            closing: 'linkEnd',
            content(chunks) {
              return (
                <Link href={ROBLOX_CREATOR_DOCS_REVIEW_LICENSE_OFFER_HREF} target='_blank'>
                  {chunks}
                </Link>
              );
            },
          },
        ],
        {
          listingName: listing.name,
          creationName: universe.name,
        },
      )}
    </Typography>
  );

  const isNonZeroRevShareRate = (license.royaltyRate ?? 0) > 0;

  const isConditionalOfferAgreement = agreement.status === AgreementStatus.ConditionalOffer;
  const showActionsYouCanTake =
    agreement.status === AgreementStatus.Pending || isConditionalOfferAgreement;

  const disputeLinkTags = [
    {
      opening: 'linkStart',
      closing: 'linkEnd',
      content(chunks: React.ReactNode) {
        return (
          <LinkButton className={classes.inlineLinkButton} onClick={handleDisputeClick}>
            {chunks}
          </LinkButton>
        );
      },
    },
  ];

  const formattedStatusExpireDate =
    agreement.statusExpireAt?.toLocaleDateString(locale ?? Locale.English, {
      day: 'numeric',
      month: 'long',
      year: 'numeric',
    }) ?? '';

  const showAcceptOfferGuidance =
    isAcceptOfferFlagReady && isAcceptOfferEnabled && isCreatorAcceptableOffer(agreement);

  const acceptLinkTags = [
    {
      opening: 'acceptLinkStart',
      closing: 'acceptLinkEnd',
      content(chunks: React.ReactNode) {
        return (
          <LinkButton className={classes.inlineLinkButton} onClick={handleAcceptClick}>
            {chunks}
          </LinkButton>
        );
      },
    },
  ];

  const pendingOfferGuidance = showAcceptOfferGuidance
    ? tPendingHtmlTranslation(
        'You can {acceptLinkStart}accept this license offer{acceptLinkEnd} now to make it active immediately. If you believe that you are not using this IP in your creation, you can {linkStart}dispute this license offer{linkEnd} before {date}. If you do neither, this license agreement automatically becomes active on {date} and the relevant content will be subject to the accompanying guidelines and restrictions.',
        'Pending offer guidance for creators who can accept the offer now or dispute it before {date}. {acceptLinkStart} and {acceptLinkEnd} wrap the accept link; {linkStart} and {linkEnd} wrap the dispute link.',
        translationKey(
          'Description.AcceptOrDisputeReceivedLicense',
          TranslationNamespace.AgreementsManager,
        ),
        [...acceptLinkTags, ...disputeLinkTags],
        { date: formattedStatusExpireDate },
      )
    : tPendingHtmlTranslation(
        'If you believe that you are not using this IP in your creation, you can {linkStart}dispute this license offer{linkEnd} before {date}. If you do not dispute, this license agreement automatically becomes active on {date} and the relevant content will be subject to the accompanying guidelines and restrictions.',
        'Pending offer guidance for creators considering a dispute.',
        translationKey(
          'Description.DisputeReceivedLicense',
          TranslationNamespace.AgreementsManager,
        ),
        disputeLinkTags,
        { date: formattedStatusExpireDate },
      );

  const actionsYouCanTakeBody = isConditionalOfferAgreement
    ? translateHTML('Description.ConditionalOfferCreatorActions', disputeLinkTags, {
        date: formattedStatusExpireDate,
      })
    : pendingOfferGuidance;

  const licenseThumbnailId = listing.thumbnailAssetIds?.[0];
  const licenseDisplayName = license.name ?? '';
  const listingDisplayName = listing.name ?? '';
  const publicListingHref =
    license.visibility === LicenseVisibility.Public && isNonEmptyString(listing.id)
      ? EXPLORE_LISTING_DETAILS(listing.id)
      : undefined;
  const showCreationDetailsBeforePitch =
    agreement.status === AgreementStatus.Active || agreement.status === AgreementStatus.Accepted;
  const creationDetailsSection = (
    <>
      <AmDivider />

      <CreationDetails
        agreement={agreement}
        universe={universe}
        effectiveLicenseType={effectiveLicenseType}
        experienceGuidelines={experienceGuidelines}
        creator={creator}
      />
    </>
  );

  return (
    <>
      {!isInternalLicense && (
        <>
          <Typography variant='h5' component='h2'>
            {translate('Heading.Overview')}
          </Typography>

          {
            // Show received license education text only for licenses offered by IPH
            agreement.activityLog &&
              agreement.activityLog.length > 0 &&
              agreement.activityLog[0].transition === AgreementTransition.Offer &&
              licenseEducationText
          }

          <div
            className={`grid gap-medium [grid-template-columns:minmax(0,1fr)] ${
              isNonZeroRevShareRate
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

            {isNonZeroRevShareRate && (
              <OverviewCard
                heading={translate('Label.RevenueShareTiming')}
                subheading={translate(keys.description)}>
                <div className='inline-flex items-center gap-small text-heading-medium content-emphasis'>
                  <Icon name='icon-regular-clock' size='Large' />
                  <span>{translate(keys.iconLabel)}</span>
                </div>
              </OverviewCard>
            )}

            <OverviewCard
              heading={translate('Label.RevenueShareRate')}
              subheading={translate('Description.RevenueShareCardCreator')}>
              <div className='inline-flex items-center gap-small text-heading-medium content-emphasis'>
                <Icon name='icon-filled-robux' size='Large' />
                <span>{formatRoyaltyRate(license.royaltyRate)}</span>
              </div>
            </OverviewCard>

            {!isTimeLimitedLicense && (
              <OverviewCard
                heading={translate('Label.GuidelinesAmpersandRestrictions')}
                subheading={translate('Description.ContentGuidelinesCard')}>
                <Flex alignItems='center' gap={4}>
                  <Button
                    variant='Standard'
                    size='Medium'
                    onClick={handleGuidelinesAndRestrictionsClick}>
                    {translate('Action.View')}
                  </Button>
                </Flex>
              </OverviewCard>
            )}
          </div>
        </>
      )}

      {showActionsYouCanTake && (
        <Flex flexDirection='column' gap={16}>
          <AmDivider />
          <Typography variant='h5'>{translate('Heading.ActionsYouCanTake')}</Typography>
          <Typography variant='body1'>{actionsYouCanTakeBody}</Typography>
        </Flex>
      )}

      <AmDivider />

      <Typography variant='h5'>{translate('Heading.LicenseDetails')}</Typography>

      {isInternalLicense ? (
        <BadgeOnlyLicenseDetails licenseName={licenseDisplayName} />
      ) : (
        <>
          {licenseThumbnailId != null && (
            <ContentTile
              thumbnailTargetId={licenseThumbnailId}
              header={licenseDisplayName}
              subheader={listingDisplayName}
              type={ContentType.License}
              link={publicListingHref}
            />
          )}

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
                  <LinkButton onClick={handleGuidelinesAndRestrictionsClick}>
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

      {showCreationDetailsBeforePitch && creationDetailsSection}
      <CreatorIntent agreement={agreement} />
      {!showCreationDetailsBeforePitch && creationDetailsSection}

      <GuidelinesAndRestrictionsSummaryModal
        isOpen={isGuidelinesAndRestrictionsModalOpen}
        setOpen={setIsGuidelinesAndRestrictionsModalOpen}
        license={license}
        isCreator
      />
    </>
  );
};

export default withTranslation(CreatorAgreementDetailsTabContent, [
  TranslationNamespace.Licenses,
  TranslationNamespace.Error,
  TranslationNamespace.AgreementsManager,
  TranslationNamespace.Navigation,
]);
