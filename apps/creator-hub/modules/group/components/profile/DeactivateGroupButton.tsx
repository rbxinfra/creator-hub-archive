import type { FunctionComponent } from 'react';
import React, { useCallback, useEffect, useRef, useState } from 'react';
import { useRouter } from 'next/router';
import { useQueryClient } from '@tanstack/react-query';
import { useFlag } from '@rbx/flags';
import { useTranslation } from '@rbx/intl';
import { Button } from '@rbx/ui';
import { enableGroupDeactivationEligibilityChecks } from '@generated/flags/groups';
import type { GroupDeactivationEligibilityResponse } from '@modules/clients/groups';
import { useUnifiedLoggerProvider } from '@modules/miscellaneous/hooks/UnifiedLoggerProvider';
import { creatorHub } from '@modules/miscellaneous/urls';
import { useGroups } from '@modules/providers/groups/GroupsProvider';
import { DeactivateGroupError } from '@modules/react-query/groups/deactivateGroupErrors';
import {
  getGroupDeactivationEligibilityQueryKey,
  useDeactivateGroup,
  useGetGroupDeactivationEligibility,
} from '@modules/react-query/groups/groupQueries';
import useCurrentGroup from '../../hooks/useCurrentGroup';
import { OrganizationsEventName, logOrganizationsEvent } from '../../utils/eventUtils';
import DeactivateGroupDialog, {
  type DeactivateGroupDialogCloseReason,
} from './DeactivateGroupDialog';
import DeactivateGroupRequirementsDialog, {
  isGroupDeactivationEligible,
} from './DeactivateGroupRequirementsDialog';

type DeactivateGroupDialogStep =
  | 'checking'
  | 'requirements'
  | 'exitingRequirementsForAutoConfirm'
  | 'exitingRequirementsForConfirm'
  | 'confirm'
  | 'exitingConfirmForRequirements';

type DeactivateGroupCancelStep = 'checking' | 'requirements' | 'requirements_error' | 'confirm';

const getFailedDeactivationEligibilityChecks = (
  eligibility: GroupDeactivationEligibilityResponse,
): string[] =>
  [
    !eligibility.isEligibleGroupFunds && 'group_funds',
    !eligibility.isEligibleExtendedServices && 'extended_services',
    !eligibility.isEligiblePaidAccessInLocalCurrency && 'fiat_paid_access',
    !eligibility.isEligibleCommerceProducts && 'commerce_items',
  ].filter((check): check is string => Boolean(check));

const getDeactivateGroupErrorParams = (error: unknown): Record<string, string> => {
  const failure = error instanceof DeactivateGroupError ? error : undefined;
  return {
    reason: failure?.reason ?? 'Unknown',
    ...(failure?.errorCode !== undefined && { error_code: failure.errorCode.toString() }),
    ...(failure?.httpStatus !== undefined && { http_status: failure.httpStatus.toString() }),
  };
};

type DeactivateGroupButtonProps = {
  groupId: number;
  disabled?: boolean;
};

const DeactivateGroupButton: FunctionComponent<DeactivateGroupButtonProps> = ({
  groupId,
  disabled = false,
}) => {
  const { translate } = useTranslation();
  const { ready: isEligibilityChecksFlagReady, value: eligibilityChecksFlag } = useFlag(
    enableGroupDeactivationEligibilityChecks,
  );
  const isEligibilityChecksEnabled = isEligibilityChecksFlagReady && eligibilityChecksFlag;
  const queryClient = useQueryClient();
  const { unifiedLogger } = useUnifiedLoggerProvider();
  const { isOwner } = useCurrentGroup();
  const { setCurrentGroup } = useGroups();
  const router = useRouter();

  const deactivateButtonRef = useRef<HTMLButtonElement>(null);
  const restoreFocusOnCloseRef = useRef(false);
  const wasConfirmOpenRef = useRef(false);
  const lastLoggedEligibilityOutcomeRef = useRef<'none' | 'eligible' | 'blocked' | 'error'>('none');
  const [isDialogOpen, setIsDialogOpen] = useState(false);
  const [dialogStep, setDialogStep] = useState<DeactivateGroupDialogStep>('confirm');
  const [isAcknowledged, setIsAcknowledged] = useState(false);
  const isRequirementsStep = dialogStep === 'checking' || dialogStep === 'requirements';
  const isConfirmStep = dialogStep === 'confirm';
  const isRequirementsOpen = isDialogOpen && isRequirementsStep;
  const isConfirmOpen = isDialogOpen && (!isEligibilityChecksEnabled || isConfirmStep);
  const isCheckingEligibility =
    isDialogOpen &&
    isEligibilityChecksEnabled &&
    (isRequirementsStep || dialogStep === 'exitingConfirmForRequirements');
  const {
    data: eligibility,
    isPending: isEligibilityPending,
    isFetching: isEligibilityFetching,
    isError: isEligibilityError,
    error: eligibilityError,
    refetch: refetchEligibility,
  } = useGetGroupDeactivationEligibility(groupId, isCheckingEligibility);
  const isRequirementsLoading =
    isEligibilityPending ||
    dialogStep === 'exitingRequirementsForAutoConfirm' ||
    ((dialogStep === 'checking' || isEligibilityError) && isEligibilityFetching);
  const requirementsCancelStep: Exclude<DeactivateGroupCancelStep, 'confirm'> =
    isRequirementsLoading
      ? 'checking'
      : isEligibilityError || !eligibility
        ? 'requirements_error'
        : 'requirements';
  const isEligibilityUnavailable =
    eligibilityError instanceof DeactivateGroupError &&
    eligibilityError.reason === 'OperationUnavailable';
  const {
    mutateAsync: deactivateGroup,
    isPending: isDeactivating,
    error: deactivateError,
    reset: resetDeactivate,
  } = useDeactivateGroup();
  // Closing the 2SV prompt is the owner's choice, not a failure to report.
  const isChallengeClosed =
    deactivateError instanceof DeactivateGroupError &&
    deactivateError.reason === 'ChallengeAbandoned';
  let errorMessage: string | null = null;
  if (deactivateError instanceof Error && !isChallengeClosed) {
    errorMessage = translate(deactivateError.message);
  }

  // Auto-skip to confirmation only on the initial check; setDialogStep runs during render to avoid
  // a one-frame flash of the requirements dialog before skipping. Once on 'requirements', tab-focus
  // refetches unlock Next in place instead of jumping screens.
  if (
    isCheckingEligibility &&
    dialogStep === 'checking' &&
    !isEligibilityFetching &&
    !isEligibilityError &&
    eligibility
  ) {
    setDialogStep(
      isGroupDeactivationEligible(eligibility)
        ? 'exitingRequirementsForAutoConfirm'
        : 'requirements',
    );
  }

  useEffect(() => {
    const wasConfirmOpen = wasConfirmOpenRef.current;
    wasConfirmOpenRef.current = isConfirmOpen;
    if (wasConfirmOpen && !isConfirmOpen && !isDialogOpen && restoreFocusOnCloseRef.current) {
      restoreFocusOnCloseRef.current = false;
      if (document.activeElement !== deactivateButtonRef.current) {
        deactivateButtonRef.current?.focus();
      }
    }
  }, [isConfirmOpen, isDialogOpen]);

  useEffect(() => {
    if (
      !isDialogOpen ||
      !isEligibilityChecksEnabled ||
      dialogStep === 'exitingConfirmForRequirements'
    ) {
      lastLoggedEligibilityOutcomeRef.current = 'none';
      return;
    }

    if (isEligibilityPending || isEligibilityFetching) {
      return;
    }

    let outcome: 'eligible' | 'blocked' | 'error';
    let extraParams: Record<string, string> = {};

    if (isEligibilityError || !eligibility) {
      outcome = 'error';
      extraParams = getDeactivateGroupErrorParams(eligibilityError);
    } else {
      const failedChecks = getFailedDeactivationEligibilityChecks(eligibility);
      if (failedChecks.length > 0) {
        outcome = 'blocked';
        extraParams = { failed_checks: failedChecks.join(',') };
      } else {
        outcome = 'eligible';
      }
    }

    if (lastLoggedEligibilityOutcomeRef.current === outcome) {
      return;
    }

    lastLoggedEligibilityOutcomeRef.current = outcome;
    logOrganizationsEvent(
      unifiedLogger,
      OrganizationsEventName.ClickOrgsDeactivateGroupEligibilityResult,
      {
        group_id: groupId.toString(),
        outcome,
        ...extraParams,
      },
    );
  }, [
    dialogStep,
    eligibility,
    eligibilityError,
    groupId,
    isDialogOpen,
    isEligibilityChecksEnabled,
    isEligibilityError,
    isEligibilityFetching,
    isEligibilityPending,
    unifiedLogger,
  ]);

  const handleOpen = useCallback(() => {
    if (!isEligibilityChecksFlagReady) {
      return;
    }
    logOrganizationsEvent(
      unifiedLogger,
      OrganizationsEventName.ClickOrgsOpenDeactivateGroupDialog,
      {
        group_id: groupId.toString(),
      },
    );
    restoreFocusOnCloseRef.current = false;
    resetDeactivate();
    if (isEligibilityChecksEnabled) {
      queryClient.removeQueries({
        queryKey: getGroupDeactivationEligibilityQueryKey(groupId),
      });
      setDialogStep('checking');
    } else {
      setDialogStep('confirm');
    }
    setIsDialogOpen(true);
    setIsAcknowledged(false);
  }, [
    groupId,
    isEligibilityChecksEnabled,
    isEligibilityChecksFlagReady,
    queryClient,
    resetDeactivate,
    unifiedLogger,
  ]);

  const handleCancel = useCallback(
    (reason: DeactivateGroupDialogCloseReason, step: DeactivateGroupCancelStep) => {
      logOrganizationsEvent(
        unifiedLogger,
        OrganizationsEventName.ClickOrgsCancelDeactivateGroupDialog,
        { group_id: groupId.toString(), reason, step },
      );
      restoreFocusOnCloseRef.current = true;
      setIsDialogOpen(false);
    },
    [groupId, unifiedLogger],
  );

  const handleRequirementsCancel = useCallback(
    (reason: DeactivateGroupDialogCloseReason) => {
      handleCancel(reason, requirementsCancelStep);
    },
    [handleCancel, requirementsCancelStep],
  );

  const handleConfirmCancel = useCallback(
    (reason: DeactivateGroupDialogCloseReason) => {
      handleCancel(reason, 'confirm');
    },
    [handleCancel],
  );

  const handleRetryEligibility = useCallback(() => {
    void refetchEligibility();
  }, [refetchEligibility]);

  const handleRequirementsNext = useCallback(() => {
    restoreFocusOnCloseRef.current = false;
    setDialogStep('exitingRequirementsForConfirm');
  }, []);

  const handleRequirementsExited = useCallback(() => {
    setDialogStep((currentStep) =>
      currentStep === 'exitingRequirementsForAutoConfirm' ||
      currentStep === 'exitingRequirementsForConfirm'
        ? 'confirm'
        : currentStep,
    );
  }, []);

  const handleRequirementsCloseAutoFocus = useCallback((event: Event) => {
    event.preventDefault();
    if (restoreFocusOnCloseRef.current) {
      restoreFocusOnCloseRef.current = false;
      deactivateButtonRef.current?.focus();
    }
  }, []);

  const handleConfirmExited = useCallback(() => {
    setDialogStep((currentStep) =>
      currentStep === 'exitingConfirmForRequirements' ? 'requirements' : currentStep,
    );
  }, []);

  const handleConfirm = useCallback(async () => {
    const groupIdParam = groupId.toString();
    // Logged before the request: Set Up on the 2SV prompt unloads the tab, so no result event follows.
    logOrganizationsEvent(unifiedLogger, OrganizationsEventName.ClickOrgsConfirmDeactivateGroup, {
      group_id: groupIdParam,
    });
    try {
      await deactivateGroup(groupId);
      logOrganizationsEvent(unifiedLogger, OrganizationsEventName.ClickOrgsDeactivateGroupResult, {
        group_id: groupIdParam,
        outcome: 'success',
      });
      restoreFocusOnCloseRef.current = false;
      setIsAcknowledged(false);
      setIsDialogOpen(false);
      setCurrentGroup(null);
      void router.replace(creatorHub.dashboard.getUrl());
    } catch (error) {
      const failure = error instanceof DeactivateGroupError ? error : undefined;
      logOrganizationsEvent(unifiedLogger, OrganizationsEventName.ClickOrgsDeactivateGroupResult, {
        group_id: groupIdParam,
        outcome: 'error',
        ...getDeactivateGroupErrorParams(error),
      });
      if (isEligibilityChecksEnabled && failure?.reason === 'GroupNotEligibleForDeactivation') {
        restoreFocusOnCloseRef.current = false;
        resetDeactivate();
        setIsAcknowledged(false);
        queryClient.removeQueries({
          queryKey: getGroupDeactivationEligibilityQueryKey(groupId),
        });
        setDialogStep('exitingConfirmForRequirements');
      }
      // The mutation error is rendered inside the dialog.
    }
  }, [
    deactivateGroup,
    groupId,
    isEligibilityChecksEnabled,
    queryClient,
    resetDeactivate,
    router,
    setCurrentGroup,
    unifiedLogger,
  ]);

  if (!isOwner) {
    return null;
  }

  return (
    <>
      <Button
        ref={deactivateButtonRef}
        data-testid='deactivate-group-button'
        color='destructive'
        variant='contained'
        size='small'
        disabled={isDeactivating || disabled || !isEligibilityChecksFlagReady}
        onClick={handleOpen}>
        {translate('Action.DeactivateGroup')}
      </Button>
      {isEligibilityChecksEnabled && (
        <DeactivateGroupRequirementsDialog
          groupId={groupId}
          isOpen={isRequirementsOpen}
          eligibility={eligibility}
          // Keep the loading state during auto-skip so Radix's exit transition fades out the
          // spinner instead of rendering the four requirement rows.
          isLoading={isRequirementsLoading}
          isRefreshing={isEligibilityFetching}
          isError={isEligibilityError}
          isOperationUnavailable={isEligibilityUnavailable}
          onRetry={handleRetryEligibility}
          onClose={handleRequirementsCancel}
          onNext={handleRequirementsNext}
          onCloseAutoFocus={handleRequirementsCloseAutoFocus}
          onExited={handleRequirementsExited}
        />
      )}
      <DeactivateGroupDialog
        isOpen={isConfirmOpen}
        isAcknowledged={isAcknowledged}
        onClose={handleConfirmCancel}
        onAcknowledgedChange={setIsAcknowledged}
        onConfirm={handleConfirm}
        onExited={handleConfirmExited}
        isConfirming={isDeactivating}
        errorMessage={errorMessage}
        usePendingFundsDisclosure={isEligibilityChecksEnabled}
      />
    </>
  );
};

export default DeactivateGroupButton;
