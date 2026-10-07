import type { FunctionComponent } from 'react';
import { useCallback, useState } from 'react';
import { useTranslation, withTranslation } from '@rbx/intl';
import {
  Button,
  DialogActions,
  DialogContent,
  DialogTitle,
  MenuItem,
  TextField,
  Typography,
} from '@rbx/ui';
import type { CreatorLink, CreatorLinkTargetType } from '@modules/clients/creatorLinks';
import creatorLinksClient from '@modules/clients/creatorLinks';
import { TranslationNamespace } from '@modules/miscellaneous/localization';
import { useCurrentGroup } from '@modules/providers/groups/GroupsProvider';
import { useCreateCreatorLinkMutation } from '@modules/react-query/creatorLinks/creatorLinksQueries';
import useShareLinkDialogStyles from './ShareLinkDialog.styles';

export const MAX_AVATAR_LINK_NAME_LENGTH = 32;

type TCreateMarketplaceShareLinkDialogProps = {
  onCreateLink: (link: CreatorLink) => void;
  close: VoidFunction;
};

const CreateMarketplaceShareLinkDialog: FunctionComponent<
  TCreateMarketplaceShareLinkDialogProps
> = ({ onCreateLink, close }) => {
  const { translate } = useTranslation();
  const {
    classes: { dialogSpacing },
  } = useShareLinkDialogStyles();
  const group = useCurrentGroup();

  const [targetType, setTargetType] = useState<CreatorLinkTargetType>('asset');
  const [targetIdInput, setTargetIdInput] = useState('');
  const [linkName, setLinkName] = useState('');
  const [submitError, setSubmitError] = useState<string>();

  const { mutate: createLink, isPending: isCreating } =
    useCreateCreatorLinkMutation(creatorLinksClient);

  const isAsset = targetType === 'asset';
  const targetId = targetIdInput.trim();
  const isNameTooLong = linkName.trim().length > MAX_AVATAR_LINK_NAME_LENGTH;
  const canSubmit = targetId !== '' && !isNameTooLong && !isCreating;

  const onTargetIdChange = useCallback(
    (event: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => {
      setTargetIdInput(event.target.value);
      setSubmitError(undefined);
    },
    [],
  );

  const onTargetTypeChange = useCallback(
    (event: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => {
      const { value } = event.target;
      if (value === 'asset' || value === 'bundle') {
        setTargetType(value);
        setSubmitError(undefined);
      }
    },
    [],
  );

  const onLinkNameChange = useCallback(
    (event: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => {
      setLinkName(event.target.value);
      setSubmitError(undefined);
    },
    [],
  );

  const onSubmit = () => {
    if (!canSubmit) {
      return;
    }
    setSubmitError(undefined);
    const trimmedName = linkName.trim();
    createLink(
      {
        targetId,
        targetType,
        linkName: trimmedName === '' ? undefined : trimmedName,
        ownerGroupId: group?.id,
      },
      {
        onSuccess: onCreateLink,
        onError: () => setSubmitError(translate('Label.SomethingWentWrong')),
      },
    );
  };

  return (
    <>
      <DialogTitle classes={{ root: dialogSpacing }}>{translate('Heading.CreateLink')}</DialogTitle>
      <DialogContent>
        <TextField
          select
          fullWidth
          margin='dense'
          id='marketplace-share-link-target-type'
          label={translate('Label.ItemType')}
          value={targetType}
          onChange={onTargetTypeChange}
          helperText=' '
          inputProps={{ 'data-testid': 'marketplace-share-link-target-type' }}>
          <MenuItem value='asset'>{translate('Label.TargetTypeAsset')}</MenuItem>
          <MenuItem value='bundle'>{translate('Label.TargetTypeBundle')}</MenuItem>
        </TextField>
        <TextField
          fullWidth
          required
          margin='dense'
          id='marketplace-share-link-target-id'
          autoComplete='off'
          label={isAsset ? translate('Label.AssetId') : translate('Label.BundleId')}
          value={targetIdInput}
          onChange={onTargetIdChange}
          helperText=' '
          inputProps={{ inputMode: 'numeric', 'data-testid': 'marketplace-share-link-target-id' }}
        />
        <TextField
          fullWidth
          margin='dense'
          id='marketplace-share-link-name'
          autoComplete='off'
          label={translate('Label.LinkNameOptional')}
          value={linkName}
          onChange={onLinkNameChange}
          error={isNameTooLong}
          helperText={
            isNameTooLong
              ? translate('Error.LinkNameTooLong', {
                  maxLength: String(MAX_AVATAR_LINK_NAME_LENGTH),
                })
              : `${linkName.trim().length}/${MAX_AVATAR_LINK_NAME_LENGTH}`
          }
          inputProps={{ 'data-testid': 'marketplace-share-link-name' }}
        />
        {submitError && (
          <Typography variant='body2' color='error'>
            {submitError}
          </Typography>
        )}
      </DialogContent>
      <DialogActions>
        <Button variant='outlined' color='secondary' onClick={close}>
          {translate('Action.Cancel')}
        </Button>
        <Button onClick={onSubmit} variant='contained' disabled={!canSubmit} loading={isCreating}>
          {translate('Action.GenerateLink')}
        </Button>
      </DialogActions>
    </>
  );
};

export default withTranslation(CreateMarketplaceShareLinkDialog, [
  TranslationNamespace.ShareLinksManagement,
]);
