import React, { useState } from 'react';
import type {
  CancellationReason,
  HydratedAgreementWithHydratedTargetsResponse,
} from '@rbx/client-content-licensing-api/v1';
import { AgreementStatus, LicenseDurationType } from '@rbx/client-content-licensing-api/v1';
import { Button as FoundationButton } from '@rbx/foundation-ui';
import { useTranslation } from '@rbx/intl';
import { Button, Tooltip } from '@rbx/ui';
import useTranslationWrapper from '@modules/analytics-translations/useTranslationWrapper';
import { translationKey } from '@modules/analytics-translations/wrapperFunctions';
import { Flex } from '@modules/miscellaneous/components/Flex';
import { TranslationNamespace } from '@modules/miscellaneous/localization';
import { isNonEmptyString } from '@modules/miscellaneous/utils';
import useIpSnackbar from '../../../hooks/useIpSnackbar';
import { LicenseManagerClickEvent, useLicenseManagerLogger } from '../../utils/logger';
import { isWithinThreeDaysOfDate } from '../../utils/timeLimitedLicense';
import { useCreatorCancelAgreementMutation } from '../hooks/agreements';
import { isEarlyIpUsageDetected } from '../utils/agreementActivity';
import CreatorCancelAgreementModal from './CreatorCancelAgreementModal';

interface CreatorAgreementActionsProps {
  agreement: HydratedAgreementWithHydratedTargetsResponse;
  canAcceptOffer?: boolean;
  canDisputeOffer?: boolean;
  onAcceptOffer?: () => void;
  onDisputeOffer?: () => void;
}

/**
 * Actions a Creator can take on an agreement
 * e.g. Cancel an Accepted agreement with a time-limited license
 */
const CreatorAgreementActions: React.FC<CreatorAgreementActionsProps> = ({
  agreement,
  canAcceptOffer = false,
  canDisputeOffer = false,
  onAcceptOffer,
  onDisputeOffer,
}) => {
  const translation = useTranslation();
  const { translate } = translation;
  const { tPendingTranslation } = useTranslationWrapper(translation);
  const { enqueueErrorSnackbar, enqueueSuccessSnackbar } = useIpSnackbar();
  const { logEvent } = useLicenseManagerLogger();

  const cancelAcceptedAgreementMutation = useCreatorCancelAgreementMutation();
  const [isCancelModalOpen, setIsCancelModalOpen] = useState(false);

  const handleCancelOpen = async () => {
    const agreementId = agreement.id;
    const agreementStatus = agreement.status;
    if (!isNonEmptyString(agreementId) || agreementStatus == null) {
      return;
    }

    logEvent(LicenseManagerClickEvent.CreatorAgreementCancelModalOpenClickEvent, {
      agreementId,
      agreementStatus,
    });
    setIsCancelModalOpen(true);
  };

  const handleCancelClose = () => {
    setIsCancelModalOpen(false);
  };

  const handleCancelConfirm = async (reason: CancellationReason) => {
    const agreementId = agreement.id;
    if (!isNonEmptyString(agreementId)) {
      return;
    }

    try {
      await cancelAcceptedAgreementMutation.mutateAsync({
        agreementId,
        reason,
      });
      enqueueSuccessSnackbar(
        agreement.status === AgreementStatus.Inquired
          ? 'Message.LicenseRequestNowCancelled'
          : 'Message.AgreementNowCancelled',
      );
      setIsCancelModalOpen(false);
    } catch {
      enqueueErrorSnackbar();
    }
  };

  const isMutating = cancelAcceptedAgreementMutation.isPending;
  const withinThreeDaysOfActivation = isWithinThreeDaysOfDate(agreement.statusExpireAt);
  const isDeepScanFound = isEarlyIpUsageDetected(agreement.activityLog);

  const timeLimitedCancelTooltipTitleKey =
    withinThreeDaysOfActivation || !isDeepScanFound
      ? 'Tooltip.UnableToCancelTimeLimitedAgreement'
      : 'Tooltip.IpUseDetected';

  let buttons: React.ReactElement | null = null;
  if (agreement.status === AgreementStatus.Inquired) {
    buttons = (
      <Tooltip
        arrow
        placement='bottom'
        title={translate(timeLimitedCancelTooltipTitleKey)}
        disableHoverListener={!withinThreeDaysOfActivation && !isDeepScanFound}
        disableFocusListener={!withinThreeDaysOfActivation && !isDeepScanFound}
        disableTouchListener={!withinThreeDaysOfActivation && !isDeepScanFound}>
        <span>
          <Button
            variant='contained'
            color='secondary'
            onClick={handleCancelOpen}
            disabled={isMutating || withinThreeDaysOfActivation || isDeepScanFound}
            loading={isMutating}>
            {translate('Action.CancelRequest')}
          </Button>
        </span>
      </Tooltip>
    );
  }
  if (agreement.status === AgreementStatus.Accepted) {
    // Only Time-limited licenses can be in Accepted state
    buttons = (
      <Tooltip
        arrow
        placement='bottom'
        title={translate(timeLimitedCancelTooltipTitleKey)}
        disableHoverListener={!withinThreeDaysOfActivation && !isDeepScanFound}
        disableFocusListener={!withinThreeDaysOfActivation && !isDeepScanFound}
        disableTouchListener={!withinThreeDaysOfActivation && !isDeepScanFound}>
        <span>
          <Button
            variant='contained'
            color='secondary'
            onClick={handleCancelOpen}
            disabled={isMutating || withinThreeDaysOfActivation || isDeepScanFound}
            loading={isMutating}>
            {translate('Action.CancelAgreement')}
          </Button>
        </span>
      </Tooltip>
    );
  }

  const showAcceptOffer = canAcceptOffer && onAcceptOffer != null;
  const showDisputeOffer = canDisputeOffer && onDisputeOffer != null;

  if (!buttons && !showAcceptOffer && !showDisputeOffer) {
    return null;
  }

  const agreementId = agreement.id;
  const agreementStatus = agreement.status;

  return (
    <>
      <Flex gap={8} alignItems='flex-start'>
        {showAcceptOffer && (
          <FoundationButton variant='Standard' size='Medium' onClick={onAcceptOffer}>
            <span>
              {tPendingTranslation(
                'Accept offer',
                'Button label that opens a confirmation dialog for accepting a license offer.',
                translationKey('Action.AcceptOffer', TranslationNamespace.AgreementsManager),
              )}
            </span>
          </FoundationButton>
        )}
        {showDisputeOffer && (
          <FoundationButton variant='Standard' size='Medium' onClick={onDisputeOffer}>
            <span>
              {tPendingTranslation(
                'Dispute offer',
                'Button label that opens a dialog for disputing a license offer.',
                translationKey('Action.DisputeOffer', TranslationNamespace.AgreementsManager),
              )}
            </span>
          </FoundationButton>
        )}
        {buttons}
      </Flex>

      {isNonEmptyString(agreementId) && agreementStatus != null ? (
        <CreatorCancelAgreementModal
          agreementId={agreementId}
          agreementStatus={agreementStatus}
          isOpen={isCancelModalOpen}
          onClose={handleCancelClose}
          onConfirm={handleCancelConfirm}
          isLoading={isMutating}
          isInquiredAgreement={agreement.status === AgreementStatus.Inquired}
          isTimeLimitedLicense={
            agreement.license?.licenseDuration?.durationType === LicenseDurationType.TimeLimited
          }
        />
      ) : null}
    </>
  );
};

export default CreatorAgreementActions;
