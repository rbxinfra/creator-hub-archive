import type { FunctionComponent } from 'react';
import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { SubmitHandler, ControllerRenderProps } from 'react-hook-form';
import { useForm, useWatch, Controller } from 'react-hook-form';
import { useTranslation } from '@rbx/intl';
import {
  Typography,
  Grid,
  makeStyles,
  useSnackbar,
  Button,
  Divider,
  FormHelperText,
  TextField,
  Alert,
  LaunchIcon,
  FileCopyOutlinedIcon,
  IconButton,
  Tooltip,
  RobuxIcon,
  AlertTitle,
  FormControlLabel,
  Switch,
  Chip,
} from '@rbx/ui';
import useTranslationWrapper from '@modules/analytics-translations/useTranslationWrapper';
import { translationKey } from '@modules/analytics-translations/wrapperFunctions';
import useAssetDraftStatusCopy from '@modules/asset-privacy/hooks/useAssetDraftStatusCopy';
import type { GroupSocialLink } from '@modules/clients/groups';
import groupsClient from '@modules/clients/groups';
import type { User } from '@modules/clients/users';
import tryParseResponseError from '@modules/clients/utils/tryParseResponseError';
import { FormMode, toastDurationTime } from '@modules/miscellaneous/common';
import {
  ASSET_ACCESS_PRIVACY,
  ASSET_DRAFT_STATUS,
} from '@modules/miscellaneous/common/constants/linkConstants';
import { useUnifiedLoggerProvider } from '@modules/miscellaneous/hooks/UnifiedLoggerProvider';
import { TranslationNamespace } from '@modules/miscellaneous/localization';
import { getEnumKeyByValue } from '@modules/miscellaneous/utils';
import { useUpdateGroupCreatorSettings } from '@modules/react-query/assetPermissions';
import useSocialLinksBehavior from '@modules/social-links/hooks/useSocialLinksBehavior';
import SocialLinkAgeVerificationUpsellBanner from '@modules/social-links/SocialLinkAgeVerificationUpsellBanner';
import { getSocialLinksUpsellCopy } from '@modules/social-links/utils/socialLinksVerificationUtils';
import type {
  ConfigureGroupFormType,
  GroupConfiguration,
  GroupIcon,
} from '../../ConfigureGroupTypes';
import { GroupNameChangeCost } from '../../constants/groupConstants';
import useCurrentGroup from '../../hooks/useCurrentGroup';
import GroupErrorCodes from '../../interface/GroupErrorCodes';
import { OrganizationsEventName, logOrganizationsEvent } from '../../utils/eventUtils';
import { validateGroupSocialLink } from '../../utils/groupUtils';
import IconUploader from '../IconUploader';
import GroupFeaturesStatus from '../moderation/GroupFeaturesStatus';
import SocialLinksTable from '../SocialLinksTable';
import ConfigureGroupFormDialog, {
  FieldRequiringConfirmation,
  fieldsRequiringConfirmation,
} from './ConfigureGroupFormDialog';
import OwnershipSection from './OwnershipSection';

const useConfigureGroupFormStyles = makeStyles()((theme) => ({
  configureButton: {
    margin: '0 12px',
    [theme.breakpoints.down('Large')]: {
      margin: '12px 0',
    },
  },

  dialogButton: {
    padding: '0 4px',
  },

  pageContainer: {
    width: '100%',
    height: '100%',
    minHeight: 450,
  },

  formContainer: {
    width: '100%',
    '& > *:not(:last-child)': {
      paddingBottom: 48,
    },
    [theme.breakpoints.down('Large')]: {
      paddingLeft: 12,
      paddingRight: 12,
    },
  },

  inputFormPadding: {
    width: '100%',
    '& > *:not(:last-child)': {
      paddingBottom: 32,
    },
  },

  innerSectionPadding: {
    width: '100%',
    '& > *:not(:last-child)': {
      paddingBottom: 8,
    },
  },

  errorMessageStyles: {
    width: '100%',
    marginTop: 4,
    paddingLeft: 14,
    paddingRight: 14,
    color: theme.palette.actionV2.important.fill,
    fontWeight: 'bold',
    fontSize: 12,
  },

  buttonContainer: {
    padding: '32px 0',
    flexDirection: 'row',
    [theme.breakpoints.down('Large')]: {
      flexDirection: 'column',
    },
  },

  floatingFooter: {
    backgroundColor: theme.palette.surface[0],
    transition: 'opacity 0.2s, display 0.2s allow-discrete',
    opacity: 1,
    '&[hidden]': {
      opacity: 0,
      pointerEvents: 'none',
    },
  },

  alertContainer: {
    marginTop: 8,
  },

  descriptionField: {
    '& > * > div': {
      minHeight: 180,
      alignItems: 'baseline',
    },
  },

  priceIcon: {
    verticalAlign: 'sub',
    fontSize: '1rem',
  },

  alertTitle: {
    marginBottom: 8,
  },
}));

const ConfigureGroupRegisterOptions = {
  name: {
    required: 'Error.OrganizationNameRequired',
    maxLength: 50,
  },
};

export type ConfigureGroupFormProps = {
  groupConfiguration: GroupConfiguration;
  refreshGroupConfiguration: () => Promise<void>;
  isGroupConfigurationReady: boolean;
  enableCreatorPrivacySettings: boolean;
  enableAssetDraftStatusSettings?: boolean;
  // The group's creator settings couldn't be loaded, so its asset draft status is unknown.
  assetDraftStatusLoadFailed?: boolean;
  // The group's social links couldn't be loaded, so the section shows an error instead of an editable list.
  socialLinksLoadFailed?: boolean;
  disabled?: boolean;
  readOnly?: boolean;
};

const ConfigureGroupForm: FunctionComponent<React.PropsWithChildren<ConfigureGroupFormProps>> = ({
  groupConfiguration,
  refreshGroupConfiguration,
  isGroupConfigurationReady,
  enableCreatorPrivacySettings,
  enableAssetDraftStatusSettings = false,
  assetDraftStatusLoadFailed = false,
  socialLinksLoadFailed = false,
  disabled = false,
  readOnly = false,
}) => {
  const {
    classes: {
      dialogButton,
      formContainer,
      inputFormPadding,
      innerSectionPadding,
      configureButton,
      errorMessageStyles,
      buttonContainer,
      floatingFooter,
      alertContainer,
      descriptionField,
      priceIcon,
      alertTitle,
    },
  } = useConfigureGroupFormStyles();

  const translation = useTranslation();
  const { translate } = translation;
  const { tPendingTranslation } = useTranslationWrapper(translation);
  const { enqueue, close } = useSnackbar();
  const { unifiedLogger } = useUnifiedLoggerProvider();
  const { refreshPermission, isOwner } = useCurrentGroup();

  const { title: ageVerificationUpsellTitle, description: ageVerificationUpsellDescription } =
    getSocialLinksUpsellCopy(
      groupConfiguration.groupSocialLinksAgeVerificationStatus,
      'community',
      isOwner,
    );

  const {
    data: { shouldHideSocialLinksSection, shouldDisableSocialLinkCreation },
  } = useSocialLinksBehavior();

  const [formSubmissionErrorMsg, setFormSubmissionErrorMsg] = useState<string | null>(null);
  const [hasError, setHasError] = useState<boolean>(false);
  const [transferRecipient] = useState<User | undefined>();
  const [confirmationDialogOpen, setConfirmationDialogOpen] = useState<boolean>(false);
  const { mutateAsync: updateCreatorSettings } = useUpdateGroupCreatorSettings();
  const assetDraftStatusCopy = useAssetDraftStatusCopy();

  const configureGroupFormDefaultValue = useMemo(
    () => ({
      icon: groupConfiguration.icon,
      name: groupConfiguration.name,
      description: groupConfiguration.description,
      socialLinks: groupConfiguration.socialLinks,
      owner: groupConfiguration.owner,
      assetPrivacyDefaultRestricted: groupConfiguration.assetPrivacyDefaultRestricted,
      assetDraftStatusEnabled: groupConfiguration.assetDraftStatusEnabled ?? false,
    }),
    [groupConfiguration],
  );

  const { getValues, handleSubmit, control, setValue, formState, reset, resetField } =
    useForm<ConfigureGroupFormType>({
      mode: FormMode.OnChange,
      reValidateMode: FormMode.OnChange,
      defaultValues: configureGroupFormDefaultValue,
      shouldUnregister: true,
    });
  const { isSubmitting, errors, isValid, isValidating, isDirty, dirtyFields } = formState;

  const isAssetPrivacyOn = useWatch({ control, name: 'assetPrivacyDefaultRestricted' });
  // Set when turning Asset Privacy off also turned draft status off. That draft status change is confirmed by the
  // Asset Privacy dialog (as on the user page), and turning Asset Privacy back on before saving restores it.
  const [draftStatusTurnedOffWithAssetPrivacy, setDraftStatusTurnedOffWithAssetPrivacy] =
    useState(false);

  // Draft status requires Asset Privacy, so turning Asset Privacy off also turns draft status off. Both changes
  // are confirmed together and saved in one request.
  const handleAssetPrivacyChange = useCallback(
    (isRestricted: boolean, onChange: (value: boolean) => void) => {
      onChange(isRestricted);
      if (!enableAssetDraftStatusSettings) {
        return;
      }
      if (!isRestricted) {
        // Only this opt-out's own change counts: if the creator already turned draft status off, that change
        // is confirmed on its own.
        const isDraftStatusOn = getValues('assetDraftStatusEnabled') === true;
        setDraftStatusTurnedOffWithAssetPrivacy(isDraftStatusOn);
        if (isDraftStatusOn) {
          setValue('assetDraftStatusEnabled', false, { shouldDirty: true });
        }
      } else if (draftStatusTurnedOffWithAssetPrivacy) {
        setDraftStatusTurnedOffWithAssetPrivacy(false);
        resetField('assetDraftStatusEnabled');
      }
    },
    [
      draftStatusTurnedOffWithAssetPrivacy,
      enableAssetDraftStatusSettings,
      getValues,
      resetField,
      setValue,
    ],
  );

  // Would use memo here, but the dirtyFields object seems to be modified in place, so it can't be used as a dependency
  // Only applies while the Asset Privacy opt-out is pending, so it no longer applies once a save resets the form.
  const isDraftStatusTurnedOffWithAssetPrivacy =
    draftStatusTurnedOffWithAssetPrivacy &&
    !!dirtyFields.assetPrivacyDefaultRestricted &&
    !isAssetPrivacyOn;
  const dirtyFieldsRequiringConfirmation = fieldsRequiringConfirmation.filter((field) => {
    // Draft status turned off along with Asset Privacy is confirmed by the Asset Privacy dialog.
    if (
      field === FieldRequiringConfirmation.ASSET_DRAFT_STATUS_ENABLED &&
      isDraftStatusTurnedOffWithAssetPrivacy
    ) {
      return false;
    }
    if (
      field === FieldRequiringConfirmation.ASSET_PRIVACY_DEFAULT_RESTRICTED ||
      field === FieldRequiringConfirmation.ASSET_DRAFT_STATUS_ENABLED
    ) {
      // The user only needs to confirm if they're opting out
      return dirtyFields[field] && !getValues(field);
    }
    // For all other fields, just check if they are dirty
    return dirtyFields[field];
  });

  const handleFormCancel = useCallback(() => {
    setDraftStatusTurnedOffWithAssetPrivacy(false);
    if (reset) {
      reset(configureGroupFormDefaultValue);
    }
  }, [configureGroupFormDefaultValue, reset]);

  const handleCancelDialog = useCallback(() => {
    setDraftStatusTurnedOffWithAssetPrivacy(false);
    fieldsRequiringConfirmation.forEach((field) => {
      resetField(field);
    });
    setConfirmationDialogOpen(false);
  }, [resetField, setConfirmationDialogOpen]);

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

  const handleCopyGroupId = useCallback(() => {
    if (!groupConfiguration.id) {
      return;
    }
    void navigator.clipboard.writeText(groupConfiguration.id.toString()).then(() => {
      showBottomToast(translate('Message.GroupIdCopied'));
    });
  }, [groupConfiguration.id, showBottomToast, translate]);

  const handleIconChange = useCallback(
    (newValue: GroupIcon, fieldOnChange: ControllerRenderProps['onChange']) => {
      setValue('icon', newValue);
      fieldOnChange(newValue);
    },
    [setValue],
  );

  const handleSocialLinkChange = useCallback(
    (newSocialLinks: GroupSocialLink[], fieldOnChange: ControllerRenderProps['onChange']) => {
      const hasInvalidLink = newSocialLinks.find((link) => !validateGroupSocialLink(link));
      setHasError(hasInvalidLink !== undefined);

      setValue('socialLinks', newSocialLinks);
      fieldOnChange(newSocialLinks);
    },
    [setValue],
  );

  const configureGroupIcon = useCallback(
    async (groupId: number, icon: GroupIcon) => {
      if (!dirtyFields.icon || icon.file === undefined) {
        return;
      }
      try {
        await groupsClient.patchGroupIcon({
          groupId,
          files: icon.file,
        });
      } catch (errRes) {
        let errorMsgKey = 'Error.UnknownError';
        const err = await tryParseResponseError(errRes);
        if (err) {
          const nameOfError = getEnumKeyByValue(GroupErrorCodes, err.code);
          if (nameOfError) {
            errorMsgKey = `Error.${nameOfError}`;
          }
        }
        throw new Error(errorMsgKey, { cause: errRes });
      }
    },
    [dirtyFields],
  );

  const configureGroupName = useCallback(
    async (groupId: number, name: string) => {
      if (!dirtyFields.name) {
        return;
      }
      try {
        await groupsClient.patchGroupName({
          groupId,
          request: {
            name,
          },
        });
      } catch (errRes) {
        let errorMsgKey = 'Error.UnknownError';
        const err = await tryParseResponseError(errRes);
        if (err) {
          const nameOfError = getEnumKeyByValue(GroupErrorCodes, err.code);
          if (nameOfError) {
            errorMsgKey = `Error.${nameOfError}`;
          }
        }
        throw new Error(errorMsgKey, { cause: errRes });
      }
    },
    [dirtyFields],
  );

  const configureGroupDescription = useCallback(
    async (groupId: number, description: string) => {
      if (!dirtyFields.description) {
        return;
      }
      try {
        await groupsClient.patchGroupDescription({
          groupId,
          request: {
            description,
          },
        });
      } catch (errRes) {
        let errorMsgKey = 'Error.UnknownError';
        const err = await tryParseResponseError(errRes);
        if (err) {
          const nameOfError = getEnumKeyByValue(GroupErrorCodes, err.code);
          if (nameOfError) {
            errorMsgKey = `Error.${nameOfError}`;
          }
        }
        throw new Error(errorMsgKey, { cause: errRes });
      }
    },
    [dirtyFields],
  );

  const configureGroupSocialLinks = useCallback(
    async (
      groupId: number,
      previousSocialLinks: GroupSocialLink[],
      socialLinks: GroupSocialLink[],
    ) => {
      if (!dirtyFields.socialLinks) {
        return;
      }
      try {
        // Delete removed links before creating replacements of the same type or hitting the limit.
        await Promise.all(
          previousSocialLinks.flatMap((prevLink) =>
            prevLink.id && !socialLinks.some((link) => link.id === prevLink.id)
              ? [groupsClient.deleteGroupSocialLink({ groupId, socialLinkId: prevLink.id })]
              : [],
          ),
        );

        const updatePromises = previousSocialLinks.map(async (prevLink) => {
          if (!prevLink.id) {
            return undefined;
          }

          const newLink = socialLinks.find((l) => l.id === prevLink.id);

          // Removed links were deleted before updates and creations.
          if (newLink === undefined) {
            return undefined;
          }

          // Link still exists, update if it has been modified
          if (
            newLink.title !== prevLink.title ||
            newLink.url !== prevLink.url ||
            newLink.type !== prevLink.type
          ) {
            return groupsClient.patchGroupSocialLink({
              groupId,
              socialLinkId: prevLink.id,
              request: {
                url: newLink.url,
                title: newLink.title,
                type: newLink.type,
              },
            });
          }

          return undefined;
        });

        // Create new links
        const creationPromises = socialLinks.map((newLink) => {
          // Do not save blank links
          if (!newLink.title || !newLink.url || newLink.type === undefined) {
            return undefined;
          }

          // If link does not have id, then it has not yet been created
          if (!newLink.id) {
            return groupsClient.postGroupSocialLink({
              groupId,
              request: {
                url: newLink.url,
                title: newLink.title,
                type: newLink.type,
              },
            });
          }

          return undefined;
        });

        await Promise.all([...updatePromises, ...creationPromises]);
      } catch (errRes) {
        let errorMsgKey = 'Error.UnknownError';
        const err = await tryParseResponseError(errRes);
        if (err) {
          const nameOfError = getEnumKeyByValue(GroupErrorCodes, err.code);
          if (nameOfError) {
            errorMsgKey = `Error.${nameOfError}`;
          }
        }
        throw new Error(errorMsgKey, { cause: errRes });
      }
    },
    [dirtyFields],
  );

  const configureOwner = useCallback(
    async (groupId: number, owner: User) => {
      if (!dirtyFields.owner || !owner.id) {
        return;
      }
      try {
        await groupsClient.postGroupOwner({
          groupId,
          changeOwnerRequest: {
            userId: owner.id,
          },
        });

        resetField('owner', { defaultValue: owner });

        void refreshPermission();
      } catch (errRes) {
        let errorMsgKey = 'Error.UnknownError';
        const err = await tryParseResponseError(errRes);
        if (err) {
          const nameOfError = getEnumKeyByValue(GroupErrorCodes, err.code);
          if (nameOfError) {
            errorMsgKey = `Error.${nameOfError}`;
          }
        }
        throw new Error(errorMsgKey, { cause: errRes });
      }
    },
    [dirtyFields.owner, refreshPermission, resetField],
  );

  // Asset privacy and asset draft status are saved in one request, so the creator settings cache (and with it the
  // form's default values) is updated once, after both are saved.
  const getCreatorSettingsUpdate = useCallback(
    (data: ConfigureGroupFormType) => {
      const isRestricted =
        enableCreatorPrivacySettings && dirtyFields.assetPrivacyDefaultRestricted
          ? data.assetPrivacyDefaultRestricted
          : undefined;
      const isDraftStatusEnabled =
        enableAssetDraftStatusSettings && dirtyFields.assetDraftStatusEnabled
          ? data.assetDraftStatusEnabled
          : undefined;
      return { isRestricted, isDraftStatusEnabled };
    },
    [
      dirtyFields.assetDraftStatusEnabled,
      dirtyFields.assetPrivacyDefaultRestricted,
      enableAssetDraftStatusSettings,
      enableCreatorPrivacySettings,
    ],
  );

  const configureCreatorSettings = useCallback(
    async (
      groupId: number,
      { isRestricted, isDraftStatusEnabled }: ReturnType<typeof getCreatorSettingsUpdate>,
    ) => {
      if (isRestricted === undefined && isDraftStatusEnabled === undefined) {
        return;
      }
      await updateCreatorSettings({ groupId, isRestricted, isDraftStatusEnabled });
    },
    [updateCreatorSettings],
  );

  const mergeErrorMsg = useCallback(
    (
      iconRes: PromiseSettledResult<unknown>,
      nameRes: PromiseSettledResult<unknown>,
      descriptionRes: PromiseSettledResult<unknown>,
      socialLinksRenameRes: PromiseSettledResult<unknown>,
      creatorSettingsRes: PromiseSettledResult<unknown>,
      creatorSettingsUpdate: ReturnType<typeof getCreatorSettingsUpdate>,
    ) => {
      const errorFields = [];
      let failureReasonKey = '';
      if (iconRes.status === 'rejected') {
        failureReasonKey =
          iconRes.reason instanceof Error ? iconRes.reason.message : 'Error.UnknownError';
        errorFields.push(translate('Label.Icon'));
      }
      if (nameRes.status === 'rejected') {
        failureReasonKey =
          nameRes.reason instanceof Error ? nameRes.reason.message : 'Error.UnknownError';
        errorFields.push(translate('Label.OrganizationName'));
      }
      if (descriptionRes.status === 'rejected') {
        failureReasonKey =
          descriptionRes.reason instanceof Error
            ? descriptionRes.reason.message
            : 'Error.UnknownError';
        errorFields.push(translate('Label.Description'));
      }
      if (socialLinksRenameRes.status === 'rejected') {
        failureReasonKey =
          socialLinksRenameRes.reason instanceof Error
            ? socialLinksRenameRes.reason.message
            : 'Error.UnknownError';
        errorFields.push(translate('Label.SocialLinks'));
      }
      if (creatorSettingsRes.status === 'rejected') {
        failureReasonKey =
          creatorSettingsRes.reason instanceof Error
            ? creatorSettingsRes.reason.message
            : 'Error.UnknownError';
        if (creatorSettingsUpdate.isRestricted !== undefined) {
          errorFields.push(translate('Heading.AssetPrivacy'));
        }
        if (creatorSettingsUpdate.isDraftStatusEnabled !== undefined) {
          errorFields.push(assetDraftStatusCopy.heading);
        }
      }
      let errorFieldsString = '';
      if (errorFields) {
        errorFieldsString = translate('Error.PartialError', {
          fieldNameList: errorFields.join(', '),
        });
      }
      return `${translate(failureReasonKey)} ${errorFieldsString}`;
    },
    [assetDraftStatusCopy.heading, translate],
  );

  const handleFormSubmit: SubmitHandler<ConfigureGroupFormType> = useCallback(
    async (data) => {
      setFormSubmissionErrorMsg(null);
      // Read before any field is marked as saved below: dirtyFields is updated in place.
      const updatedIcon = !!dirtyFields.icon;
      const updatedSocialLinks = !!dirtyFields.socialLinks;
      const updatedName = !!dirtyFields.name;
      const updatedDescription = !!dirtyFields.description;
      const updatedProfile = updatedIcon || updatedName || updatedDescription || updatedSocialLinks;
      const [iconRes, nameRes, descriptionRes, socialLinksRes] = await Promise.allSettled([
        configureGroupIcon(groupConfiguration.id, data.icon),
        configureGroupName(groupConfiguration.id, data.name),
        configureGroupDescription(groupConfiguration.id, data.description),
        configureGroupSocialLinks(
          groupConfiguration.id,
          groupConfiguration.socialLinks,
          data.socialLinks,
        ),
      ]);
      const creatorSettingsUpdate = getCreatorSettingsUpdate(data);
      const [creatorSettingsRes] = await Promise.allSettled([
        configureCreatorSettings(groupConfiguration.id, creatorSettingsUpdate),
      ]);
      const settledPromises = [
        iconRes,
        nameRes,
        descriptionRes,
        socialLinksRes,
        creatorSettingsRes,
      ];
      const rejected = settledPromises.filter((settled) => settled.status === 'rejected');

      // If all promises failed, then show first message
      if (rejected.length === settledPromises.length && iconRes.status === 'rejected') {
        const message =
          iconRes.reason instanceof Error ? iconRes.reason.message : 'Error.UnknownError';
        setFormSubmissionErrorMsg(translate(message));
        return;
      }

      // Mark the fields that saved as saved. Once the save finishes, the reset effect loads what the server returned
      // for them (the creator settings response and the profile refresh below), and keeps the edits of fields that
      // failed, which stay dirty, so the creator can retry.
      if (iconRes.status === 'fulfilled') {
        resetField('icon', { defaultValue: data.icon });
      }
      if (nameRes.status === 'fulfilled') {
        resetField('name', { defaultValue: data.name });
      }
      if (descriptionRes.status === 'fulfilled') {
        resetField('description', { defaultValue: data.description });
      }
      if (socialLinksRes.status === 'fulfilled') {
        resetField('socialLinks', { defaultValue: data.socialLinks });
      }
      if (creatorSettingsRes.status === 'fulfilled') {
        resetField('assetPrivacyDefaultRestricted', {
          defaultValue: data.assetPrivacyDefaultRestricted,
        });
        resetField('assetDraftStatusEnabled', {
          defaultValue: data.assetDraftStatusEnabled,
        });
      }

      const bustSavedProfileCache = async () => {
        if (updatedSocialLinks && socialLinksRes.status === 'fulfilled') {
          // We need to call once to bust cache if links have changed, otherwise we will reload stale value
          await groupsClient.getGroupSocialLinks(groupConfiguration.id);
        }

        if (
          (updatedName && nameRes.status === 'fulfilled') ||
          (updatedDescription && descriptionRes.status === 'fulfilled')
        ) {
          // We need to call once to bust cache if name or description has changed, otherwise we will reload stale value
          await groupsClient.getGroupInfo(groupConfiguration.id);
        }
      };

      // Show the error message for the fields that failed
      if (rejected.length > 0) {
        setFormSubmissionErrorMsg(
          mergeErrorMsg(
            iconRes,
            nameRes,
            descriptionRes,
            socialLinksRes,
            creatorSettingsRes,
            creatorSettingsUpdate,
          ),
        );
        // Still refresh the group profile if some of it saved, so the form shows the server's values for it.
        const savedProfile =
          (updatedIcon && iconRes.status === 'fulfilled') ||
          (updatedName && nameRes.status === 'fulfilled') ||
          (updatedDescription && descriptionRes.status === 'fulfilled') ||
          (updatedSocialLinks && socialLinksRes.status === 'fulfilled');
        if (savedProfile) {
          await bustSavedProfileCache();
          await refreshGroupConfiguration();
        }
        return;
      }

      showBottomToast(translate('Message.ChangeSaved'));

      // Now try changing the owner, since all other changes have been made successfully
      await configureOwner(groupConfiguration.id, data.owner);

      await bustSavedProfileCache();

      logOrganizationsEvent(unifiedLogger, OrganizationsEventName.ClickOrgsUpdateGroupProfile, {
        group_id: groupConfiguration.id.toString(),
      });

      // A creator settings update already refreshes the group form through the creator settings cache, so refresh
      // the group profile only when the save didn't update creator settings, or also changed profile fields (which
      // that cache update doesn't cover).
      const updatedCreatorSettings =
        creatorSettingsUpdate.isRestricted !== undefined ||
        creatorSettingsUpdate.isDraftStatusEnabled !== undefined;
      if (!updatedCreatorSettings || updatedProfile) {
        return refreshGroupConfiguration();
      }
    },
    [
      configureGroupIcon,
      groupConfiguration.id,
      groupConfiguration.socialLinks,
      configureGroupName,
      configureGroupDescription,
      configureGroupSocialLinks,
      getCreatorSettingsUpdate,
      configureCreatorSettings,
      showBottomToast,
      translate,
      dirtyFields,
      unifiedLogger,
      refreshGroupConfiguration,
      mergeErrorMsg,
      resetField,
      configureOwner,
    ],
  );

  // Load new default values (e.g. after a save refreshes the group or its creator settings) once any save has
  // finished, keeping fields with unsaved edits, such as a field whose save failed, so they aren't lost.
  useEffect(() => {
    if (reset && !isSubmitting) {
      reset(configureGroupFormDefaultValue, { keepDirtyValues: true });
    }
  }, [configureGroupFormDefaultValue, isSubmitting, reset]);

  const needsConfirmation = dirtyFieldsRequiringConfirmation.length > 0;
  const handleSaveClick = useCallback(() => {
    if (needsConfirmation) {
      setConfirmationDialogOpen(true);
    } else {
      void handleSubmit(handleFormSubmit)();
    }
  }, [needsConfirmation, handleSubmit, handleFormSubmit, setConfirmationDialogOpen]);

  const isSaveDisabled = !isDirty || (!isValidating && !isValid) || hasError || disabled;
  const isSaveLoading = isSubmitting || !isGroupConfigurationReady;
  const handleViewGroupClick = useCallback(() => {
    window.open(
      `https://www.${process.env.robloxSiteDomain}/groups/${groupConfiguration.id}`,
      '_blank',
    );
  }, [groupConfiguration.id]);

  // TODO: Reuse @rbx/ui StickyFooter after adding an optional custom-content slot in
  // Roblox/foundation-web, preserving its existing button-slot defaults. Publish and
  // update @rbx/ui, pass renderFooterActions, and remove the local observers, bounds,
  // visibility state, and transition styles. Preserve this footer's action/tab order,
  // responsive spacing, and scroll-position regression coverage in the shared component.
  const footerAnchorRef = useRef<HTMLDivElement>(null);
  const [isFooterFloating, setIsFooterFloating] = useState(false);
  const [footerPosition, setFooterPosition] = useState({ left: 0, width: 0 });

  useEffect(() => {
    const anchor = footerAnchorRef.current;
    if (readOnly || !anchor) {
      return undefined;
    }

    const updatePosition = () => {
      const { left, width } = anchor.getBoundingClientRect();
      setFooterPosition((previous) =>
        previous.left === left && previous.width === width ? previous : { left, width },
      );
    };
    updatePosition();

    const intersectionObserver = new IntersectionObserver(([entry]) => {
      if (entry) {
        updatePosition();
        setIsFooterFloating(!entry.isIntersecting && entry.boundingClientRect.bottom >= 0);
      }
    });
    const resizeObserver = new ResizeObserver(updatePosition);
    intersectionObserver.observe(anchor);
    resizeObserver.observe(anchor);
    window.addEventListener('resize', updatePosition);
    window.addEventListener('scroll', updatePosition, { capture: true, passive: true });

    return () => {
      intersectionObserver.disconnect();
      resizeObserver.disconnect();
      window.removeEventListener('resize', updatePosition);
      window.removeEventListener('scroll', updatePosition, true);
    };
  }, [readOnly]);

  // Both versions use the original footer markup and responsive spacing.
  const renderFooterActions = (isFloating: boolean) => (
    <>
      <Grid item XSmall={12}>
        <Divider />
      </Grid>
      <Grid container item XSmall={12} className={buttonContainer}>
        {!readOnly && (
          <>
            <Button
              variant='outlined'
              color='primary'
              size='large'
              onClick={handleFormCancel}
              disabled={isSubmitting || disabled}>
              {translate('Action.Cancel')}
            </Button>
            <Button
              className={configureButton}
              data-testid={isFloating ? undefined : 'configure-group-button'}
              variant='contained'
              size='large'
              disabled={isSaveDisabled}
              onClick={handleSaveClick}
              loading={isSaveLoading}>
              {translate('Action.SaveChanges')}
            </Button>
          </>
        )}
        <Grid item wrap='nowrap'>
          <Button
            data-testid={isFloating ? undefined : 'view-group-button'}
            variant='text'
            color='primary'
            size='large'
            onClick={handleViewGroupClick}
            startIcon={<LaunchIcon color='secondary' />}>
            {translate('Action.ViewGroupExternal')}
          </Button>
        </Grid>
        {formSubmissionErrorMsg && (
          <FormHelperText className={errorMessageStyles}>{formSubmissionErrorMsg}</FormHelperText>
        )}
      </Grid>
    </>
  );

  return (
    <Grid container item className={formContainer}>
      <Grid item>
        <GroupFeaturesStatus />
      </Grid>
      <Grid container item XSmall={12}>
        <Controller
          name='icon'
          control={control}
          render={({ field }) => (
            <IconUploader
              {...field}
              groupId={groupConfiguration.id}
              onSelectValue={(newValue) => handleIconChange(newValue, field.onChange)}
              disabled={isSubmitting || disabled}
            />
          )}
        />
      </Grid>
      <Grid container item XSmall={12} className={inputFormPadding}>
        <Grid item XSmall={12}>
          <Controller
            name='name'
            control={control}
            rules={ConfigureGroupRegisterOptions.name}
            render={({ field }) => (
              <TextField
                {...field}
                error={!!errors.name}
                fullWidth
                multiline
                required
                id='name'
                inputProps={{ maxLength: 50 }}
                label={translate('Label.OrganizationName')}
                helperText={
                  errors?.name?.message
                    ? translate(errors.name.message)
                    : translate('Message.CharacterLimit', {
                        limit: '50',
                      })
                }
                disabled={isSubmitting || disabled}
              />
            )}
          />
          {!readOnly && (
            <Alert severity='info' variant='standard' className={alertContainer}>
              <Typography variant='body2' color='secondary'>
                <AlertTitle className={alertTitle}>{translate('Title.ChangeGroupName')}</AlertTitle>
                <Grid item>
                  <li>
                    <span>{translate('Message.NameChangeCost')}</span>
                    <span>&nbsp;</span>
                    <RobuxIcon className={priceIcon} />
                    <span>{`${GroupNameChangeCost}.`}</span>
                  </li>
                </Grid>
                <Grid item>
                  <li>
                    <span>{translate('Message.OrganizationName')}</span>
                  </li>
                </Grid>
              </Typography>
            </Alert>
          )}
        </Grid>

        <Grid item XSmall={12} className={descriptionField}>
          <Controller
            name='description'
            control={control}
            render={({ field }) => (
              <TextField
                {...field}
                error={!!errors.description}
                fullWidth
                multiline
                id='description'
                inputProps={{ maxLength: 1000 }}
                label={translate('Label.Description')}
                helperText={
                  errors.description && errors.description.message
                    ? translate(errors.description.message)
                    : translate('Message.CharacterLimit', {
                        limit: '1000',
                      })
                }
                disabled={isSubmitting || disabled}
              />
            )}
          />
        </Grid>

        {!shouldHideSocialLinksSection && (
          <Grid container item XSmall={12} className={innerSectionPadding}>
            {!readOnly && !socialLinksLoadFailed && shouldDisableSocialLinkCreation && (
              <SocialLinkAgeVerificationUpsellBanner
                title={translate(ageVerificationUpsellTitle)}
                description={translate(ageVerificationUpsellDescription)}
              />
            )}
            <Grid item XSmall={12}>
              <Typography variant='h3'>{translate('Label.SocialLinks')}</Typography>
            </Grid>
            <Grid item XSmall={12}>
              <Typography variant='captionBody' color='secondary'>
                {translate('Message.SocialLinks')}
              </Typography>
            </Grid>
            <Grid item XSmall={12}>
              {socialLinksLoadFailed ? (
                <Alert severity='error' variant='standard' data-testid='social-links-load-error'>
                  {tPendingTranslation(
                    'Unable to load social links. Please try again later.',
                    'Error shown in the Social Links section of the group profile when the links fail to load',
                    translationKey(
                      'Error.UnableToLoadSocialLinks',
                      TranslationNamespace.Organization,
                    ),
                  )}
                </Alert>
              ) : (
                <Controller
                  name='socialLinks'
                  control={control}
                  render={({ field }) => (
                    <SocialLinksTable
                      {...field}
                      onChange={(newSocialLinks) =>
                        handleSocialLinkChange(newSocialLinks, field.onChange)
                      }
                      disabled={isSubmitting || disabled || shouldDisableSocialLinkCreation}
                      deleteDisabled={isSubmitting || disabled}
                    />
                  )}
                />
              )}
            </Grid>
          </Grid>
        )}

        {enableCreatorPrivacySettings && (
          <Grid
            data-testid='asset-access-form'
            direction='column'
            container
            item
            XSmall={12}
            className={innerSectionPadding}>
            <Grid container item direction='row'>
              <Typography component='h4' variant='h4'>
                {translate('Heading.AssetPrivacy')}
              </Typography>
            </Grid>
            <Grid item container direction='row' alignItems='center'>
              <Typography variant='body1' color='secondary'>
                {translate('Description.AssetPrivacy')}
              </Typography>
              <Button
                className={dialogButton}
                onClick={() => {
                  window.open(ASSET_ACCESS_PRIVACY, '_blank', 'noopener,noreferrer');
                }}>
                <Typography variant='subtitle2'>{translate('Label.SeeHowItWorks')}</Typography>
              </Button>
            </Grid>
            <Controller
              name='assetPrivacyDefaultRestricted'
              control={control}
              render={({ field: renderField }) => (
                <FormControlLabel
                  control={
                    <Switch
                      aria-label={translate('Label.AllowRestrictedAssets')}
                      checked={renderField.value}
                      disabled={isSubmitting || disabled}
                      onChange={(e) =>
                        handleAssetPrivacyChange(e.target.checked, renderField.onChange)
                      }
                    />
                  }
                  label={translate('Label.AllowRestrictedAssets')}
                  sx={{ marginLeft: 0 }} // Override negative margin of FormControlLabel
                />
              )}
            />
          </Grid>
        )}
        {enableAssetDraftStatusSettings && (
          <Grid
            data-testid='asset-draft-status-form'
            direction='column'
            container
            item
            XSmall={12}
            className={innerSectionPadding}>
            <Grid container item direction='row' alignItems='center' gap={1}>
              <Typography component='h4' variant='h4'>
                {assetDraftStatusCopy.heading}
              </Typography>
              <Chip label={assetDraftStatusCopy.betaLabel} color='secondary' size='small' />
            </Grid>
            <Grid item container direction='row' alignItems='center'>
              <Typography variant='body1' color='secondary'>
                {assetDraftStatusCopy.description}
              </Typography>
              <Button
                className={dialogButton}
                onClick={() => {
                  window.open(ASSET_DRAFT_STATUS, '_blank', 'noopener,noreferrer');
                }}>
                <Typography variant='subtitle2'>{translate('Label.SeeHowItWorks')}</Typography>
              </Button>
            </Grid>
            {assetDraftStatusLoadFailed ? (
              <Alert severity='error' variant='standard'>
                {assetDraftStatusCopy.loadUnsuccessfulMessage}
              </Alert>
            ) : (
              <>
                <Controller
                  name='assetDraftStatusEnabled'
                  control={control}
                  render={({ field: renderField }) => (
                    <FormControlLabel
                      control={
                        <Switch
                          aria-label={assetDraftStatusCopy.toggleLabel}
                          checked={renderField.value === true && isAssetPrivacyOn}
                          disabled={isSubmitting || disabled || !isAssetPrivacyOn}
                          onChange={(e) => renderField.onChange(e.target.checked)}
                        />
                      }
                      label={assetDraftStatusCopy.toggleLabel}
                      sx={{ marginLeft: 0 }} // Override negative margin of FormControlLabel
                    />
                  )}
                />
                {!isAssetPrivacyOn && (
                  <Typography variant='body2' color='secondary'>
                    {assetDraftStatusCopy.requiresAssetPrivacyMessage}
                  </Typography>
                )}
              </>
            )}
          </Grid>
        )}
        <ConfigureGroupFormDialog
          cancelFunc={handleCancelDialog}
          confirmFunc={() => {
            void handleSubmit(handleFormSubmit)();
            setConfirmationDialogOpen(false);
          }}
          fieldsToConfirm={dirtyFieldsRequiringConfirmation}
          isDraftStatusTurnedOffWithAssetPrivacy={isDraftStatusTurnedOffWithAssetPrivacy}
          isOpen={confirmationDialogOpen}
          transferRecipient={transferRecipient}
        />
        <Grid container item XSmall={12} className={innerSectionPadding}>
          <OwnershipSection
            groupConfiguration={groupConfiguration}
            isDeactivateDisabled={disabled}
          />
        </Grid>
      </Grid>
      <Grid container item XSmall={12}>
        <div ref={footerAnchorRef} className='width-full' />
        {!readOnly && (
          <div
            data-testid='floating-group-footer'
            className={`${floatingFooter} fixed bottom-[0px] [z-index:10]`}
            hidden={!isFooterFloating}
            style={footerPosition}>
            {renderFooterActions(true)}
          </div>
        )}
        <div style={{ display: 'contents' }}>{renderFooterActions(false)}</div>
        {!!groupConfiguration.id && (
          <Grid container item XSmall={12} alignItems='center' gap={0.5}>
            <Typography variant='captionBody' color='primary'>
              {translate('Label.GroupId')}: {groupConfiguration.id}
            </Typography>
            <Tooltip arrow placement='top' title={translate('Action.CopyGroupId')}>
              <IconButton
                data-testid='copy-group-id-button'
                aria-label={translate('Action.CopyGroupId')}
                size='small'
                color='default'
                onClick={handleCopyGroupId}>
                <FileCopyOutlinedIcon fontSize='small' />
              </IconButton>
            </Tooltip>
          </Grid>
        )}
      </Grid>
    </Grid>
  );
};

export default ConfigureGroupForm;
