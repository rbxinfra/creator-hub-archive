import type { FunctionComponent } from 'react';
import React, { useCallback, useState } from 'react';
import { useFlag } from '@rbx/flags';
import { useTranslation } from '@rbx/intl';
import {
  Button,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  Link,
  Typography,
} from '@rbx/ui';
import { isAssetPrivacyOptOutSurveyEnabled } from '@generated/flags/contentAccessAndInventory';
import AssetDraftStatusOptOutSurveyDialog from '@modules/asset-privacy/components/AssetDraftStatusOptOutSurveyDialog';
import AssetPrivacyOpenUseFollowUpDialog from '@modules/asset-privacy/components/AssetPrivacyOpenUseFollowUpDialog';
import useAssetDraftStatusCopy from '@modules/asset-privacy/hooks/useAssetDraftStatusCopy';
import type { AssetDraftStatusOptOutSurveyPayload } from '@modules/asset-privacy/types/assetDraftStatusOptOutSurvey';
import type { AssetPrivacyOptOutSurveyPayload } from '@modules/asset-privacy/types/assetPrivacyOptOutSurvey';
import { sendAssetDraftStatusOptOutSurveySubmittedEvent } from '@modules/asset-privacy/utils/sendAssetDraftStatusOptOutSurveySubmittedEvent';
import { sendAssetPrivacyOptOutSurveySubmittedEvent } from '@modules/asset-privacy/utils/sendAssetPrivacyOptOutSurveySubmittedEvent';
import type { User } from '@modules/clients/users';
import { useEventTrackerProvider } from '@modules/eventStream/eventTrackerProvider';
import { ASSET_ACCESS_PRIVACY } from '@modules/miscellaneous/common/constants/linkConstants';

export enum FieldRequiringConfirmation {
  OWNER = 'owner',
  ASSET_PRIVACY_DEFAULT_RESTRICTED = 'assetPrivacyDefaultRestricted',
  ASSET_DRAFT_STATUS_ENABLED = 'assetDraftStatusEnabled',
}

export const fieldsRequiringConfirmation = [
  FieldRequiringConfirmation.OWNER,
  FieldRequiringConfirmation.ASSET_PRIVACY_DEFAULT_RESTRICTED,
  FieldRequiringConfirmation.ASSET_DRAFT_STATUS_ENABLED,
];

export interface ConfigureGroupFormDialogProps {
  cancelFunc: () => void;
  confirmFunc: () => void;
  fieldsToConfirm: FieldRequiringConfirmation[];
  isOpen: boolean;
  transferRecipient: User | undefined;
  // Turning Asset Privacy off also turned draft status off; the Asset Privacy dialog confirms both.
  isDraftStatusTurnedOffWithAssetPrivacy?: boolean;
}

const ConfigureGroupFormDialog: FunctionComponent<
  React.PropsWithChildren<ConfigureGroupFormDialogProps>
> = ({
  cancelFunc,
  confirmFunc,
  fieldsToConfirm,
  isOpen,
  transferRecipient,
  isDraftStatusTurnedOffWithAssetPrivacy = false,
}) => {
  const { translate, translateHTML } = useTranslation();
  const { trackerClient } = useEventTrackerProvider();
  const assetDraftStatusCopy = useAssetDraftStatusCopy();
  const { value: showAssetPrivacyOptOutSurvey } = useFlag(isAssetPrivacyOptOutSurveyEnabled);
  const [currentFieldIndex, setCurrentFieldIndex] = useState(0);
  const [isAssetPrivacyFollowUpOpen, setIsAssetPrivacyFollowUpOpen] = useState(false);
  const [isAssetDraftStatusFollowUpOpen, setIsAssetDraftStatusFollowUpOpen] = useState(false);

  const goToNextFieldOrSubmit = useCallback(() => {
    const newFieldIndex = currentFieldIndex + 1;
    if (newFieldIndex >= fieldsToConfirm.length) {
      setCurrentFieldIndex(0);
      setIsAssetPrivacyFollowUpOpen(false);
      setIsAssetDraftStatusFollowUpOpen(false);
      confirmFunc();
    } else {
      setCurrentFieldIndex(newFieldIndex);
    }
  }, [confirmFunc, currentFieldIndex, fieldsToConfirm.length]);

  const cancelDialog = useCallback(() => {
    setCurrentFieldIndex(0);
    setIsAssetPrivacyFollowUpOpen(false);
    setIsAssetDraftStatusFollowUpOpen(false);
    cancelFunc();
  }, [cancelFunc]);

  const currentField = fieldsToConfirm[currentFieldIndex];

  const fieldToDialog = useCallback(
    (field: FieldRequiringConfirmation) => {
      switch (field) {
        case FieldRequiringConfirmation.OWNER:
          return (
            <>
              <DialogTitle>{translate('Title.ConfirmTransfer')} </DialogTitle>
              <DialogContent>
                {translate('Message.ConfirmTransfer', {
                  username: transferRecipient?.name ?? '',
                })}
              </DialogContent>
              <DialogActions>
                <Button onClick={cancelDialog}>{translate('Action.Cancel')}</Button>
                <Button onClick={goToNextFieldOrSubmit}>{translate('Action.Transfer')}</Button>
              </DialogActions>
            </>
          );
        case FieldRequiringConfirmation.ASSET_PRIVACY_DEFAULT_RESTRICTED:
          return (
            <>
              <DialogTitle>{translate('Heading.NewAssetsAsOpenUse')} </DialogTitle>
              <DialogContent>
                <Typography variant='body2' color='secondary'>
                  {translate('Description.TurnOffAssetPrivacy')}{' '}
                  {translateHTML('Label.LearnMoreAboutAssetPrivacy', [
                    {
                      opening: 'aStart',
                      closing: 'aEnd',
                      content(chunks) {
                        return (
                          <Link
                            href={ASSET_ACCESS_PRIVACY}
                            target='_blank'
                            rel='noopener noreferrer'
                            style={{ textDecoration: 'none' }}>
                            {chunks}
                          </Link>
                        );
                      },
                    },
                  ])}
                  {/* Turning Asset Privacy off also turned draft status off; this dialog confirms both. */}
                  {isDraftStatusTurnedOffWithAssetPrivacy && (
                    <span>
                      {' '}
                      {assetDraftStatusCopy.turnOffAssetPrivacyTurnsOffDraftStatusMessage}
                    </span>
                  )}
                </Typography>
                <br />
              </DialogContent>
              <DialogActions>
                <Button onClick={cancelDialog}>{translate('Action.Cancel')}</Button>
                <Button
                  onClick={() =>
                    showAssetPrivacyOptOutSurvey
                      ? setIsAssetPrivacyFollowUpOpen(true)
                      : goToNextFieldOrSubmit()
                  }>
                  {translate('Action.OK')}
                </Button>
              </DialogActions>
            </>
          );
        case FieldRequiringConfirmation.ASSET_DRAFT_STATUS_ENABLED:
          return (
            <>
              <DialogTitle>{assetDraftStatusCopy.turnOffDialogHeading}</DialogTitle>
              <DialogContent>
                <Typography variant='body2' color='secondary'>
                  {assetDraftStatusCopy.turnOffDialogDescription}
                </Typography>
              </DialogContent>
              <DialogActions>
                <Button onClick={cancelDialog}>{translate('Action.Cancel')}</Button>
                <Button onClick={() => setIsAssetDraftStatusFollowUpOpen(true)}>
                  {translate('Action.OK')}
                </Button>
              </DialogActions>
            </>
          );
        default:
          return null;
      }
    },
    [
      assetDraftStatusCopy,
      cancelDialog,
      goToNextFieldOrSubmit,
      isDraftStatusTurnedOffWithAssetPrivacy,
      showAssetPrivacyOptOutSurvey,
      transferRecipient?.name,
      translate,
      translateHTML,
    ],
  );

  const handleAssetPrivacyFollowUpClose = useCallback(() => {
    setIsAssetPrivacyFollowUpOpen(false);
    goToNextFieldOrSubmit();
  }, [goToNextFieldOrSubmit]);

  const handleAssetPrivacyFollowUpSubmit = useCallback(
    (payload: AssetPrivacyOptOutSurveyPayload) => {
      sendAssetPrivacyOptOutSurveySubmittedEvent({
        trackerClient,
        creatorType: 'group',
        payload,
      });
      setIsAssetPrivacyFollowUpOpen(false);
      goToNextFieldOrSubmit();
    },
    [goToNextFieldOrSubmit, trackerClient],
  );

  const handleAssetDraftStatusFollowUpClose = useCallback(() => {
    setIsAssetDraftStatusFollowUpOpen(false);
    goToNextFieldOrSubmit();
  }, [goToNextFieldOrSubmit]);

  const handleAssetDraftStatusFollowUpSubmit = useCallback(
    (payload: AssetDraftStatusOptOutSurveyPayload) => {
      sendAssetDraftStatusOptOutSurveySubmittedEvent({
        trackerClient,
        creatorType: 'group',
        payload,
      });
      setIsAssetDraftStatusFollowUpOpen(false);
      goToNextFieldOrSubmit();
    },
    [goToNextFieldOrSubmit, trackerClient],
  );

  return (
    <>
      <Dialog open={isOpen && !isAssetPrivacyFollowUpOpen && !isAssetDraftStatusFollowUpOpen}>
        {fieldToDialog(currentField)}
      </Dialog>
      <AssetPrivacyOpenUseFollowUpDialog
        open={isOpen && isAssetPrivacyFollowUpOpen}
        surveyContext='group'
        onClose={handleAssetPrivacyFollowUpClose}
        onSubmit={handleAssetPrivacyFollowUpSubmit}
      />
      <AssetDraftStatusOptOutSurveyDialog
        open={isOpen && isAssetDraftStatusFollowUpOpen}
        onClose={handleAssetDraftStatusFollowUpClose}
        onSubmit={handleAssetDraftStatusFollowUpSubmit}
      />
    </>
  );
};

export default ConfigureGroupFormDialog;
