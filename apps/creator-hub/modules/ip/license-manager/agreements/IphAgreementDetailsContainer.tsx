import React, { useCallback, useEffect } from 'react';
import { AgreementStatus, LicenseType } from '@rbx/client-content-licensing-api/v1';
import { UserRoleEnum } from '@rbx/client-rights/v1';
import { Button as FoundationButton } from '@rbx/foundation-ui';
import { useTranslation, withTranslation } from '@rbx/intl';
import { Typography, Tabs, Tab } from '@rbx/ui';
import useTranslationWrapper from '@modules/analytics-translations/useTranslationWrapper';
import { translationKey } from '@modules/analytics-translations/wrapperFunctions';
import { PageLoading } from '@modules/miscellaneous/components';
import { Flex } from '@modules/miscellaneous/components/Flex';
import { useQueryParams } from '@modules/miscellaneous/hooks';
import { TranslationNamespace } from '@modules/miscellaneous/localization';
import { isNonEmptyString } from '@modules/miscellaneous/utils';
import { useCurrentAccountContext } from '../../components/AccountProvider';
import IpLoadError from '../../components/error/IpLoadError';
import useIpSnackbar from '../../hooks/useIpSnackbar';
import { useIpLayoutContext } from '../../IpAppNavigationLayout';
import AmDivider from '../components/AmDivider';
import OverviewCard from '../components/OverviewCard';
import { EXTERNAL_MY_TRANSACTIONS_HREF } from '../urls';
import { normalizeCreatorType } from '../utils/creatorName';
import { LicenseManagerClickEvent, useLicenseManagerLogger } from '../utils/logger';
import AgreementActivityTab from './components/AgreementActivityTab';
import AgreementBreadcrumbs from './components/AgreementBreadcrumbs';
import AgreementDetailsAnalytics from './components/AgreementDetailsAnalytics';
import AgreementDetailsTab from './components/AgreementDetailsTab';
import AgreementEarningsOverview from './components/AgreementEarningsOverview';
import { RevenueShareRateDisplay } from './components/IphAcceptRequestContent';
import IphAgreementActions from './components/IphAgreementActions';
import IphAgreementAlerts from './components/IphAgreementAlerts';
import IphAgreementStatusLabel from './components/IphAgreementStatusLabel';
import PendingApprovalsAlert from './components/PendingApprovalsAlert';
import AgreementDetailsTabs from './enums/AgreementDetailsTabs';
import { useEnableAgreementMonetizationMutation } from './hooks/agreements';
import useConfirmation from './hooks/useConfirmation';
import { useGetExperienceGuidelines } from './hooks/useGetExperienceGuidelines';
import { useGetIphAgreementDetails } from './hooks/useGetIphAgreementDetails';
import { useIphAcknowledgeCompletedChangeRequestMutation } from './hooks/useIphAcknowledgeCompletedChangeRequestMutation';
import { useIphApproveConditionalChangeRequestMutation } from './hooks/useIphApproveConditionalChangeRequestMutation';
import { useIphRejectConditionalChangeRequestMutation } from './hooks/useIphRejectConditionalChangeRequestMutation';

interface IphAgreementDetailsContainerProps {
  agreementId: string;
}

function isAgreementDetailsTab(value: string | undefined): value is AgreementDetailsTabs {
  return (
    value === AgreementDetailsTabs.Details ||
    value === AgreementDetailsTabs.Activity ||
    value === AgreementDetailsTabs.Analytics
  );
}

const IphAgreementDetailsContainer: React.FunctionComponent<IphAgreementDetailsContainerProps> = ({
  agreementId,
}) => {
  const translation = useTranslation();
  const { translate } = translation;
  const { tPendingTranslation } = useTranslationWrapper(translation);
  const { logEvent } = useLicenseManagerLogger();
  const { enqueueErrorSnackbar, enqueueSuccessSnackbar } = useIpSnackbar();
  const { account, user } = useCurrentAccountContext();
  const accountId = account?.id;
  const dontAcceptChangesDescription = tPendingTranslation(
    "Don't accept changes made by the creator?",
    'Confirmation message when a rights holder chooses not to accept changes made by a creator.',
    translationKey(
      'Description.IphConfirmRejectConditionalChangeRequest',
      TranslationNamespace.AgreementsManager,
    ),
  );
  const dontAcceptLabel = tPendingTranslation(
    "Don't accept",
    'Button label for choosing not to accept.',
    translationKey('Action.Reject', TranslationNamespace.AgreementsManager),
  );
  const conditionalChangeNotAcceptedMessage = tPendingTranslation(
    'Conditional offer change was not accepted',
    'Success message after a rights holder chooses not to accept a conditional offer change.',
    translationKey(
      'Message.IphConditionalChangeRequestRejected',
      TranslationNamespace.AgreementsManager,
    ),
  );
  const {
    confirmWithLoading: confirmMonetizationWithLoading,
    confirmationContent: monetizationConfirmationContent,
  } = useConfirmation();
  const {
    confirmWithLoading: confirmConditionalChangeRequestWithLoading,
    confirmationContent: conditionalChangeRequestConfirmationContent,
  } = useConfirmation();
  const [queryParams, setQueryParams] = useQueryParams(['tab']);

  const handleTabChange = useCallback(
    (event: unknown, newTabValue: string) => {
      logEvent(LicenseManagerClickEvent.IphAgreementDetailsPageSelectTabClickEvent, {
        selectedTab: newTabValue,
      });
      setQueryParams({ tab: newTabValue });
    },
    [setQueryParams, logEvent],
  );

  const acknowledgeCompletedChangeRequestMutation =
    useIphAcknowledgeCompletedChangeRequestMutation(agreementId);
  const handleAcknowledgeCompletedChangeRequest = async () => {
    try {
      await acknowledgeCompletedChangeRequestMutation.mutateAsync();
    } catch {
      enqueueErrorSnackbar();
    }
  };

  const approveConditionalChangeRequestMutation =
    useIphApproveConditionalChangeRequestMutation(agreementId);
  const rejectConditionalChangeRequestMutation =
    useIphRejectConditionalChangeRequestMutation(agreementId);

  const handleApproveConditionalChangeRequest = useCallback(async () => {
    const [result, closeConfirmation] = await confirmConditionalChangeRequestWithLoading({
      title: '',
      description: translate('Description.IphConfirmApproveConditionalChangeRequest'),
      primaryActionLabel: translate('Action.Accept'),
    });

    if (!result.confirmed) {
      return;
    }

    try {
      await approveConditionalChangeRequestMutation.mutateAsync();
      enqueueSuccessSnackbar('Message.IphConditionalChangeRequestApproved');
    } catch {
      enqueueErrorSnackbar();
    } finally {
      closeConfirmation();
    }
  }, [
    approveConditionalChangeRequestMutation,
    confirmConditionalChangeRequestWithLoading,
    enqueueErrorSnackbar,
    enqueueSuccessSnackbar,
    translate,
  ]);

  const handleRejectConditionalChangeRequest = useCallback(async () => {
    const [result, closeConfirmation] = await confirmConditionalChangeRequestWithLoading({
      title: '',
      description: dontAcceptChangesDescription,
      primaryActionLabel: dontAcceptLabel,
      isDangerous: true,
    });

    if (!result.confirmed) {
      return;
    }

    try {
      await rejectConditionalChangeRequestMutation.mutateAsync();
      enqueueSuccessSnackbar(
        'Message.IphConditionalChangeRequestRejected',
        undefined,
        conditionalChangeNotAcceptedMessage,
      );
    } catch {
      enqueueErrorSnackbar();
    } finally {
      closeConfirmation();
    }
  }, [
    confirmConditionalChangeRequestWithLoading,
    conditionalChangeNotAcceptedMessage,
    dontAcceptChangesDescription,
    dontAcceptLabel,
    enqueueErrorSnackbar,
    enqueueSuccessSnackbar,
    rejectConditionalChangeRequestMutation,
  ]);

  const agreementDetailsRequest = useGetIphAgreementDetails({ agreementId });
  const experienceGuidelinesRequest = useGetExperienceGuidelines({
    universeId: agreementDetailsRequest.data?.universe?.id,
  });
  const enableMonetizationMutation = useEnableAgreementMonetizationMutation();

  const handleEnableMonetization = async () => {
    logEvent(
      LicenseManagerClickEvent.IphAgreementDetailsPageOpenEnableMonetizationModalClickEvent,
      {
        agreementId,
      },
    );

    const extraContent = agreementDetailsRequest.data?.agreement.license?.royaltyRate ? (
      <RevenueShareRateDisplay rate={agreementDetailsRequest.data.agreement.license.royaltyRate} />
    ) : undefined;

    const [result, closeConfirmation] = await confirmMonetizationWithLoading({
      title: translate('Heading.ConfirmStartRevShare'),
      description: translate('Message.ConfirmStartRevShare'),
      primaryActionLabel: translate('Label.Confirm'),
      extraContent,
    });

    if (!result.confirmed) {
      logEvent(
        LicenseManagerClickEvent.IphAgreementDetailsPageCloseEnableMonetizationModalClickEvent,
        {
          agreementId,
        },
      );
      return;
    }

    try {
      const agreementForMutation = agreementDetailsRequest.data?.agreement;
      const idForMutation = agreementForMutation?.id;
      if (isNonEmptyString(idForMutation)) {
        await enableMonetizationMutation.mutateAsync(idForMutation);
      }
    } catch {
      enqueueErrorSnackbar('Error.FailedToEnableMonetization');
    } finally {
      closeConfirmation();
    }
  };

  const isInternalLicense =
    agreementDetailsRequest.data?.license.licenseType === LicenseType.InternalLicense;
  const licenseTitle = agreementDetailsRequest.data?.license.name ?? '';

  const { setPageTitle } = useIpLayoutContext();
  useEffect(() => {
    setPageTitle(<AgreementBreadcrumbs pages={[{ title: licenseTitle }]} />);
  }, [licenseTitle, setPageTitle]);

  if (agreementDetailsRequest.isPending) {
    return <PageLoading />;
  }

  if (agreementDetailsRequest.isError || !agreementDetailsRequest.data) {
    return <IpLoadError error={agreementDetailsRequest.error} />;
  }

  const { agreement, license, listing, ipFamily, universe, creator } = agreementDetailsRequest.data;
  // Licenses without a universe target, e.g. Avatar Marketplace, identify the creator
  // through the agreement's target account instead.
  const creatorName = universe?.creatorName ?? creator?.creatorName ?? '';
  const universeCreatorType = normalizeCreatorType(universe?.creatorType);
  const creatorType = universeCreatorType ?? creator?.creatorType;
  const displayedCreator =
    universe?.creatorTargetId != null && universe.creatorName && universeCreatorType
      ? {
          creatorId: universe.creatorTargetId,
          creatorName: universe.creatorName,
          creatorType: universeCreatorType,
        }
      : creator;
  const experienceGuidelines =
    experienceGuidelinesRequest.error || !experienceGuidelinesRequest.data
      ? translate('Label.MaturityRatingNoneAvailable')
      : experienceGuidelinesRequest.data;
  const isCollaborationEarningsAvailable =
    license.licenseType === LicenseType.CollaborationInExperienceSale;
  const canReviewItems =
    agreement.status === AgreementStatus.Active &&
    license.licenseType === LicenseType.MarketplaceSale &&
    (user?.role === UserRoleEnum.Owner || user?.role === UserRoleEnum.Editor);

  // Badge-only agreements have no revenue share on Roblox, so there's nothing to analyze.
  const showAnalytics = agreement.status === AgreementStatus.Active && !isInternalLicense;
  const defaultTab = showAnalytics ? AgreementDetailsTabs.Analytics : AgreementDetailsTabs.Details;
  const rawTab = queryParams.tab;
  const tabParam = Array.isArray(rawTab) ? rawTab[0] : (rawTab ?? undefined);
  const currentTab = isAgreementDetailsTab(tabParam) ? tabParam : defaultTab;

  if (!showAnalytics && currentTab === AgreementDetailsTabs.Analytics) {
    handleTabChange(null, AgreementDetailsTabs.Details);
    return null;
  }

  let transactionsCard = null;
  const royaltyRate = license.royaltyRate ?? 0;
  if (agreement.status === AgreementStatus.Active && !isInternalLicense) {
    if (royaltyRate === 0) {
      // Monitoring only license
      transactionsCard = (
        <OverviewCard
          heading={translate('Heading.Transactions')}
          subheading={translate('Label.TransactionsCardMonitoringOnly')}
        />
      );
    } else if (royaltyRate > 0) {
      if (agreement.enableMonetization) {
        // Rev share now license
        transactionsCard = (
          <OverviewCard
            heading={translate('Heading.Transactions')}
            subheading={translate('Label.TransactionsCardRevShareNow')}>
            <FoundationButton
              as='a'
              href={EXTERNAL_MY_TRANSACTIONS_HREF()}
              target='_blank'
              rel='noreferrer'
              variant='Standard'
              size='Medium'
              className='width-fit'
              onClick={() =>
                logEvent(
                  LicenseManagerClickEvent.IphAgreementDetailsPageViewTransactionsClickEvent,
                  {
                    agreementId,
                  },
                )
              }>
              {translate('Action.ViewTransactions')}
            </FoundationButton>
          </OverviewCard>
        );
      } else {
        // Rev share later license
        transactionsCard = (
          <OverviewCard
            heading={translate('Heading.Transactions')}
            subheading={translate('Label.TransactionsCardRevShareLater')}>
            <FoundationButton
              variant='Emphasis'
              size='Medium'
              onClick={handleEnableMonetization}
              isLoading={enableMonetizationMutation.isPending}>
              {translate('Action.StartMonetization')}
            </FoundationButton>
          </OverviewCard>
        );
      }
    }
  }
  const activityLog = agreement.activityLog ?? [];

  return (
    <>
      <Flex flexDirection='column' gap={20}>
        <Flex justifyContent='space-between'>
          <Flex flexDirection='column' gap={8}>
            <Typography variant='h1'>{licenseTitle}</Typography>
            <Typography variant='h6'>{listing.name}</Typography>
            <IphAgreementStatusLabel agreement={agreement} />
          </Flex>
          <IphAgreementActions agreement={agreement} universeId={universe?.id} />
        </Flex>

        <IphAgreementAlerts
          agreement={agreement}
          universe={universe}
          creatorName={creatorName}
          creatorType={creatorType}
          listingName={listing.name ?? translate('Label.RightsHolder')}
          handleTabChange={handleTabChange}
          handleCompleteChangeRequest={handleAcknowledgeCompletedChangeRequest}
          handleApproveConditionalChangeRequest={handleApproveConditionalChangeRequest}
          handleRejectConditionalChangeRequest={handleRejectConditionalChangeRequest}
        />

        {accountId && canReviewItems && (
          <PendingApprovalsAlert accountId={accountId} agreementId={agreementId} />
        )}

        <Flex flexDirection='column'>
          <Tabs value={currentTab} onChange={handleTabChange}>
            <Tab label={translate('Label.Details')} value={AgreementDetailsTabs.Details} />
            <Tab label={translate('Label.Activity')} value={AgreementDetailsTabs.Activity} />
            {showAnalytics && (
              <Tab label={translate('Label.Analytics')} value={AgreementDetailsTabs.Analytics} />
            )}
          </Tabs>
          <AmDivider />
        </Flex>

        {currentTab === AgreementDetailsTabs.Details && (
          <AgreementDetailsTab
            agreement={agreement}
            license={license}
            listing={listing}
            universe={universe}
            creatorName={creatorName}
            creator={displayedCreator}
            experienceGuidelines={experienceGuidelines}
            transactionsCard={transactionsCard}
          />
        )}
        {currentTab === AgreementDetailsTabs.Activity && (
          <AgreementActivityTab
            accountId={accountId}
            agreementId={agreementId}
            activityLog={activityLog}
            creatorName={creatorName}
            creatorType={creatorType}
            listingName={listing.name ?? undefined}
          />
        )}
        {currentTab === AgreementDetailsTabs.Analytics &&
          (license.licenseType === LicenseType.MarketplaceSale ||
          isCollaborationEarningsAvailable ? (
            <AgreementEarningsOverview
              agreementId={agreementId}
              audience='iph'
              mode={isCollaborationEarningsAvailable ? 'collaboration' : 'marketplace'}
              transactionsCard={isCollaborationEarningsAvailable ? transactionsCard : undefined}
              universeId={universe?.id}
            />
          ) : (
            <AgreementDetailsAnalytics
              agreement={agreement}
              ipFamily={ipFamily}
              ipListing={listing}
              license={license}
              universe={universe}
              transactionsCard={transactionsCard}
            />
          ))}
      </Flex>
      <span className='[display:contents]'>{monetizationConfirmationContent}</span>
      <span className='[display:contents]'>{conditionalChangeRequestConfirmationContent}</span>
    </>
  );
};

export default withTranslation(IphAgreementDetailsContainer, [
  TranslationNamespace.Licenses,
  TranslationNamespace.Error,
  TranslationNamespace.AgreementsManager,
  TranslationNamespace.Navigation,
]);
