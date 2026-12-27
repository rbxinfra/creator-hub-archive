import type { FunctionComponent } from 'react';
import { useCallback, useEffect, useState } from 'react';
import type { SubmitHandler, ControllerRenderProps } from 'react-hook-form';
import { useForm, useWatch, FormProvider, Controller } from 'react-hook-form';
import type { CreateAffiliateLinkResponseAffiliateLink } from '@rbx/client-affiliate-links-api/v1';
import { FallbackType } from '@rbx/client-affiliate-links-api/v1';
import { Button, DialogBody, DialogFooter, DialogTitle, TextInput } from '@rbx/foundation-ui';
import { withTranslation, useTranslation } from '@rbx/intl';
import type { TExperience } from '@modules/home/providers/ExperienceProvider';
import { TranslationNamespace } from '@modules/miscellaneous/localization';
import { useCurrentGroup } from '@modules/providers/groups/GroupsProvider';
import type { TCreateAffiliateLinkProps } from '@modules/react-query/affiliateLinks';
import { useCreateAffiliateLink } from '@modules/react-query/affiliateLinks';
import {
  CAMPAIGN_NAME_TOO_LONG_MESSAGE,
  FILTER_CAMPAIGN_NAME_MESSAGE,
  FILTER_LAUNCH_DATA_MESSAGE,
  INVALID_UNIVERSE_ACCESS_MESSAGE,
  MAX_CHARACTER_LENGTH,
  NOT_UNIQUE_ERROR_MESSAGE,
} from '../constants/shareLinkConstants';
import DebouncedExperienceSearch from './DebouncedExperienceSearch';
import DebouncedPlaceUrlTextField from './DebouncedPlaceUrlTextField';
import LaunchDataInput from './LaunchDataInput';
import LinkFallbackToggle from './LinkFallbackToggle';
import LinkPreview from './LinkPreview';
import type { TAffiliateLinkForm } from './types';

const FIELD_ERROR_MESSAGES: ReadonlySet<string> = new Set([
  NOT_UNIQUE_ERROR_MESSAGE,
  FILTER_CAMPAIGN_NAME_MESSAGE,
  CAMPAIGN_NAME_TOO_LONG_MESSAGE,
  FILTER_LAUNCH_DATA_MESSAGE,
]);

type TCreateShareLinkDialogProps = {
  close: VoidFunction;
  getUniverseId: (placeId: number) => Promise<number | null>;
  onCreateLink: (link: CreateAffiliateLinkResponseAffiliateLink) => void;
  isAllowedToCreateForAnyExperience?: boolean;
};

const CreateShareLinkDialog: FunctionComponent<TCreateShareLinkDialogProps> = ({
  close,
  getUniverseId,
  onCreateLink,
  isAllowedToCreateForAnyExperience = false,
}) => {
  const { translate, translateWithNamespace } = useTranslation();
  const group = useCurrentGroup();
  const methods = useForm<TAffiliateLinkForm>({
    mode: 'all',
    defaultValues: { launchDataEnabled: false },
  });
  const {
    register,
    handleSubmit,
    setError,
    clearErrors,
    setValue,
    control,
    formState: { errors, isSubmitting, isValid },
  } = methods;

  const { mutate: createAffiliateLink, error, isPending } = useCreateAffiliateLink(group?.id);
  const [experienceUrlError, setExperienceUrlError] = useState<string>();
  const [launchDataEnabled, campaignName, experience, fallbackToHome] = useWatch({
    control,
    name: ['launchDataEnabled', 'campaignName', 'experience', 'fallbackToHome'],
  });

  useEffect(() => {
    if (experienceUrlError) {
      setError('experience', { type: 'validate', message: experienceUrlError });
    } else {
      clearErrors('experience');
    }
  }, [clearErrors, experienceUrlError, setError]);

  const handleExperienceChange = useCallback(
    (newValue: TExperience | undefined, fieldOnChange: ControllerRenderProps['onChange']) => {
      setValue('experience', newValue);
      fieldOnChange(newValue);
    },
    [setValue],
  );

  const errorMessage =
    error && typeof error === 'object' && 'message' in error ? error.message : undefined;
  const isFieldError =
    errorMessage !== undefined &&
    (errorMessage.endsWith(INVALID_UNIVERSE_ACCESS_MESSAGE) ||
      FIELD_ERROR_MESSAGES.has(errorMessage));
  const genericError = error && !isFieldError ? translate('Label.SomethingWentWrong') : undefined;

  useEffect(() => {
    if (!errorMessage) {
      return;
    }

    if (errorMessage.endsWith(INVALID_UNIVERSE_ACCESS_MESSAGE)) {
      setError('experience', {
        type: 'validate',
        message: translate('Label.InvalidUniverseAccess'),
      });
      return;
    }

    switch (errorMessage) {
      case NOT_UNIQUE_ERROR_MESSAGE:
        setError('campaignName', { type: 'custom', message: translate('Label.UniqueName') });
        break;
      case FILTER_CAMPAIGN_NAME_MESSAGE:
        setError('campaignName', { type: 'custom', message: translate('Label.FilterError') });
        break;
      case CAMPAIGN_NAME_TOO_LONG_MESSAGE:
        setError('campaignName', {
          type: 'maxLength',
          message: translate('Label.NameTooLong'),
        });
        break;
      case FILTER_LAUNCH_DATA_MESSAGE:
        setError('launchData', { type: 'custom', message: translate('Label.FilterError') });
        break;
      default:
        break;
    }
  }, [errorMessage, setError, translate]);

  // If the experience is not set, disable launchDataEnabled and fallbackToHome
  useEffect(() => {
    if (!experience?.id) {
      setValue('launchDataEnabled', false);
      setValue('fallbackToHome', false);
    }
  }, [setValue, experience?.id]);

  // If launch data is disabled, clear the value
  useEffect(() => {
    if (!launchDataEnabled) {
      setValue('launchData', undefined);
    }
  }, [setValue, launchDataEnabled]);

  const onSubmit: SubmitHandler<TAffiliateLinkForm> = useCallback(
    async (data) => {
      const link: TCreateAffiliateLinkProps = {
        campaignName: data.campaignName.trim(),
        universeId: data.experience?.id,
      };

      // Only encode launch data if it is enabled
      if (data.launchDataEnabled && data.launchData) {
        link.launchData = encodeURI(data.launchData);
      }

      // Only set fallbackType experience is not set and the user is allowed to create for any experience
      if (!data.experience?.id && isAllowedToCreateForAnyExperience) {
        link.fallbackType = fallbackToHome ? FallbackType.Home : undefined;
      }

      createAffiliateLink(link, {
        onSuccess: (response) => {
          onCreateLink(response.affiliateLink);
        },
      });
    },
    [createAffiliateLink, isAllowedToCreateForAnyExperience, onCreateLink, fallbackToHome],
  );

  return (
    <FormProvider {...methods}>
      <DialogBody className='flex flex-col gap-medium'>
        <DialogTitle className='text-heading-small margin-y-none'>
          {translate('Heading.CreateLink')}
        </DialogTitle>
        <TextInput
          {...register('campaignName', {
            maxLength: {
              value: MAX_CHARACTER_LENGTH,
              message: translate('Label.NameTooLong', { maxCharacters: '50' }),
            },
            required: {
              value: true,
              message: translate('Label.CampaignNameRequired'),
            },
          })}
          size='Large'
          id='campaignName'
          label={translate('Label.CampaignName')}
          placeholder={translate('Label.CampaignNamePlaceholder')}
          type='text'
          hasError={Boolean(errors.campaignName?.message)}
          helperText={
            errors.campaignName?.message ??
            (campaignName
              ? translate('Label.CampaignNameGood')
              : translate('Description.CampaignNameHelperText'))
          }
        />

        <div className='flex flex-col gap-xsmall'>
          <Controller
            name='experience'
            control={control}
            rules={{ required: !isAllowedToCreateForAnyExperience }}
            render={({ field }) =>
              isAllowedToCreateForAnyExperience ? (
                <DebouncedPlaceUrlTextField
                  setExperience={(value) => {
                    handleExperienceChange(value, field.onChange);
                  }}
                  getUniverseId={getUniverseId}
                  setError={setExperienceUrlError}
                />
              ) : (
                <DebouncedExperienceSearch
                  value={experience}
                  onSelect={(value) => {
                    handleExperienceChange(value, field.onChange);
                  }}
                  textFieldLabel={translate('Label.Experience')}
                  textPlaceholder={translate('Label.SelectExperience')}
                  required
                />
              )
            }
          />
          {errors.experience?.message && (
            <span className='text-body-small content-system-alert'>
              {errors.experience.message}
            </span>
          )}
        </div>

        {isAllowedToCreateForAnyExperience && (
          <LinkFallbackToggle disabled={experience?.id !== undefined} />
        )}

        <LaunchDataInput disabled={!experience?.id} />

        {genericError && (
          <span className='text-body-medium content-system-alert'>{genericError}</span>
        )}
        {experience?.id && <LinkPreview universeId={experience.id} />}
      </DialogBody>
      <DialogFooter className='flex flex-row justify-end gap-small'>
        <Button variant='Standard' size='Medium' onClick={close}>
          {translate('Action.Cancel')}
        </Button>
        <Button
          variant='Emphasis'
          size='Medium'
          onClick={handleSubmit(onSubmit)}
          isDisabled={!isValid}
          isLoading={isSubmitting || isPending}>
          {translateWithNamespace(TranslationNamespace.Controls, 'Action.Create')}
        </Button>
      </DialogFooter>
    </FormProvider>
  );
};

export default withTranslation(CreateShareLinkDialog, [
  TranslationNamespace.Controls,
  TranslationNamespace.ShareLinksManagement,
]);
