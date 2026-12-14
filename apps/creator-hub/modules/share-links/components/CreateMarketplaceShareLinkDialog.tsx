import type { FunctionComponent } from 'react';
import { useCallback, useState } from 'react';
import {
  Button,
  DialogBody,
  DialogFooter,
  DialogTitle,
  IconButton,
  ProgressCircle,
  TextInput,
  Tooltip,
  TooltipTrigger,
} from '@rbx/foundation-ui';
import { useTranslation, withTranslation } from '@rbx/intl';
import type { CreatorLink, CreatorLinkTargetType } from '@modules/clients/creatorLinks';
import creatorLinksClient, {
  CreatorLinkErrorCode,
  readCreatorLinkErrorCode,
} from '@modules/clients/creatorLinks';
import type { Asset } from '@modules/miscellaneous/common';
import { TranslationNamespace } from '@modules/miscellaneous/localization';
import { useCurrentGroup } from '@modules/providers/groups/GroupsProvider';
import { useCreateCreatorLinkMutation } from '@modules/react-query/creatorLinks/creatorLinksQueries';
import type { TMarketplaceItem } from '../hooks/useMarketplaceItemSearch';
import type { TMarketplaceShareLinkTargetCheck } from '../hooks/useMarketplaceShareLinkTargetCheck';
import useMarketplaceShareLinkTargetCheck from '../hooks/useMarketplaceShareLinkTargetCheck';
import MarketplaceItemSearch from './MarketplaceItemSearch';
import MarketplaceLinkPreview from './MarketplaceLinkPreview';

export const MAX_AVATAR_LINK_NAME_LENGTH = 32;

export type TCreateMarketplaceShareLinkDialogProps = {
  onCreateLink: (link: CreatorLink) => void;
  close: VoidFunction;
  lockedTarget?: {
    targetType: CreatorLinkTargetType;
    targetId: string;
    name?: string;
    assetType?: Asset;
  };
  /**
   * Whether to check the locked target before previewing it, for callers that didn't (e.g. a target
   * from the share links page's URL filter). The item card already checks its item.
   */
  shouldCheckLockedTarget?: boolean;
};

const CreateMarketplaceShareLinkDialog: FunctionComponent<
  TCreateMarketplaceShareLinkDialogProps
> = ({ onCreateLink, close, lockedTarget, shouldCheckLockedTarget = false }) => {
  const { translate, translateWithNamespace } = useTranslation();
  const group = useCurrentGroup();

  const [selectedItem, setSelectedItem] = useState<TMarketplaceItem>();
  const [linkName, setLinkName] = useState('');
  const [linkNameError, setLinkNameError] = useState<string>();
  const [submitError, setSubmitError] = useState<string>();

  const { mutate: createLink, isPending: isCreating } =
    useCreateCreatorLinkMutation(creatorLinksClient);

  const target:
    | { targetType: CreatorLinkTargetType; targetId: string; name?: string; assetType?: Asset }
    | undefined = lockedTarget ?? selectedItem;
  // Looks aren't item configuration items, so the backend checks them.
  const getItemToCheck = (): TMarketplaceItem | undefined => {
    if (!lockedTarget) {
      return selectedItem;
    }
    return shouldCheckLockedTarget && lockedTarget.targetType !== 'look'
      ? { targetType: lockedTarget.targetType, targetId: lockedTarget.targetId }
      : undefined;
  };
  const itemToCheck = getItemToCheck();
  const check: TMarketplaceShareLinkTargetCheck | undefined =
    useMarketplaceShareLinkTargetCheck(itemToCheck);
  const isTargetUsable = check === undefined || check.status === 'eligible';
  const isNameTooLong = linkName.trim().length > MAX_AVATAR_LINK_NAME_LENGTH;
  const canSubmit = target !== undefined && isTargetUsable && !isNameTooLong && !isCreating;

  const getCheckError = (): string | undefined => {
    if (check?.status === 'error') {
      return translate('Label.SomethingWentWrong');
    }
    if (check?.status !== 'ineligible') {
      return undefined;
    }
    switch (check.problem) {
      case 'notFound':
        return translate('Error.ItemNotFound');
      case 'noAccess':
        return translateWithNamespace(
          TranslationNamespace.Error,
          'Error.Publish.InvalidPermissions',
        );
      case 'notOwner':
        return translate('Error.NotItemCreator');
      case 'notEligible':
        return translate('Error.ItemNotEligible');
      default:
        return translate('Label.SomethingWentWrong');
    }
  };
  const checkError = getCheckError();

  const onSelectItem = useCallback((item: TMarketplaceItem | undefined) => {
    setSelectedItem(item);
    setSubmitError(undefined);
  }, []);

  const onLinkNameChange = useCallback((event: React.ChangeEvent<HTMLInputElement>) => {
    setLinkName(event.target.value);
    setLinkNameError(undefined);
    setSubmitError(undefined);
  }, []);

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
        case CreatorLinkErrorCode.ItemFree:
          return {
            field: 'form',
            message: translate('Error.ItemIsFree'),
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
    if (!canSubmit || !target) {
      return;
    }
    setLinkNameError(undefined);
    setSubmitError(undefined);
    const trimmedName = linkName.trim();
    createLink(
      {
        targetId: target.targetId,
        targetType: target.targetType,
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
      <DialogBody className='flex flex-col gap-medium'>
        <DialogTitle className='text-heading-small margin-y-none'>
          {translate('Heading.CreateLink')}
        </DialogTitle>
        {!lockedTarget && (
          <MarketplaceItemSearch
            value={selectedItem}
            onChange={onSelectItem}
            isRequired
            label={translate('Label.Item')}
            placeholder={translate('Label.SearchItemsOrEnterId')}
          />
        )}
        <TextInput
          size='Large'
          id='marketplace-share-link-name'
          autoComplete='off'
          label={translate('Label.LinkNameOptional')}
          value={linkName}
          onChange={onLinkNameChange}
          hasError={isNameTooLong || linkNameError !== undefined}
          helperText={
            isNameTooLong
              ? translate('Error.LinkNameTooLong', {
                  maxLength: String(MAX_AVATAR_LINK_NAME_LENGTH),
                })
              : (linkNameError ?? `${linkName.trim().length}/${MAX_AVATAR_LINK_NAME_LENGTH}`)
          }
          data-testid='marketplace-share-link-name'
        />
        {submitError && (
          <span className='text-body-medium content-system-alert'>{submitError}</span>
        )}
        {check?.status === 'loading' && (
          <div className='flex justify-center padding-medium'>
            <ProgressCircle
              variant='Indeterminate'
              size='Medium'
              ariaLabel={translate('Label.Loading')}
            />
          </div>
        )}
        {checkError && (
          <span
            className='text-body-medium content-system-alert'
            data-testid='marketplace-share-link-item-error'>
            {checkError}
          </span>
        )}
        {target && isTargetUsable && (
          <MarketplaceLinkPreview
            key={`${target.targetType}:${target.targetId}`}
            targetType={target.targetType}
            targetId={target.targetId}
            name={target.name ?? (check?.status === 'eligible' ? check.name : undefined)}
            assetType={
              target.assetType ?? (check?.status === 'eligible' ? check.assetType : undefined)
            }
          />
        )}
      </DialogBody>
      <DialogFooter className='flex flex-row items-center justify-end gap-small'>
        <Button variant='Standard' size='Medium' onClick={close}>
          {translate('Action.Cancel')}
        </Button>
        <Button
          variant='Emphasis'
          size='Medium'
          onClick={onSubmit}
          isDisabled={!canSubmit}
          isLoading={isCreating}>
          {translateWithNamespace(TranslationNamespace.Controls, 'Action.Create')}
        </Button>
        <Tooltip position='top-end' title={translate('Description.AvatarItemShareLinkLimit')}>
          <TooltipTrigger asChild>
            <IconButton
              ariaLabel={translate('Description.AvatarItemShareLinkLimit')}
              icon='icon-regular-circle-i'
              variant='Utility'
              size='Small'
              type='button'
            />
          </TooltipTrigger>
        </Tooltip>
      </DialogFooter>
    </>
  );
};

export default withTranslation(CreateMarketplaceShareLinkDialog, [
  TranslationNamespace.Controls,
  TranslationNamespace.ShareLinksManagement,
  TranslationNamespace.Error,
  TranslationNamespace.ItemModel,
]);
