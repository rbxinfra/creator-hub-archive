import type { FunctionComponent } from 'react';
import React, { useCallback, useState } from 'react';
import { useTranslation } from '@rbx/intl';
import {
  Alert,
  Button,
  Chip,
  CircularProgress,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  Grid,
  Switch,
  Typography,
} from '@rbx/ui';
import AssetDraftStatusOptOutSurveyDialog from '@modules/asset-privacy/components/AssetDraftStatusOptOutSurveyDialog';
import useAssetDraftStatusCopy from '@modules/asset-privacy/hooks/useAssetDraftStatusCopy';
import type { AssetDraftStatusOptOutSurveyPayload } from '@modules/asset-privacy/types/assetDraftStatusOptOutSurvey';
import { sendAssetDraftStatusOptOutSurveySubmittedEvent } from '@modules/asset-privacy/utils/sendAssetDraftStatusOptOutSurveySubmittedEvent';
import { useEventTrackerProvider } from '@modules/eventStream/eventTrackerProvider';
import { ASSET_DRAFT_STATUS } from '@modules/miscellaneous/common/constants/linkConstants';
import useFormSubmissionAnalytics from '@modules/miscellaneous/hooks/useFormSubmissionAnalytics';
import { TranslationNamespace } from '@modules/miscellaneous/localization';
import {
  useGetUserAssetDraftStatusEnabled,
  useUpdateUserAssetDraftStatus,
} from '@modules/react-query/assetPermissions/assetPermissionsQueries';
import useSnackbarAdvancedResponse from './ResponseSnackbarAlert';

export type AssetDraftStatusSectionProps = {
  userId: number;
  // Whether the user's Asset Privacy is on; draft status requires it.
  isAssetPrivacyOn: boolean;
};

const handleSeeHowItWorksButtonClicked = () => {
  window.open(ASSET_DRAFT_STATUS, '_blank', 'noopener,noreferrer');
};

/**
 * Asset Draft Status (Beta) setting on the user's Advanced settings page. Turning it on saves immediately;
 * turning it off asks for confirmation first, since newly created assets will then be published automatically.
 * Draft status requires Asset Privacy, so the toggle is off and disabled while Asset Privacy is off.
 */
const AssetDraftStatusSection: FunctionComponent<AssetDraftStatusSectionProps> = ({
  userId,
  isAssetPrivacyOn,
}) => {
  const { translate, translateWithNamespace } = useTranslation();
  const copy = useAssetDraftStatusCopy();
  const showSnackbarMessage = useSnackbarAdvancedResponse();
  const formSubmissionAnalytics = useFormSubmissionAnalytics('configure_asset_draft_status');
  const {
    data: isDraftStatusEnabled,
    isPending: isDraftStatusPending,
    isError: isDraftStatusError,
  } = useGetUserAssetDraftStatusEnabled(userId);
  const { mutate: updateAssetDraftStatus, isPending: isUpdatePending } =
    useUpdateUserAssetDraftStatus();
  const [isTurnOffDialogOpen, setIsTurnOffDialogOpen] = useState(false);
  const [isOptOutSurveyOpen, setIsOptOutSurveyOpen] = useState(false);
  const { trackerClient } = useEventTrackerProvider();

  const setAssetDraftStatus = useCallback(
    (isEnabled: boolean, onSaved?: () => void) => {
      formSubmissionAnalytics.started();
      updateAssetDraftStatus(
        { creatorId: userId, isEnabled },
        {
          onError: () => {
            formSubmissionAnalytics.failed();
            showSnackbarMessage('error', copy.saveUnsuccessfulMessage);
          },
          onSuccess: () => {
            formSubmissionAnalytics.succeeded();
            showSnackbarMessage(
              'success',
              isEnabled ? copy.enabledSuccessMessage : copy.disabledSuccessMessage,
            );
            onSaved?.();
          },
        },
      );
    },
    [copy, formSubmissionAnalytics, showSnackbarMessage, updateAssetDraftStatus, userId],
  );

  const handleOptOutSurveyClose = useCallback(() => {
    setIsOptOutSurveyOpen(false);
  }, []);

  const handleOptOutSurveySubmit = useCallback(
    (payload: AssetDraftStatusOptOutSurveyPayload) => {
      sendAssetDraftStatusOptOutSurveySubmittedEvent({
        trackerClient,
        creatorType: 'user',
        payload,
      });
      setIsOptOutSurveyOpen(false);
    },
    [trackerClient],
  );

  const handleToggleClicked = (event: React.ChangeEvent<HTMLInputElement>) => {
    if (event.target.checked) {
      setAssetDraftStatus(true);
    } else {
      // Turning draft status off must be confirmed in the dialog.
      setIsTurnOffDialogOpen(true);
    }
  };

  return (
    <Grid className='gap-x-medium' item container direction='column'>
      <Grid item container direction='row' alignItems='center'>
        <Typography variant='h4'>{copy.heading}</Typography>
        <Chip className='margin-left-small' label={copy.betaLabel} color='secondary' size='small' />
      </Grid>
      <Grid item container direction='row' alignItems='center'>
        <Typography variant='body1' color='secondary'>
          {copy.description}
        </Typography>
        <Button
          className='padding-x-xsmall padding-y-none'
          onClick={handleSeeHowItWorksButtonClicked}>
          <Typography variant='subtitle2'>
            {translateWithNamespace(TranslationNamespace.Controls, 'Action.ViewDetails')}
          </Typography>
        </Button>
      </Grid>
      <Grid item container direction='row' alignItems='center'>
        {isDraftStatusPending && <CircularProgress size={20} />}
        {isDraftStatusError && (
          <Alert severity='error' variant='standard'>
            {copy.loadUnsuccessfulMessage}
          </Alert>
        )}
        {!isDraftStatusPending && !isDraftStatusError && (
          <>
            <Switch
              aria-label={copy.toggleLabel}
              checked={isDraftStatusEnabled && isAssetPrivacyOn}
              disabled={!isAssetPrivacyOn}
              onChange={handleToggleClicked}
              loading={isUpdatePending}
            />
            <Typography variant='body1'>{copy.toggleLabel}</Typography>
          </>
        )}
      </Grid>
      {!isDraftStatusPending && !isDraftStatusError && !isAssetPrivacyOn && (
        <Typography variant='body2' color='secondary'>
          {copy.requiresAssetPrivacyMessage}
        </Typography>
      )}
      <Dialog open={isTurnOffDialogOpen}>
        <DialogTitle>{copy.turnOffDialogHeading}</DialogTitle>
        <DialogContent>
          <Typography variant='body2' color='secondary'>
            {copy.turnOffDialogDescription}
          </Typography>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setIsTurnOffDialogOpen(false)}>
            {translate('Action.Cancel')}
          </Button>
          <Button
            onClick={() => {
              setIsTurnOffDialogOpen(false);
              // Only ask why once draft status is actually off, so a failed save shows just the error.
              setAssetDraftStatus(false, () => setIsOptOutSurveyOpen(true));
            }}>
            {translate('Action.OK')}
          </Button>
        </DialogActions>
      </Dialog>
      <AssetDraftStatusOptOutSurveyDialog
        open={isOptOutSurveyOpen}
        onClose={handleOptOutSurveyClose}
        onSubmit={handleOptOutSurveySubmit}
      />
    </Grid>
  );
};

export default AssetDraftStatusSection;
