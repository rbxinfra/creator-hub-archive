import type { FunctionComponent } from 'react';
import React from 'react';
import { ErrorCode, OperationStatus } from '@rbx/client-creator-asset-tooling-api/v1';
import { useTranslation } from '@rbx/intl';
import {
  Button,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  Grid,
  Typography,
  Link,
  CheckCircleOutlineIcon,
  ErrorOutlineOutlinedIcon,
  InfoOutlinedIcon,
} from '@rbx/ui';
import useSellingPaidModelCopyResultModalStyles from './SellingPaidModelCopyResultModal.styles';

export type SellingPaidModelCopyResultModalProps = {
  open: boolean;
  result: OperationStatus | null;
  assetUrl?: string;
  errorDetails?: ErrorCode[] | null;
  onClose: () => void;
};

/**
 * Determines the appropriate heading and description based on operation status and error details.
 * Allows for error-specific messaging for partially succeeded operations.
 */
function getResultText(
  result: OperationStatus | null,
  errorDetails: ErrorCode[] | null | undefined,
  translate: (key: string) => string,
): { heading: string; description: string } {
  switch (result) {
    case OperationStatus.Succeeded:
      return {
        heading: translate('Heading.Success'),
        description: translate('Description.DeepCopySuccess'),
      };

    case OperationStatus.PartiallySucceeded:
      // Check for specific error codes to provide more targeted messaging
      if (errorDetails?.includes(ErrorCode.MaterialVariantPresent)) {
        return {
          heading: translate('Heading.CopyCreatedWithErrors'),
          description: translate('Description.CopyCreatedWithMaterialVariantErrors'),
        };
      }
      // Add more error-specific cases here as needed
      // if (errorDetails?.includes(ErrorCode.SomeOtherError)) {
      //   return {
      //     heading: translate('Heading.CopyCreatedWithErrors'),
      //     description: translate('Description.CopyCreatedWithSomeOtherError'),
      //   };
      // }
      return {
        heading: translate('Heading.CopyCreatedWithErrors'),
        description: translate('Description.CopyCreatedWithErrors'),
      };

    case OperationStatus.InProgress:
      // We stopped polling, but the copy is still running and may yet succeed
      return {
        heading: translate('Heading.StillCopying'),
        description: translate('Description.DeepCopyStillInProgress'),
      };

    case OperationStatus.Failed:
    case null:
    default:
      return {
        heading: translate('Heading.CopyFailed'),
        description: translate('Description.DeepCopyFailed'),
      };
  }
}

const SellingPaidModelCopyResultModal: FunctionComponent<
  React.PropsWithChildren<SellingPaidModelCopyResultModalProps>
> = ({ open, result, assetUrl, errorDetails, onClose }) => {
  const { translate } = useTranslation();
  const { classes } = useSellingPaidModelCopyResultModalStyles();
  const { heading, description } = getResultText(result, errorDetails, translate);

  // Only a finished copy has an asset worth configuring
  const canConfigure =
    result === OperationStatus.Succeeded || result === OperationStatus.PartiallySucceeded;

  let icon = <ErrorOutlineOutlinedIcon color='error' />;
  if (result === OperationStatus.Succeeded) {
    icon = <CheckCircleOutlineIcon color='success' />;
  } else if (result === OperationStatus.InProgress) {
    icon = <InfoOutlinedIcon color='info' />;
  }

  return (
    <Dialog open={open} PaperProps={{ classes: { root: classes.dialogPaper } }}>
      <DialogTitle>
        <div className={classes.titleRow}>
          <Typography component='span' variant='h5'>
            {heading}
          </Typography>
          {icon}
        </div>
      </DialogTitle>
      <DialogContent classes={{ root: classes.content }}>
        <Grid container>
          <Typography variant='body1'>{description}</Typography>
        </Grid>
      </DialogContent>
      <DialogActions classes={{ root: classes.actions }}>
        <Button color='secondary' variant='outlined' onClick={onClose}>
          {translate('Action.Close')}
        </Button>
        {canConfigure && assetUrl && (
          <Button component={Link} href={assetUrl} target='_blank' variant='contained'>
            {translate('Action.Configure')}
          </Button>
        )}
      </DialogActions>
    </Dialog>
  );
};

export default SellingPaidModelCopyResultModal;
