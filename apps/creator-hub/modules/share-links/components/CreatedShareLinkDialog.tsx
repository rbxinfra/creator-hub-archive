import type { FunctionComponent } from 'react';
import React, { useCallback } from 'react';
import { IconButton } from '@rbx/foundation-ui';
import { withTranslation, useTranslation } from '@rbx/intl';
import {
  Button,
  DialogActions,
  DialogContent,
  DialogTitle,
  TextField,
  Typography,
  useTheme,
} from '@rbx/ui';
import { TranslationNamespace } from '@modules/miscellaneous/localization';
import useShareLinkDialogStyles from './ShareLinkDialog.styles';

type TCreatedShareLinkDialogProps = {
  shareLink: string;
  close: VoidFunction;
  copyLink: (link: string) => void;
  isMarketplaceLink?: boolean;
  secondaryAction?: React.ReactNode;
};

const CreatedShareLinkDialog: FunctionComponent<TCreatedShareLinkDialogProps> = ({
  shareLink,
  copyLink,
  close,
  isMarketplaceLink = false,
  secondaryAction,
}) => {
  const { translate } = useTranslation();
  const theme = useTheme();

  const {
    classes: { shareLinkResult, dialogSpacing },
  } = useShareLinkDialogStyles();

  const copyShareLink = useCallback(() => {
    if (shareLink) {
      copyLink(shareLink);
    }
  }, [copyLink, shareLink]);

  return (
    <>
      <DialogTitle classes={{ root: dialogSpacing }}>
        {translate('Heading.ShareYourLinkV2')}
      </DialogTitle>
      <DialogContent>
        <Typography variant='body1' color='secondary'>
          {isMarketplaceLink
            ? translate('Description.ShareYourAvatarItemLink')
            : translate('Description.ShareYourLink')}
        </Typography>
        <TextField
          id='share-link'
          label=''
          value={shareLink}
          disabled
          fullWidth
          multiline={isMarketplaceLink}
          classes={{ root: shareLinkResult }}
          sx={{
            '& .MuiInputBase-input.Mui-disabled': {
              WebkitTextFillColor: theme.palette.content.standard,
            },
          }}
          inputProps={{
            'data-testid': 'share-link',
            className: isMarketplaceLink ? '[word-break:break-all]' : undefined,
          }}
          InputProps={{
            endAdornment: (
              <IconButton
                icon='icon-regular-two-stacked-squares'
                ariaLabel={translate('Action.Copy')}
                variant='Standard'
                size='Medium'
                className='shrink-0 margin-left-small'
                onClick={copyShareLink}
              />
            ),
          }}
        />
      </DialogContent>
      <DialogActions>
        {secondaryAction}
        <Button size='large' variant='contained' onClick={close}>
          {translate('Action.Done')}
        </Button>
      </DialogActions>
    </>
  );
};

export default withTranslation(CreatedShareLinkDialog, [TranslationNamespace.ShareLinksManagement]);
