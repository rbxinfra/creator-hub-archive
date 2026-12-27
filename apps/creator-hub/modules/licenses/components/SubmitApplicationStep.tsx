import type { FunctionComponent } from 'react';
import React, { useCallback, useContext, useState } from 'react';
import type { LicenseResponse } from '@rbx/client-content-licensing-api/v1';
import { LicenseDurationType, LicenseType } from '@rbx/client-content-licensing-api/v1';
import { useFlag } from '@rbx/flags';
import { useTranslation, useLocalization, Locale } from '@rbx/intl';
import { Button, Grid, Typography } from '@rbx/ui';
import {
  isCreatorVerifiedBadgeEnabled,
  isImageAttachmentEnabledInLicenseApplication,
} from '@generated/flags/contentLicensing';
import useTranslationWrapper from '@modules/analytics-translations/useTranslationWrapper';
import { translationKey } from '@modules/analytics-translations/wrapperFunctions';
import CreatorName from '@modules/ip/license-manager/components/CreatorName';
import {
  KeyValuePair,
  KeyValuePairContainer,
} from '@modules/ip/license-manager/components/KeyValuePair';
import { useCreatorVerifiedBadgeQuery } from '@modules/ip/license-manager/hooks/useCreatorVerifiedBadgeQuery';
import {
  LicenseManagerClickEvent,
  LicenseManagerImpressionEvent,
  useLicenseManagerLoggerLogOnce,
} from '@modules/ip/license-manager/utils/logger';
import { getDateRangeLabel } from '@modules/ip/license-manager/utils/timeLimitedLicense';
import CreatorThumbnailContainer from '@modules/miscellaneous/common/containers/CreatorThumbnailContainer';
import FailureView from '@modules/miscellaneous/components/FailureView/FailureView';
import { Flex } from '@modules/miscellaneous/components/Flex';
import { TranslationNamespace } from '@modules/miscellaneous/localization';
import SelectedCreatorContext from '../context/SelectedCreatorContext';
import SelectedExperienceContext from '../context/SelectedExperienceContext';
import useApplyToPublicLicenseMutation from '../hooks/useApplyToLicenseMutation';
import { useLogCreatorLicenseRequestFailure } from '../hooks/useLogCreatorLicenseRequestFailure';
import useStartDateTooSoonMessage from '../hooks/useStartDateTooSoonMessage';
import { MIN_LICENSE_START_DATE_LEAD_DAYS } from '../utils/constants';
import {
  CreatorLicenseRequestFailureOperation,
  CreatorLicenseRequestFailureStep,
} from '../utils/creatorLicenseRequestFailure';
import {
  type CreatorPitchAttachment,
  hasBlockingCreatorPitchAttachments,
  getSubmittableCreatorPitchAttachmentAssetIds,
  hasUsableCreatorPitchAttachments,
  isCreatorPitchAttachmentsRequired,
} from '../utils/creatorPitchAttachmentTypes';
import getEarliestSelectableLicenseStartMidnight from '../utils/earliestSelectableLicenseStart';
import { getApplyFlowRevShareOnActivation } from '../utils/getApplyFlowRevShareOnActivation';
import { isAvatarLicenseApplyFlow } from '../utils/isAvatarLicenseApplyFlow';
import { getEffectiveLicenseTypeForDisplay } from '../utils/licenseTypeTranslationKeys';
import type { CollaborationSalesAvenues } from '../utils/salesAvenue';
import ApplicationSubmissionModal from './ApplicationSubmissionModal';
import ExperienceSummaryCardContainer from './ExperienceSummaryCardContainer';
import LicenseSummaryCardContainer from './LicenseSummaryCardContainer';
import SalesAvenueResolvedGrid from './SalesAvenueResolvedGrid';
import ViewPitchAttachments from './ViewPitchAttachments';

const EMPTY_CREATOR_PITCH_ATTACHMENTS: CreatorPitchAttachment[] = [];

interface SubmitApplicationStepProps {
  onPrev: () => void;
  onCancel: () => void;
  license: LicenseResponse;
  listingId: string;
  creatorPitch: string;
  creatorPitchAttachments?: CreatorPitchAttachment[];
  dateRange?: { startDate: Date | null; endDate: Date | null } | undefined;
  enableMonetization?: boolean;
  collaborationSalesAvenues?: CollaborationSalesAvenues;
  logClickEvent?: (eventName: LicenseManagerClickEvent) => void;
}

/** A component that displays a step in the request license flow where the user submits their application for the license. */
const SubmitApplicationStep: FunctionComponent<SubmitApplicationStepProps> = ({
  onPrev,
  onCancel,
  license,
  listingId,
  creatorPitch,
  creatorPitchAttachments = EMPTY_CREATOR_PITCH_ATTACHMENTS,
  dateRange,
  enableMonetization,
  collaborationSalesAvenues,
  logClickEvent,
}) => {
  const translation = useTranslation();
  const { translate } = translation;
  const { tPendingTranslation } = useTranslationWrapper(translation);
  const { locale } = useLocalization();
  const { ready: isImageAttachmentFlagReady, value: isImageAttachmentEnabled } = useFlag(
    isImageAttachmentEnabledInLicenseApplication,
  );
  const isSubmitBlockedByAttachments =
    isImageAttachmentFlagReady &&
    isImageAttachmentEnabled &&
    (hasBlockingCreatorPitchAttachments(creatorPitchAttachments) ||
      (isCreatorPitchAttachmentsRequired(license.licenseType) &&
        !hasUsableCreatorPitchAttachments(creatorPitchAttachments)));

  const selectedLicenseOwnerLabel = tPendingTranslation(
    'Selected user account or group',
    'Heading on the review-and-submit step showing who was chosen as the license owner (apply-as target).',
    translationKey('Label.SelectedLicenseOwner', TranslationNamespace.Licenses),
  );
  const couldNotSubmitMessage = tPendingTranslation(
    "Couldn't submit your license request. Try again.",
    'Error shown when submitting a creator license request fails.',
    translationKey('Error.CouldNotSubmitLicenseRequest', TranslationNamespace.Licenses),
  );
  const requestLabel = tPendingTranslation(
    'Request',
    'Request a license',
    translationKey('Action.Request', TranslationNamespace.Licenses),
  );
  const context = useContext(SelectedExperienceContext);
  const { selectedExperienceId } = context;
  const { selectedCreator } = useContext(SelectedCreatorContext);
  const licenseId = license.id;

  const revShareOnActivation = getApplyFlowRevShareOnActivation({
    durationType: license.licenseDuration?.durationType,
    licenseType: license.licenseType,
  });

  const effectiveLicenseType = getEffectiveLicenseTypeForDisplay(license.licenseType);
  const isAvatarLicense = isAvatarLicenseApplyFlow(effectiveLicenseType);
  const requiresExperienceSelection = !isAvatarLicense;
  const applyCreatorId = selectedCreator?.creatorId;
  const applyCreatorType = selectedCreator?.creatorType;
  const { ready: isVerifiedBadgeFlagReady, value: isVerifiedBadgeEnabled } = useFlag(
    isCreatorVerifiedBadgeEnabled,
  );
  const selectedCreatorVerifiedBadgeQuery = useCreatorVerifiedBadgeQuery({
    creatorType: applyCreatorType,
    creatorId: applyCreatorId,
    enabled:
      isAvatarLicense &&
      isVerifiedBadgeFlagReady &&
      isVerifiedBadgeEnabled &&
      selectedCreator != null,
  });

  const showCollaborationSalesAvenueFields =
    license.licenseType === LicenseType.CollaborationInExperienceSale;

  const logFailure = useLogCreatorLicenseRequestFailure();
  const applyToLicenseMutation = useApplyToPublicLicenseMutation(
    licenseId ?? '',
    revShareOnActivation ? true : (enableMonetization ?? false),
    license.licenseType,
  );

  const { logOnce } = useLicenseManagerLoggerLogOnce();
  if (licenseId && (selectedExperienceId || isAvatarLicense)) {
    logOnce(LicenseManagerImpressionEvent.ReviewAndSubmitLicenseRequestStepImpressionEvent, {
      licenseId,
      experienceId: selectedExperienceId ?? '',
    });
  }

  const formatStartDateTooSoonMessage = useStartDateTooSoonMessage();
  const [startDateTooSoonMessage, setStartDateTooSoonMessage] = useState<string | null>(null);

  const onClickSubmit = useCallback(async () => {
    if (isSubmitBlockedByAttachments) {
      return;
    }
    const earliestStartDate = getEarliestSelectableLicenseStartMidnight(
      MIN_LICENSE_START_DATE_LEAD_DAYS,
    );
    const isStartDateTooSoon =
      license.licenseDuration?.durationType === LicenseDurationType.TimeLimited &&
      dateRange?.startDate != null &&
      dateRange.startDate < earliestStartDate;
    if (isStartDateTooSoon) {
      setStartDateTooSoonMessage(formatStartDateTooSoonMessage(earliestStartDate));
      return;
    }
    setStartDateTooSoonMessage(null);
    if (logClickEvent) {
      logClickEvent(LicenseManagerClickEvent.SubmitLicenseRequestClickEvent);
    }
    if (
      selectedExperienceId ||
      (isAvatarLicense && applyCreatorId != null && applyCreatorType != null)
    ) {
      const pitch = creatorPitch.trim();
      const pitchImageAssetIds =
        getSubmittableCreatorPitchAttachmentAssetIds(creatorPitchAttachments);
      await applyToLicenseMutation
        .mutateAsync({
          universeId: selectedExperienceId ?? undefined,
          applyCreator:
            isAvatarLicense && applyCreatorId != null && applyCreatorType != null
              ? { creatorId: applyCreatorId, creatorType: applyCreatorType }
              : undefined,
          pitch,
          dateRange:
            license.licenseDuration?.durationType === LicenseDurationType.TimeLimited
              ? dateRange
              : undefined,
          collaborationSalesAvenues: showCollaborationSalesAvenueFields
            ? collaborationSalesAvenues
            : undefined,
          pitchImageAssetIds: pitchImageAssetIds.length > 0 ? pitchImageAssetIds : undefined,
        })
        .catch((error: unknown) => {
          logFailure(error, {
            step: CreatorLicenseRequestFailureStep.SubmitApplication,
            operation: CreatorLicenseRequestFailureOperation.SubmitApplication,
            licenseId,
            creatorId: applyCreatorId,
            creatorType: applyCreatorType,
            experienceId: selectedExperienceId ?? undefined,
          });
        });
    }
  }, [
    isSubmitBlockedByAttachments,
    formatStartDateTooSoonMessage,
    logClickEvent,
    selectedExperienceId,
    isAvatarLicense,
    applyCreatorId,
    applyCreatorType,
    creatorPitch,
    creatorPitchAttachments,
    applyToLicenseMutation,
    logFailure,
    licenseId,
    license.licenseDuration,
    dateRange,
    showCollaborationSalesAvenueFields,
    collaborationSalesAvenues,
  ]);

  if (
    !licenseId ||
    (requiresExperienceSelection && !selectedExperienceId) ||
    (isAvatarLicense && (applyCreatorId == null || applyCreatorType == null))
  ) {
    return (
      <FailureView
        title={translate('Heading.FailedToLoadPage')}
        message={translate('Message.FailedToLoadPage')}
      />
    );
  }

  return (
    <>
      <Grid container flexDirection='column' padding={1.5} spacing={2}>
        <Grid item container flexDirection='column'>
          <Grid item>
            <Typography variant='h6'>{translate('Description.ReviewApplication')}</Typography>
          </Grid>
          <Grid item flexDirection='column' marginTop={2}>
            <Typography variant='h6' color='primary'>
              {translate('Label.SelectedLicense')}
            </Typography>
            <LicenseSummaryCardContainer
              license={license}
              listingId={listingId}
              effectiveLicenseType={effectiveLicenseType}
              licenseId={licenseId}
            />
          </Grid>
          {isAvatarLicense && selectedCreator != null && (
            <Grid item flexDirection='column' marginTop={2}>
              <Typography variant='h6' color='primary'>
                {selectedLicenseOwnerLabel}
              </Typography>
              <div className='flex items-center gap-xsmall'>
                <CreatorThumbnailContainer className='size-400' creator={selectedCreator} />
                <CreatorName
                  creatorName={selectedCreator.creatorName ?? ''}
                  creatorType={selectedCreator.creatorType}
                  hasVerifiedBadge={selectedCreatorVerifiedBadgeQuery.data === true}
                  textClassName='text-body-large'
                />
              </div>
            </Grid>
          )}
          {requiresExperienceSelection && selectedExperienceId != null && (
            <Grid item flexDirection='column' marginTop={2}>
              <Typography variant='h6' color='primary'>
                {translate('Label.SelectedCreation')}
              </Typography>
              <ExperienceSummaryCardContainer
                experienceId={selectedExperienceId}
                licenseId={licenseId}
                creationDetailsContent={
                  showCollaborationSalesAvenueFields && collaborationSalesAvenues ? (
                    <KeyValuePairContainer>
                      {collaborationSalesAvenues.developerProducts.length > 0 && (
                        <KeyValuePair
                          label={translate('Label.DeveloperProducts')}
                          value={
                            <SalesAvenueResolvedGrid
                              entries={collaborationSalesAvenues.developerProducts}
                            />
                          }
                        />
                      )}
                      {collaborationSalesAvenues.gamePasses.length > 0 && (
                        <KeyValuePair
                          label={translate('Label.GamePasses')}
                          value={
                            <SalesAvenueResolvedGrid
                              entries={collaborationSalesAvenues.gamePasses}
                            />
                          }
                        />
                      )}
                    </KeyValuePairContainer>
                  ) : undefined
                }
              />
            </Grid>
          )}
          <Grid
            item
            flexDirection='column'
            marginTop={2}
            width='50%'
            data-testid='creator-pitch-summary'>
            <KeyValuePairContainer>
              {license.licenseDuration?.durationType === LicenseDurationType.TimeLimited &&
                dateRange && (
                  <KeyValuePair
                    label={translate('Header.DateRangeRequest')}
                    value={getDateRangeLabel(
                      dateRange.startDate,
                      dateRange.endDate,
                      locale ?? Locale.English,
                    )}
                  />
                )}
              <KeyValuePair
                label={translate('Heading.TellUsMore')}
                value={
                  <Flex flexDirection='column' gap={12}>
                    <Typography whiteSpace='pre-wrap'>{creatorPitch}</Typography>
                    <ViewPitchAttachments attachments={creatorPitchAttachments} />
                  </Flex>
                }
              />
            </KeyValuePairContainer>
          </Grid>
        </Grid>
        <Grid item marginTop={6}>
          <Flex flexDirection='row' gap={10}>
            <Button
              variant='contained'
              onClick={onClickSubmit}
              loading={applyToLicenseMutation.isPending}
              disabled={applyToLicenseMutation.isPending || isSubmitBlockedByAttachments}
              data-testid='apply-to-license-submit'>
              {requestLabel}
            </Button>
            <Button
              variant='contained'
              color='secondary'
              onClick={onPrev}
              loading={applyToLicenseMutation.isPending}
              disabled={applyToLicenseMutation.isPending}>
              {translate('Action.Back')}
            </Button>
            <Button
              variant='text'
              color='secondary'
              onClick={onCancel}
              loading={applyToLicenseMutation.isPending}
              disabled={applyToLicenseMutation.isPending}>
              {translate('Action.Cancel')}
            </Button>
          </Flex>
        </Grid>
      </Grid>
      {/* TODO - Show a specific error if the agreement is already active */}
      {startDateTooSoonMessage && (
        <Grid item>
          <Typography variant='body2' color='error'>
            {startDateTooSoonMessage}
          </Typography>
        </Grid>
      )}
      {applyToLicenseMutation.isError && (
        <Grid item>
          <Typography variant='body2' color='error'>
            {couldNotSubmitMessage}
          </Typography>
        </Grid>
      )}
      <ApplicationSubmissionModal
        isOpen={applyToLicenseMutation.isSuccess}
        logClickEvent={logClickEvent}
      />
    </>
  );
};

export default SubmitApplicationStep;
