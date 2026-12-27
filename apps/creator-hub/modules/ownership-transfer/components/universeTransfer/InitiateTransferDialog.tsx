import type { FunctionComponent } from 'react';
import React, { useCallback, useState } from 'react';
import {
  ResourceType,
  CreatorType as TransferCreatorType,
} from '@rbx/client-ownership-transfer-api/v1';
import { useTranslation } from '@rbx/intl';
import {
  Button,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  CircularProgress,
  Grid,
  useSnackbar,
} from '@rbx/ui';
import type { TGroup } from '@modules/authentication/types';
import ownershipTransferClient from '@modules/clients/ownershipTransferApi';
import type { User } from '@modules/clients/users';
import tryParseResponseError from '@modules/clients/utils/tryParseResponseError';
import { toastDurationTime } from '@modules/miscellaneous/common';
import { useUnifiedLoggerProvider } from '@modules/miscellaneous/hooks/UnifiedLoggerProvider';
import useFormSubmissionAnalytics from '@modules/miscellaneous/hooks/useFormSubmissionAnalytics';
import { TranslationNamespace } from '@modules/miscellaneous/localization';
import { useCurrentGame } from '@modules/providers/game/GameProvider';
import OwnershipEvents from '../../constants/OwnershipEvents';
import ExpeditedFeeRefundAlert from './ExpeditedFeeRefundAlert';
import experienceNamesMatch from './experienceNamesMatch';
import InitiateTransferOwnerSelectionContent from './InitiateTransferOwnerSelectionContent';
import TransferDisclaimerContent from './TransferDisclaimerContent';
import TransferEligibilityContent from './TransferEligibilityContent';
import type { InitiateTransferDialogStage } from './types';
import useExpeditedFeeRefund from './useExpeditedFeeRefund';
import useExperienceTransferEligibility from './useExperienceTransferEligibility';

export type InitiateTransferDialogProps = {
  dialogOpen: boolean;
  setDialogOpen: React.Dispatch<React.SetStateAction<boolean>>;
  transferDialogStage: InitiateTransferDialogStage;
  setTransferDialogStage: React.Dispatch<React.SetStateAction<InitiateTransferDialogStage>>;
  isImplicationsAcknowledged: boolean;
  setIsImplicationsAcknowledged: React.Dispatch<React.SetStateAction<boolean>>;
  targetGroupId?: number;
  setTargetGroupId: React.Dispatch<React.SetStateAction<number | undefined>>;
  nameVerificationText: string;
  setNameVerificationText: React.Dispatch<React.SetStateAction<string>>;
  experienceCreator?: User | TGroup;
  onSubmit: () => void;
};

const InitiateTransferDialog: FunctionComponent<
  React.PropsWithChildren<InitiateTransferDialogProps>
> = ({
  dialogOpen,
  setDialogOpen,
  transferDialogStage,
  setTransferDialogStage,
  isImplicationsAcknowledged,
  setIsImplicationsAcknowledged,
  targetGroupId,
  setTargetGroupId,
  nameVerificationText,
  setNameVerificationText,
  experienceCreator,
  onSubmit,
}) => {
  const { gameDetails } = useCurrentGame();
  const { translate, translateWithNamespace } = useTranslation();
  const { enqueue, close } = useSnackbar();
  const { unifiedLogger } = useUnifiedLoggerProvider();
  const formSubmissionAnalytics = useFormSubmissionAnalytics('initiate_ownership_transfer');

  const [isSubmitting, setIsSubmitting] = useState<boolean>(false);

  const {
    checks: eligibilityChecks,
    isLoading: isLoadingEligibility,
    isIneligible,
  } = useExperienceTransferEligibility(gameDetails?.id, dialogOpen);

  // Requested as soon as the dialog opens so the refund note is ready by the owner selection stage.
  const expeditedFeeRefund = useExpeditedFeeRefund(gameDetails?.id, dialogOpen);

  const displayedTransferDialogStage =
    isIneligible && transferDialogStage === 'Disclaimer' ? 'Eligibility' : transferDialogStage;

  const showBottomToast = useCallback(
    (msg: string) => {
      enqueue({
        message: msg,
        anchorOrigin: { vertical: 'bottom', horizontal: 'center' },
        autoHideDuration: toastDurationTime,
        autoHide: true,
        onClose: close,
      });
    },
    [enqueue, close],
  );

  const submitInitiateTransferRequest = useCallback(async () => {
    if (experienceCreator?.id && targetGroupId && gameDetails?.id && gameDetails?.creator?.type) {
      setIsSubmitting(true);
      try {
        // Validate creator type is valid
        if (
          gameDetails.creator.type !== TransferCreatorType.User &&
          gameDetails.creator.type !== TransferCreatorType.Group
        ) {
          showBottomToast(translate('Error.FailedToInitiateTransferRequest'));
          setIsSubmitting(false);
          return;
        }

        const currentCreatorType = gameDetails.creator.type;
        formSubmissionAnalytics.started();

        const transferDetails = await ownershipTransferClient.createTransfer(
          { creatorType: currentCreatorType, creatorId: experienceCreator?.id },
          { creatorType: TransferCreatorType.Group, creatorId: targetGroupId },
          { resourceType: ResourceType.Universe, resourceId: gameDetails?.id },
        );

        unifiedLogger.logClickEvent({
          eventName: OwnershipEvents.CreateTransfer,
          parameters: {
            transferId: transferDetails.holdId.toString(),
            currentCreatorType,
            currentCreatorId: transferDetails.currentCreator.creatorId.toString(),
            targetCreatorType: TransferCreatorType.Group,
            targetCreatorId: transferDetails.targetCreator.creatorId.toString(),
            resourceType: ResourceType.Universe,
            resourceId: transferDetails.resource.resourceId.toString(),
          },
        });
        formSubmissionAnalytics.succeeded();
      } catch (error) {
        formSubmissionAnalytics.failed();
        const errorResponse = await tryParseResponseError(error);
        // assume 403 errors are more likely to be GCC response
        if (errorResponse?.status === 403) {
          showBottomToast(translate('Error.TwoStepVerificationFailed'));
        }
        showBottomToast(translate('Error.FailedToInitiateTransferRequest'));
      } finally {
        setDialogOpen(false);
        setIsSubmitting(false);
        onSubmit();
      }
    }
  }, [
    experienceCreator,
    formSubmissionAnalytics,
    targetGroupId,
    gameDetails,
    onSubmit,
    setDialogOpen,
    showBottomToast,
    translate,
    unifiedLogger,
  ]);

  const initiateTransferEligibilityDialog = useCallback(() => {
    return (
      <>
        <DialogTitle>{translate('Title.TransferPrerequisites')}</DialogTitle>
        <DialogContent dividers>
          <TransferEligibilityContent
            checks={eligibilityChecks}
            isLoading={isLoadingEligibility}
            creatorType={gameDetails?.creator?.type}
            creatorId={gameDetails?.creator?.id}
          />
        </DialogContent>
        <DialogActions>
          {isIneligible ? (
            <Button
              variant='outlined'
              size='medium'
              color='secondary'
              onClick={() => {
                setDialogOpen(false);
              }}>
              {translate('Action.RemindMeLater')}
            </Button>
          ) : (
            <Button
              variant='contained'
              size='medium'
              color='secondary'
              onClick={() => {
                setTransferDialogStage('Disclaimer');
              }}>
              {translate('Action.Next')}
            </Button>
          )}
        </DialogActions>
      </>
    );
  }, [
    translate,
    eligibilityChecks,
    isLoadingEligibility,
    isIneligible,
    gameDetails,
    setDialogOpen,
    setTransferDialogStage,
  ]);

  const initiateTransferDisclaimerDialog = useCallback(() => {
    if (isLoadingEligibility) {
      return (
        <DialogContent>
          <CircularProgress />
        </DialogContent>
      );
    }
    return (
      <>
        <DialogTitle>{translate('Title.TransferDetails')}</DialogTitle>
        <DialogContent dividers>
          <TransferDisclaimerContent
            isImplicationsAcknowledged={isImplicationsAcknowledged}
            setIsImplicationsAcknowledged={setIsImplicationsAcknowledged}
            isGroupOwned={gameDetails?.creator?.type === TransferCreatorType.Group}
          />
        </DialogContent>
        <DialogActions>
          <Button
            variant='outlined'
            size='medium'
            color='secondary'
            onClick={() => {
              setDialogOpen(false);
            }}>
            {translate('Action.Cancel')}
          </Button>
          <Button
            variant='contained'
            size='medium'
            color='secondary'
            disabled={!isImplicationsAcknowledged}
            onClick={() => {
              setTargetGroupId(undefined);
              setNameVerificationText('');
              setTransferDialogStage('OwnerSelection');
            }}>
            {translateWithNamespace(TranslationNamespace.Controls, 'Action.Continue')}
          </Button>
        </DialogActions>
      </>
    );
  }, [
    translate,
    translateWithNamespace,
    isLoadingEligibility,
    isImplicationsAcknowledged,
    gameDetails,
    setDialogOpen,
    setIsImplicationsAcknowledged,
    setNameVerificationText,
    setTargetGroupId,
    setTransferDialogStage,
  ]);

  const initiateTransferOwnerSelectionDialog = useCallback(() => {
    return (
      <>
        <DialogTitle>{translate('Title.TransferDetails')}</DialogTitle>
        <DialogContent dividers>
          {expeditedFeeRefund && (
            <ExpeditedFeeRefundAlert refundAvailableAt={expeditedFeeRefund.refundAvailableAt} />
          )}
          <InitiateTransferOwnerSelectionContent
            targetGroupId={targetGroupId}
            setTargetGroupId={setTargetGroupId}
            nameVerificationText={nameVerificationText}
            setNameVerificationText={setNameVerificationText}
          />
        </DialogContent>
        <DialogActions>
          <Grid container justifyContent='space-between'>
            <Grid item XSmall>
              <Button
                variant='outlined'
                size='small'
                color='secondary'
                onClick={() => {
                  setDialogOpen(false);
                }}>
                {translate('Action.Cancel')}
              </Button>
            </Grid>
            <Grid item>
              <Button
                variant='contained'
                size='small'
                color='secondary'
                style={{ marginRight: 8 }}
                onClick={() => {
                  setTransferDialogStage('Disclaimer');
                }}>
                {translate('Action.Back')}
              </Button>
              <Button
                variant='contained'
                size='small'
                disabled={
                  !experienceNamesMatch(nameVerificationText, gameDetails?.name) ||
                  targetGroupId === undefined
                }
                loading={isSubmitting}
                onClick={submitInitiateTransferRequest}>
                {translate('Action.InitiateTransfer')}
              </Button>
            </Grid>
          </Grid>
        </DialogActions>
      </>
    );
  }, [
    translate,
    gameDetails,
    expeditedFeeRefund,
    nameVerificationText,
    targetGroupId,
    submitInitiateTransferRequest,
    setDialogOpen,
    setNameVerificationText,
    setTargetGroupId,
    setTransferDialogStage,
    isSubmitting,
  ]);

  return (
    <Dialog
      open={dialogOpen}
      onClose={() => {
        setDialogOpen(false);
      }}>
      {displayedTransferDialogStage === 'Eligibility' && initiateTransferEligibilityDialog()}
      {displayedTransferDialogStage === 'Disclaimer' && initiateTransferDisclaimerDialog()}
      {displayedTransferDialogStage === 'OwnerSelection' && initiateTransferOwnerSelectionDialog()}
    </Dialog>
  );
};

export default InitiateTransferDialog;
