import type { FunctionComponent } from 'react';
import { useCallback, useEffect, useState } from 'react';
import type { SubmitHandler, ControllerRenderProps } from 'react-hook-form';
import { useForm, useWatch, FormProvider, Controller } from 'react-hook-form';
import type {
  AffiliateLink,
  CreateAffiliateLinkResponseAffiliateLink,
} from '@rbx/client-affiliate-links-api/v1';
import { FallbackType } from '@rbx/client-affiliate-links-api/v1';
import { Button, DialogBody, DialogFooter, DialogTitle, TextInput } from '@rbx/foundation-ui';
import { withTranslation, useTranslation } from '@rbx/intl';
import type { TExperience } from '@modules/home/providers/ExperienceProvider';
import { TranslationNamespace } from '@modules/miscellaneous/localization';
import { useCurrentGroup } from '@modules/providers/groups/GroupsProvider';
import type { TEditAffiliateLinkProps } from '@modules/react-query/affiliateLinks';
import { useEditAffiliateLink } from '@modules/react-query/affiliateLinks';
import { INVALID_UNIVERSE_ACCESS_MESSAGE } from '../constants/shareLinkConstants';
import DebouncedExperienceSearch from './DebouncedExperienceSearch';
import DebouncedPlaceUrlTextField from './DebouncedPlaceUrlTextField';
import getShareLink from './getShareLink';
import LaunchDataInput from './LaunchDataInput';
import LinkFallbackToggle from './LinkFallbackToggle';
import LinkPreview from './LinkPreview';
import type { TAffiliateLinkForm } from './types';

type TEditShareLinkDialogProps = {
  affiliateLink: AffiliateLink;
  close: VoidFunction;
  getUniverseId: (placeId: number) => Promise<number | null>;
  onEditLink: (link: CreateAffiliateLinkResponseAffiliateLink) => void;
  isAllowedToCreateForAnyExperience?: boolean;
};

const EditShareLinkDialog: FunctionComponent<TEditShareLinkDialogProps> = ({
  affiliateLink,
  close,
  getUniverseId,
  onEditLink,
  isAllowedToCreateForAnyExperience = false,
}) => {
  const { translate, translateHTML } = useTranslation();
  const group = useCurrentGroup();
  const methods = useForm<TAffiliateLinkForm>({
    mode: 'all',
    defaultValues: {
      experience: affiliateLink.universe
        ? {
            id: affiliateLink.universe.universeId,
            name: affiliateLink.universe.universeName,
            rootPlaceId: affiliateLink.universe.rootPlaceId,
          }
        : undefined,
      launchData: affiliateLink.launchData ? decodeURI(affiliateLink.launchData) : undefined,
      launchDataEnabled: Boolean(affiliateLink.launchData),
      fallbackToHome: affiliateLink.fallbackType === FallbackType.Home,
    },
  });
  const {
    register,
    handleSubmit,
    setError,
    clearErrors,
    setValue,
    control,
    formState: { errors, isSubmitting, isValid, isValidating, isDirty },
  } = methods;

  const { mutate: editAffiliateLink, error, isPending } = useEditAffiliateLink(group?.id);
  const [experienceUrlError, setExperienceUrlError] = useState<string>();
  const [launchDataEnabled, experience, fallbackToHome] = useWatch({
    control,
    name: ['launchDataEnabled', 'experience', 'fallbackToHome'],
  });

  useEffect(() => {
    if (experienceUrlError) {
      setError('experience', { type: 'validate', message: experienceUrlError });
    } else {
      clearErrors('experience');
    }
  }, [clearErrors, experienceUrlError, setError, translate]);

  const handleExperienceChange = useCallback(
    (newValue: TExperience | undefined, fieldOnChange: ControllerRenderProps['onChange']) => {
      setValue('experience', newValue);
      fieldOnChange(newValue);
    },
    [setValue],
  );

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

  // Set the fallbackToHome value based on the affiliateLink
  useEffect(() => {
    if (affiliateLink.fallbackType) {
      setValue('fallbackToHome', affiliateLink.fallbackType === FallbackType.Home);
    }
  }, [setValue, affiliateLink.fallbackType]);

  const isUniverseAccessError = error?.message?.endsWith(INVALID_UNIVERSE_ACCESS_MESSAGE) === true;
  const genericError =
    error && !isUniverseAccessError ? translate('Label.SomethingWentWrong') : undefined;

  useEffect(() => {
    if (isUniverseAccessError) {
      setError('experience', {
        type: 'validate',
        message: translate('Label.InvalidUniverseAccess'),
      });
    }
  }, [isUniverseAccessError, setError, translate]);

  const onSubmit: SubmitHandler<TAffiliateLinkForm> = useCallback(
    async (data) => {
      const link: TEditAffiliateLinkProps = {
        linkId: affiliateLink.linkId,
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

      editAffiliateLink(link, {
        onSuccess: (response) => {
          onEditLink(response.affiliateLink);
        },
      });
    },
    [
      affiliateLink.linkId,
      editAffiliateLink,
      isAllowedToCreateForAnyExperience,
      onEditLink,
      fallbackToHome,
    ],
  );

  const canSave = useCallback(() => {
    const hasChanged =
      isDirty ||
      Boolean(affiliateLink.launchData) !== launchDataEnabled ||
      (affiliateLink.fallbackType === FallbackType.Home) !== Boolean(fallbackToHome);
    return isValid && hasChanged;
  }, [isValid, isDirty, launchDataEnabled, fallbackToHome, affiliateLink]);

  return (
    <FormProvider {...methods}>
      <DialogBody className='flex flex-col gap-medium'>
        <DialogTitle className='text-heading-small margin-y-none'>
          {affiliateLink.referralCodeType === 'Custom'
            ? translate('Label.EditVanityLink')
            : translate('Label.EditLink')}
        </DialogTitle>
        <span className='text-body-medium content-muted'>
          {/** NOTE (@mbae, 10/03/24): This translation is for both normal and vanity links */}
          {translateHTML(
            'Label.SelectVanityLinkExperience',
            [
              {
                opening: 'joinLinkStart',
                closing: 'joinLinkEnd',
                content(chunks) {
                  return <b>{chunks}</b>;
                },
              },
            ],
            {
              joinLink: getShareLink(affiliateLink).replace(/^https:\/\/www\./, ''),
            },
          )}
        </span>
        <TextInput
          {...register('campaignName', {})}
          size='Large'
          isDisabled
          value={affiliateLink.campaignName}
          id='campaignName'
          label={translate('Label.CampaignName')}
          type='text'
          helperText={translate('Label.CampaignNameNotChangeable')}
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
                  defaultValue={
                    affiliateLink.universe?.rootPlaceId
                      ? `https://www.${process.env.robloxSiteDomain}/games/${affiliateLink.universe.rootPlaceId}`
                      : ''
                  }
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
          isDisabled={!canSave()}
          isLoading={isSubmitting || isPending || isValidating}>
          {translate('Label.SaveChanges')}
        </Button>
      </DialogFooter>
    </FormProvider>
  );
};

export default withTranslation(EditShareLinkDialog, [TranslationNamespace.ShareLinksManagement]);
