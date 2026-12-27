import type { FunctionComponent } from 'react';
import { useEffect, useState, useCallback } from 'react';
import type { DisputeReason } from '@rbx/client-content-licensing-api/v1';
import { AgreementStatus, LicenseType } from '@rbx/client-content-licensing-api/v1';
import { StatusCodes } from '@rbx/core';
import { useFlag } from '@rbx/flags';
import { useTranslation, withTranslation } from '@rbx/intl';
import { Typography, Tabs, Tab } from '@rbx/ui';
import { isCreatorAcceptLicenseOfferEnabled } from '@generated/flags/contentLicensing';
import { getResponseFromError } from '@modules/clients/utils';
import { isCreatorPitchAttachmentsRequired } from '@modules/licenses/utils/creatorPitchAttachmentTypes';
import { PageLoading } from '@modules/miscellaneous/components';
import { Flex } from '@modules/miscellaneous/components/Flex';
import { ErrorPage } from '@modules/miscellaneous/error';
import { useQueryParams } from '@modules/miscellaneous/hooks';
import { TranslationNamespace } from '@modules/miscellaneous/localization';
import { useCurrentAccountContext } from '../../components/AccountProvider';
import IpLoadError from '../../components/error/IpLoadError';
import useIpSnackbar from '../../hooks/useIpSnackbar';
import { useIpLayoutContext } from '../../IpAppNavigationLayout';
import AgreementActivityTab from '../agreements/components/AgreementActivityTab';
import CreatorAgreementActions from '../agreements/components/CreatorAgreementActions';
import { NO_GAME_FOUND_FOR_ID, useDebouncedGameDetails } from '../agreements/hooks/games';
import { useGetExperienceGuidelines } from '../agreements/hooks/useGetExperienceGuidelines';
import AmDivider from '../components/AmDivider';
import { CREATOR_AGREEMENTS_TAB_HREF } from '../urls';
import { getAgreementTargetOwnerType } from '../utils/agreementCreator';
import { normalizeCreatorType } from '../utils/creatorName';
import { isNextDisputeFinal } from '../utils/disputeReason';
import { licenseUsesUniverseAgreementTarget } from '../utils/licenseUsesUniverseAgreementTarget';
import { LicenseManagerClickEvent, useLicenseManagerLogger } from '../utils/logger';
import CreatorAcceptOfferModal from './components/CreatorAcceptOfferModal';
import CreatorAgreementAlert from './components/CreatorAgreementAlert';
import CreatorAgreementAnalyticsTab from './components/CreatorAgreementAnalyticsTab';
import CreatorAgreementBreadcrumbs from './components/CreatorAgreementBreadcrumbs';
import CreatorAgreementDetailsTabContent from './components/CreatorAgreementDetailsTabContent';
import CreatorAgreementStatusLabel from './components/CreatorAgreementStatusLabel';
import CreatorConfirmCompleteActionModal, {
  CreatorConfirmationType,
} from './components/CreatorConfirmCompleteActionModal';
import CreatorDisputeModal from './components/CreatorDisputeModal';
import CreatorPitchImageRejectedEditImagesModal from './components/CreatorPitchImageRejectedEditImagesModal';
import { AgreementDetailsTabs, creatorAgreementTabsConfig } from './constants';
import { useCreatorCompleteChangeRequestMutation } from './hooks/useCreatorCompleteChangeRequestMutation';
import { useCreatorCompleteConditionalChangeRequestMutation } from './hooks/useCreatorCompleteConditionalChangeRequestMutation';
import { useCreatorCompleteIpRemovalMutation } from './hooks/useCreatorCompleteIpRemovalMutation';
import { useCreatorDisputeAgreementMutation } from './hooks/useCreatorDisputeAgreementMutation';
import { useGetAccountOwnerCreator } from './hooks/useGetAccountOwnerCreator';
import { useGetCreatorAgreementDetails } from './hooks/useGetCreatorAgreementDetails';
import { isCreatorAcceptableOffer } from './utils/isCreatorAcceptableOffer';

const getBreadcrumbForStatus = (statusEnum: AgreementStatus) => {
  const tabConfig = creatorAgreementTabsConfig.find((config) =>
    config.statusEnums.find((status) => status === statusEnum),
  );
  return tabConfig;
};

interface CreatorAgreementDetailsContainerProps {
  agreementId: string;
}

function isCreatorAgreementDetailsTab(value: string | undefined): value is AgreementDetailsTabs {
  return (
    value === AgreementDetailsTabs.Details ||
    value === AgreementDetailsTabs.Activity ||
    value === AgreementDetailsTabs.Analytics
  );
}

const CreatorAgreementDetailsContainer: FunctionComponent<
  CreatorAgreementDetailsContainerProps
> = ({ agreementId }) => {
  const { translate } = useTranslation();
  const { enqueueErrorSnackbar, enqueueSuccessSnackbar } = useIpSnackbar();
  const { logEvent } = useLicenseManagerLogger();
  const { account } = useCurrentAccountContext();
  const accountId = account?.id;
  const { ready: isAcceptOfferFlagReady, value: isAcceptOfferEnabled } = useFlag(
    isCreatorAcceptLicenseOfferEnabled,
  );
  const [queryParams, setQueryParams] = useQueryParams(['tab']);
  const rawTab = queryParams.tab;
  const tabParam = Array.isArray(rawTab) ? rawTab[0] : (rawTab ?? undefined);
  const [isCreatorConfirmCompleteActionModalOpen, setIsCreatorConfirmCompleteActionModalOpen] =
    useState<boolean>(false);
  const [confirmationType, setConfirmationType] = useState<CreatorConfirmationType>(
    CreatorConfirmationType.ChangeRequest,
  );
  const [isCreatorDisputeModalOpen, setIsCreatorDisputeModalOpen] = useState<boolean>(false);
  const [isCreatorAcceptOfferModalOpen, setIsCreatorAcceptOfferModalOpen] =
    useState<boolean>(false);
  const [isPitchImageRejectedEditImagesModalOpen, setIsPitchImageRejectedEditImagesModalOpen] =
    useState<boolean>(false);

  const handleTabChange = useCallback(
    (event: unknown, newTabValue: string) => {
      logEvent(LicenseManagerClickEvent.CreatorAgreementDetailsPageSelectTabClickEvent, {
        selectedTab: newTabValue,
      });
      setQueryParams({ tab: newTabValue });
    },
    [setQueryParams, logEvent],
  );

  const handleCompleteChangeRequestOpen = useCallback(() => {
    logEvent(
      LicenseManagerClickEvent.CreatorAgreementDetailsPageOpenCompleteChangeRequestModalClickEvent,
      {
        agreementId,
      },
    );
    setConfirmationType(CreatorConfirmationType.ChangeRequest);
    setIsCreatorConfirmCompleteActionModalOpen(true);
  }, [agreementId, logEvent]);

  const handleCompleteConditionalChangeRequestOpen = useCallback(() => {
    logEvent(
      LicenseManagerClickEvent.CreatorAgreementDetailsPageOpenCompleteChangeRequestModalClickEvent,
      {
        agreementId,
      },
    );
    setConfirmationType(CreatorConfirmationType.ConditionalChangeRequest);
    setIsCreatorConfirmCompleteActionModalOpen(true);
  }, [agreementId, logEvent]);

  const handleCompleteActionModalClose = useCallback(() => {
    setIsCreatorConfirmCompleteActionModalOpen(false);
  }, []);

  const completeChangeRequestMutation = useCreatorCompleteChangeRequestMutation(agreementId);
  const handleCompleteChangeRequest = async () => {
    try {
      await completeChangeRequestMutation.mutateAsync();
      enqueueSuccessSnackbar('Message.CreatorChangeRequestCompleted');
    } catch {
      enqueueErrorSnackbar();
    } finally {
      handleCompleteActionModalClose();
    }
  };

  const completeConditionalChangeRequestMutation =
    useCreatorCompleteConditionalChangeRequestMutation(agreementId);
  const handleCompleteConditionalChangeRequest = async () => {
    try {
      await completeConditionalChangeRequestMutation.mutateAsync();
      enqueueSuccessSnackbar('Message.CreatorConditionalChangeRequestCompleted');
    } catch {
      enqueueErrorSnackbar();
    } finally {
      handleCompleteActionModalClose();
    }
  };

  const handleCompleteIpRemovalOpen = useCallback(() => {
    setConfirmationType(CreatorConfirmationType.IpRemoval);
    setIsCreatorConfirmCompleteActionModalOpen(true);
  }, []);

  const completeIpRemovalMutation = useCreatorCompleteIpRemovalMutation(agreementId);
  const handleCompleteIpRemoval = async () => {
    try {
      await completeIpRemovalMutation.mutateAsync();
      enqueueSuccessSnackbar('Message.CreatorIpRemovalCompleted');
    } catch {
      enqueueErrorSnackbar();
    } finally {
      handleCompleteActionModalClose();
    }
  };

  const disputeMutation = useCreatorDisputeAgreementMutation(agreementId);
  const handleDispute = async (reason: DisputeReason) => {
    try {
      await disputeMutation.mutateAsync(reason);
    } catch {
      enqueueErrorSnackbar();
    }
  };

  const handleDisputeClick = useCallback(() => {
    logEvent(LicenseManagerClickEvent.CreatorAgreementDetailsPageOpenDisputeModalClickEvent, {
      agreementId,
    });
    setIsCreatorDisputeModalOpen(true);
  }, [agreementId, logEvent]);

  const handleDisputeClose = useCallback(() => {
    setIsCreatorDisputeModalOpen(false);
  }, []);

  const handleAcceptOfferClose = useCallback(() => {
    setIsCreatorAcceptOfferModalOpen(false);
  }, []);

  const handlePitchImageRejectedEditImagesOpen = useCallback(() => {
    setIsPitchImageRejectedEditImagesModalOpen(true);
  }, []);

  const handlePitchImageRejectedEditImagesClose = useCallback(() => {
    setIsPitchImageRejectedEditImagesModalOpen(false);
  }, []);

  const agreementDetailsRequest = useGetCreatorAgreementDetails({ agreementId });
  const agreementStatus = agreementDetailsRequest.data?.agreement.status;

  const handleAcceptClick = useCallback(() => {
    logEvent(LicenseManagerClickEvent.CreatorAgreementAcceptOfferModalOpenClickEvent, {
      agreementId,
      agreementStatus: agreementStatus ?? '',
    });
    setIsCreatorAcceptOfferModalOpen(true);
  }, [agreementId, agreementStatus, logEvent]);
  const usesUniverseTarget = licenseUsesUniverseAgreementTarget(
    agreementDetailsRequest.data?.license.licenseType,
    agreementDetailsRequest.data?.agreement.agreementTargets?.[0]?.contentType,
  );
  const universeId =
    usesUniverseTarget && agreementDetailsRequest.data?.agreement?.agreementTargets
      ? Number(agreementDetailsRequest.data?.agreement?.agreementTargets?.[0]?.contentId)
      : undefined;
  const universeRequest = useDebouncedGameDetails(universeId);
  const experienceGuidelinesRequest = useGetExperienceGuidelines({
    universeId,
  });

  const agreementTarget = agreementDetailsRequest.data?.agreement.agreementTargets?.[0];
  const agreementTargetOwnerType = getAgreementTargetOwnerType(agreementTarget?.contentType);
  const creatorOwnerId = agreementTargetOwnerType
    ? (agreementTarget?.contentId ?? undefined)
    : account?.ownerId;
  const creatorOwnerType = agreementTargetOwnerType ?? account?.ownerType;
  const shouldResolveAccountOwnerCreator = !usesUniverseTarget && !!creatorOwnerId;
  const accountOwnerCreatorRequest = useGetAccountOwnerCreator({
    ownerId: creatorOwnerId,
    ownerType: creatorOwnerType,
    enabled: shouldResolveAccountOwnerCreator,
  });

  const licenseTitle = agreementDetailsRequest.data?.license.name ?? '';

  const { setPageTitle } = useIpLayoutContext();
  const tabBreadcrumb = getBreadcrumbForStatus(
    agreementDetailsRequest.data?.agreement?.status ?? AgreementStatus.Pending,
  );

  useEffect(() => {
    setPageTitle(
      <CreatorAgreementBreadcrumbs
        pages={[
          ...(tabBreadcrumb
            ? [
                {
                  title: translate(tabBreadcrumb.breadcrumbKey),
                  href: CREATOR_AGREEMENTS_TAB_HREF(tabBreadcrumb.keyName),
                },
              ]
            : []),
          { title: licenseTitle },
        ]}
      />,
    );
  }, [licenseTitle, setPageTitle, tabBreadcrumb, translate]);

  if (
    agreementDetailsRequest.isError &&
    getResponseFromError(agreementDetailsRequest.error)?.status === StatusCodes.FORBIDDEN
  ) {
    return <ErrorPage errorCode={StatusCodes.FORBIDDEN} />;
  }
  if (
    agreementDetailsRequest.isPending ||
    (usesUniverseTarget && universeRequest.isPending) ||
    (shouldResolveAccountOwnerCreator && accountOwnerCreatorRequest.isPending)
  ) {
    return <PageLoading />;
  }
  if (
    agreementDetailsRequest.isError ||
    !agreementDetailsRequest.data ||
    (usesUniverseTarget &&
      (universeRequest.isError || universeRequest.data === NO_GAME_FOUND_FOR_ID))
  ) {
    return <IpLoadError error={agreementDetailsRequest.error} />;
  }

  const { agreement, license, listing } = agreementDetailsRequest.data;
  const areOfferActionsEnabled = isAcceptOfferFlagReady && isAcceptOfferEnabled;
  const canAcceptOffer = areOfferActionsEnabled && isCreatorAcceptableOffer(agreement);
  const canDisputeOffer =
    areOfferActionsEnabled &&
    (agreement.status === AgreementStatus.Pending ||
      agreement.status === AgreementStatus.ConditionalOffer);
  const creator = accountOwnerCreatorRequest.data ?? undefined;
  const universe =
    universeRequest.data != null && universeRequest.data !== NO_GAME_FOUND_FOR_ID
      ? universeRequest.data
      : undefined;
  const universeCreatorType = normalizeCreatorType(universe?.creator?.type);
  const displayedCreator =
    universe?.creator?.id != null && universe.creator.name && universeCreatorType
      ? {
          creatorId: universe.creator.id,
          creatorName: universe.creator.name,
          creatorType: universeCreatorType,
          hasVerifiedBadge: universe.creator.hasVerifiedBadge === true,
        }
      : creator;
  const activityLog = agreement.activityLog ?? [];
  const isMarketplaceAnalyticsAvailable = license.licenseType === LicenseType.MarketplaceSale;
  const isCollaborationAnalyticsAvailable =
    license.licenseType === LicenseType.CollaborationInExperienceSale;
  const isEarningsAnalyticsAvailable =
    agreement.status === AgreementStatus.Active &&
    (isMarketplaceAnalyticsAvailable ? true : isCollaborationAnalyticsAvailable);
  const currentTab =
    isCreatorAgreementDetailsTab(tabParam) &&
    (tabParam !== AgreementDetailsTabs.Analytics || isEarningsAnalyticsAvailable)
      ? tabParam
      : AgreementDetailsTabs.Details;

  const experienceGuidelines =
    experienceGuidelinesRequest.error || !experienceGuidelinesRequest.data
      ? translate('Label.MaturityRatingNoneAvailable')
      : experienceGuidelinesRequest.data;

  return (
    <Flex flexDirection='column' gap={20}>
      <Flex justifyContent='space-between'>
        <Flex flexDirection='column' gap={8}>
          <Typography variant='h1'>{licenseTitle}</Typography>
          <Typography variant='h6'>{listing.name}</Typography>
          <CreatorAgreementStatusLabel agreement={agreement} />
        </Flex>
        <CreatorAgreementActions
          agreement={agreement}
          // The following props are required since accept/dispute modal can be opened from both Actions you can take + Creator agreement actions
          canAcceptOffer={canAcceptOffer}
          canDisputeOffer={canDisputeOffer}
          onAcceptOffer={handleAcceptClick}
          onDisputeOffer={handleDisputeClick}
        />
      </Flex>

      <CreatorAgreementAlert
        agreement={agreement}
        listingName={listing.name ?? translate('Label.RightsHolder')}
        handleTabChange={handleTabChange}
        handleCompleteChangeRequest={handleCompleteChangeRequestOpen}
        handleCompleteConditionalChangeRequest={handleCompleteConditionalChangeRequestOpen}
        handleCompleteIpRemoval={handleCompleteIpRemovalOpen}
        handlePitchImageRejectedEditImages={handlePitchImageRejectedEditImagesOpen}
      />

      <Flex flexDirection='column'>
        <Tabs value={currentTab} onChange={handleTabChange}>
          <Tab label={translate('Label.Details')} value={AgreementDetailsTabs.Details} />
          <Tab label={translate('Label.Activity')} value={AgreementDetailsTabs.Activity} />
          {isEarningsAnalyticsAvailable && (
            <Tab label={translate('Label.Analytics')} value={AgreementDetailsTabs.Analytics} />
          )}
        </Tabs>
        <AmDivider />
      </Flex>

      {currentTab === AgreementDetailsTabs.Details && (
        <CreatorAgreementDetailsTabContent
          agreement={agreement}
          license={license}
          listing={listing}
          experienceGuidelines={experienceGuidelines}
          universe={universe}
          creator={displayedCreator}
          handleDisputeClick={handleDisputeClick}
          handleAcceptClick={handleAcceptClick}
        />
      )}

      {currentTab === AgreementDetailsTabs.Activity && (
        <AgreementActivityTab
          accountId={accountId}
          agreementId={agreementId}
          isCreator
          activityLog={activityLog}
          creatorName={universe?.creator?.name ?? creator?.creatorName}
          creatorType={normalizeCreatorType(universe?.creator?.type) ?? creator?.creatorType}
          listingName={listing.name ?? undefined}
        />
      )}

      {currentTab === AgreementDetailsTabs.Analytics && isEarningsAnalyticsAvailable && (
        <CreatorAgreementAnalyticsTab
          agreementId={agreementId}
          mode={isCollaborationAnalyticsAvailable ? 'collaboration' : 'marketplace'}
          universeId={universeId}
        />
      )}

      <CreatorDisputeModal
        agreementId={agreementId}
        isOpen={isCreatorDisputeModalOpen}
        licenseType={license.licenseType}
        showConfirmation={isNextDisputeFinal(agreement)}
        closeModal={handleDisputeClose}
        submitDispute={handleDispute}
        isSubmitting={disputeMutation.isPending}
      />

      <CreatorAcceptOfferModal
        agreement={agreement}
        creationName={universe?.name ?? ''}
        isOpen={isCreatorAcceptOfferModalOpen}
        closeModal={handleAcceptOfferClose}
      />

      <CreatorConfirmCompleteActionModal
        agreementId={agreementId}
        isOpen={isCreatorConfirmCompleteActionModalOpen}
        confirmationType={confirmationType}
        endDate={agreement.endTime}
        closeModal={handleCompleteActionModalClose}
        submitComplete={
          confirmationType === CreatorConfirmationType.ChangeRequest
            ? handleCompleteChangeRequest
            : confirmationType === CreatorConfirmationType.ConditionalChangeRequest
              ? handleCompleteConditionalChangeRequest
              : handleCompleteIpRemoval
        }
      />

      <CreatorPitchImageRejectedEditImagesModal
        agreementId={agreementId}
        isOpen={isPitchImageRejectedEditImagesModalOpen}
        closeModal={handlePitchImageRejectedEditImagesClose}
        isRequired={isCreatorPitchAttachmentsRequired(license.licenseType)}
      />
    </Flex>
  );
};

export default withTranslation(CreatorAgreementDetailsContainer, [
  TranslationNamespace.Licenses,
  TranslationNamespace.Error,
  TranslationNamespace.AgreementsManager,
  TranslationNamespace.Controls,
]);
