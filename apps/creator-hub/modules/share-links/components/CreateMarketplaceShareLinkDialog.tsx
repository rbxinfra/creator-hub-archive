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
import creatorLinksClient, {
  CreatorLinkErrorCode,
  readCreatorLinkErrorCode,
} from '@modules/clients/creatorLinks';
import type { Asset } from '@modules/miscellaneous/common';
import { TranslationNamespace } from '@modules/miscellaneous/localization';
import { useCurrentGroup } from '@modules/providers/groups/GroupsProvider';
import { useCreateCreatorLinkMutation } from '@modules/react-query/creatorLinks/creatorLinksQueries';
import MarketplaceLinkPreview from './MarketplaceLinkPreview';
import useShareLinkDialogStyles from './ShareLinkDialog.styles';

export const MAX_AVATAR_LINK_NAME_LENGTH = 32;
const POSITIVE_INTEGER_PATTERN = /^[1-9][0-9]*$/;

type TCreateMarketplaceShareLinkDialogProps = {
  onCreateLink: (link: CreatorLink) => void;
  close: VoidFunction;
  lockedTarget?: {
    targetType: CreatorLinkTargetType;
    targetId: string;
    name?: string;
    assetType?: Asset;
  };
};

const CreateMarketplaceShareLinkDialog: FunctionComponent<
  TCreateMarketplaceShareLinkDialogProps
> = ({ onCreateLink, close, lockedTarget }) => {
  const { translate, translateWithNamespace } = useTranslation();
  const {
    classes: { dialogSpacing },
  } = useShareLinkDialogStyles();
  const group = useCurrentGroup();

  const [targetType, setTargetType] = useState<CreatorLinkTargetType>(
    lockedTarget?.targetType ?? 'asset',
  );
  const [targetIdInput, setTargetIdInput] = useState(lockedTarget?.targetId ?? '');
  const [linkName, setLinkName] = useState('');
  const [linkNameError, setLinkNameError] = useState<string>();
  const [submitError, setSubmitError] = useState<string>();

  const { mutate: createLink, isPending: isCreating } =
    useCreateCreatorLinkMutation(creatorLinksClient);

  const isAsset = targetType === 'asset';
  const targetId = targetIdInput.trim();
  const isNameTooLong = linkName.trim().length > MAX_AVATAR_LINK_NAME_LENGTH;
  const isTargetIdInvalid = targetId !== '' && !POSITIVE_INTEGER_PATTERN.test(targetId);
  const canSubmit = targetId !== '' && !isTargetIdInvalid && !isNameTooLong && !isCreating;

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
      setLinkNameError(undefined);
      setSubmitError(undefined);
    },
    [],
  );

  const getCreateError = useCallback(
    (
      errorCode: CreatorLinkErrorCode | undefined,
    ): { field: 'linkName' | 'form'; message: string } => {
      switch (errorCode) {
        case CreatorLinkErrorCode.LinkNameModerated:
          return { field: 'linkName', message: translate('Label.FilterError') };
        case CreatorLinkErrorCode.LinkNameTooLong:
          return {
            field: 'linkName',
            message: translate('Error.LinkNameTooLong', {
              maxLength: String(MAX_AVATAR_LINK_NAME_LENGTH),
            }),
          };
        case CreatorLinkErrorCode.ItemNotFound:
          return {
            field: 'form',
            message: translate('Error.ItemNotFound'),
          };
        case CreatorLinkErrorCode.UserCannotConfigureItem:
          return {
            field: 'form',
            message: translateWithNamespace(
              TranslationNamespace.Error,
              'Error.Publish.InvalidPermissions',
            ),
          };
        case CreatorLinkErrorCode.OwnerNotItemCreator:
          return {
            field: 'form',
            message: translate('Error.NotItemCreator'),
          };
        case CreatorLinkErrorCode.ItemNotApproved:
        case CreatorLinkErrorCode.ItemDelisted:
        case CreatorLinkErrorCode.ItemNotOnMarketplace:
          return {
            field: 'form',
            message: translate('Error.ItemNotEligible'),
          };
        case CreatorLinkErrorCode.ItemLinkLimitReached:
          return {
            field: 'form',
            message: translate('Error.ItemLinkLimitReached'),
          };
        case CreatorLinkErrorCode.DailyLinkLimitReached:
          return {
            field: 'form',
            message: translate('Error.DailyLinkLimitReached'),
          };
        case CreatorLinkErrorCode.TextFilterUnavailable:
        case CreatorLinkErrorCode.MissingAuthenticatedUser:
        case CreatorLinkErrorCode.InvalidRequest:
        case CreatorLinkErrorCode.OwnerRequired:
        case CreatorLinkErrorCode.TargetIdRequired:
        case CreatorLinkErrorCode.TargetTypeInvalid:
        case CreatorLinkErrorCode.TargetTypeNotSupported:
        case CreatorLinkErrorCode.TargetFilterIncomplete:
        case CreatorLinkErrorCode.LinkIdInvalid:
        case CreatorLinkErrorCode.PageSizeInvalid:
        case CreatorLinkErrorCode.PageTokenInvalid:
        case CreatorLinkErrorCode.LinkNotFound:
        case CreatorLinkErrorCode.UserCannotViewLink:
        case CreatorLinkErrorCode.UserCannotDeleteLink:
        case CreatorLinkErrorCode.UserCannotListLinks:
        case undefined:
        default:
          return { field: 'form', message: translate('Label.SomethingWentWrong') };
      }
    },
    [translate, translateWithNamespace],
  );

  const onCreateError = useCallback(
    async (error: unknown) => {
      const { field, message } = getCreateError(await readCreatorLinkErrorCode(error));
      if (field === 'linkName') {
        setLinkNameError(message);
      } else {
        setSubmitError(message);
      }
    },
    [getCreateError],
  );

  const onSubmit = () => {
    if (!canSubmit) {
      return;
    }
    setLinkNameError(undefined);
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
        onError: (error) => {
          void onCreateError(error);
        },
      },
    );
  };

  return (
    <>
      <DialogTitle classes={{ root: dialogSpacing }}>{translate('Heading.CreateLink')}</DialogTitle>
      <DialogContent>
        {!lockedTarget && (
          <>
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
              error={isTargetIdInvalid}
              helperText=' '
              inputProps={{
                inputMode: 'numeric',
                'data-testid': 'marketplace-share-link-target-id',
              }}
            />
          </>
        )}
        <TextField
          fullWidth
          margin='dense'
          id='marketplace-share-link-name'
          autoComplete='off'
          label={translate('Label.LinkNameOptional')}
          value={linkName}
          onChange={onLinkNameChange}
          error={isNameTooLong || linkNameError !== undefined}
          helperText={
            isNameTooLong
              ? translate('Error.LinkNameTooLong', {
                  maxLength: String(MAX_AVATAR_LINK_NAME_LENGTH),
                })
              : (linkNameError ?? `${linkName.trim().length}/${MAX_AVATAR_LINK_NAME_LENGTH}`)
          }
          inputProps={{ 'data-testid': 'marketplace-share-link-name' }}
        />
        {submitError && (
          <Typography variant='body2' color='error'>
            {submitError}
          </Typography>
        )}
        {lockedTarget && (
          <MarketplaceLinkPreview
            targetType={lockedTarget.targetType}
            targetId={lockedTarget.targetId}
            name={lockedTarget.name}
            assetType={lockedTarget.assetType}
          />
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
  TranslationNamespace.Error,
  TranslationNamespace.ItemModel,
]);
