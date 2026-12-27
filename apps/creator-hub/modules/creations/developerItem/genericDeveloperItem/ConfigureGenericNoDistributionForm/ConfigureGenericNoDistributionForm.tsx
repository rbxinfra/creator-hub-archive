import type { FunctionComponent } from 'react';
import React, { useCallback, useEffect, useState } from 'react';
import { useRouter } from 'next/router';
import { useQueryClient } from '@tanstack/react-query';
import type { SubmitHandler } from 'react-hook-form';
import { FormProvider, useForm } from 'react-hook-form';
import { RobloxApiDevelopAssetModelReviewStatusEnum } from '@rbx/client-develop/v1';
import { Alert as FoundationAlert } from '@rbx/foundation-ui';
import { useTranslation } from '@rbx/intl';
import { AssetThumbnailSize, ReturnPolicy, ThumbnailTypes } from '@rbx/thumbnails';
import { Button, Divider, FormHelperText, Grid, useSnackbar } from '@rbx/ui';
import useTranslationWrapper from '@modules/analytics-translations/useTranslationWrapper';
import { translationKey } from '@modules/analytics-translations/wrapperFunctions';
import { getErrorCode } from '@modules/clients/utils/errorHelpers';
import { Asset, AssetError, FormMode } from '@modules/miscellaneous/common';
import useThumbnailImage from '@modules/miscellaneous/components/ThumbnailImage/useThumbnailImage';
import { TranslationNamespace } from '@modules/miscellaneous/localization';
import { getEnumKeyByValue } from '@modules/miscellaneous/utils';
import { cacheDevelopmentItemMetadataUpdate } from '../../../common/utils/developmentItemsInventoryCache';
import AssetAccessForm from '../../common/AssetAccessForm/AssetAccessForm';
import BasicInfoForm from '../../common/BasicInfoForm/BasicInfoForm';
import { getBackToCreationsPageLink, postDeveloperItemDetails } from '../../common/common';
import type {
  BasicInfoDefaultFormType,
  DefaultSettingsFormType,
  DeveloperItemDetails,
} from '../../common/types';
import { isModeratedPlaceholder } from '../../media/ConfigureMediaFiatForm/ConfigureMediaFiatForm';
import useConfigureGenericFormStyles from './ConfigureGenericNoDistributionForm.styles';

export type ConfigureGenericFormType = BasicInfoDefaultFormType & DefaultSettingsFormType;

export type TConfigureGenericNoDistributionFormProps = {
  developerItemDetails: DeveloperItemDetails;
  enableAssetAccessForm: boolean;
  refreshData: () => Promise<void>;
};

const ConfigureGenericNoDistributionForm: FunctionComponent<
  React.PropsWithChildren<TConfigureGenericNoDistributionFormProps>
> = ({ developerItemDetails, enableAssetAccessForm, refreshData }) => {
  const assetId = parseInt(developerItemDetails.id, 10);
  // TextDocument and Voice assets have no visual thumbnail, so avoid rendering the placeholder ("unknown") icon.
  const isVoice = developerItemDetails.type === Asset.Voice;
  const hasNoThumbnail = developerItemDetails.type === Asset.TextDocument || isVoice;

  const {
    classes: {
      button,
      buttonContainer,
      divider,
      errorMessageContainer,
      formContainer,
      imageContainer,
      pageContainer,
    },
  } = useConfigureGenericFormStyles();
  const intl = useTranslation();
  const { translate } = intl;
  const { tPendingTranslation } = useTranslationWrapper(intl);
  const router = useRouter();
  const queryClient = useQueryClient();
  const { enqueue } = useSnackbar();
  const { thumbnailImage } = useThumbnailImage({
    targetId: hasNoThumbnail ? 0 : assetId,
    targetType: ThumbnailTypes.assetThumbnail,
    isStatusTextShown: true,
    returnPolicy: ReturnPolicy.PlaceHolder,
    size: AssetThumbnailSize._420x420,
  });

  const isNameModerated = isVoice && isModeratedPlaceholder(developerItemDetails.name);
  const isDescriptionModerated =
    isVoice && isModeratedPlaceholder(developerItemDetails.description ?? '');
  const isVoiceContentModerated =
    isVoice &&
    developerItemDetails.reviewStatus === RobloxApiDevelopAssetModelReviewStatusEnum.Finished &&
    developerItemDetails.isModerated === true &&
    !isNameModerated &&
    !isDescriptionModerated;
  const voiceContentModeratedMessage = tPendingTranslation(
    'Your voice was moderated.',
    'Error alert shown on the Voice configure page when a Voice asset has been moderated.',
    translationKey('Message.VoiceContentModerated', TranslationNamespace.ConfigureItem),
  );
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState<boolean>(false);

  const methods = useForm<ConfigureGenericFormType>({
    mode: FormMode.OnChange,
    reValidateMode: FormMode.OnChange,
    shouldUnregister: true,
    defaultValues: {
      description: developerItemDetails.description,
      name: developerItemDetails.name,
    },
  });

  const { isSubmitting, isValid, isValidating, isDirty } = methods.formState;

  const showSuccessToast = useCallback(() => {
    enqueue(
      {
        message: (
          <span data-testid='update-success-message'>
            {translate('Message.ChangesSavedSuccess')}
          </span>
        ),
        autoHide: true,
      },
      (reason) => reason === 'timeout',
    );
  }, [enqueue, translate]);

  const handleFormSubmit: SubmitHandler<ConfigureGenericFormType> = useCallback(
    async (data) => {
      setIsLoading(true);
      setErrorMessage(null);
      try {
        await postDeveloperItemDetails(developerItemDetails.id, {
          description: data.description ?? '',
          isCopyingAllowed: false,
          name: data.name,
        });
        cacheDevelopmentItemMetadataUpdate(queryClient, {
          assetId,
          description: data.description ?? '',
          name: data.name,
        });
        await refreshData();
        showSuccessToast();
      } catch (err) {
        const errorName = getEnumKeyByValue(AssetError, getErrorCode(err));
        const errorReason = translate(`Error.${errorName}`) || translate('Error.UnknownError');
        setErrorMessage(`${errorReason} ${translate('Message.PleaseTryAgain')}`);
      } finally {
        setIsLoading(false);
      }
    },
    [assetId, developerItemDetails, queryClient, refreshData, showSuccessToast, translate],
  );

  const handleFormCancel = useCallback(() => {
    void router.push(getBackToCreationsPageLink(developerItemDetails));
  }, [developerItemDetails, router]);

  useEffect(() => {
    if (developerItemDetails) {
      methods.resetField('description', { defaultValue: developerItemDetails.description });
      methods.resetField('name', { defaultValue: developerItemDetails.name });
    }
  }, [developerItemDetails, methods]);

  return (
    <FormProvider {...methods}>
      <Grid container item classes={{ root: pageContainer }}>
        <Grid container item classes={{ root: formContainer }} alignItems='flex-start'>
          <Grid container item gap={2} XSmall={12} Medium={8} Large={6}>
            {isVoiceContentModerated && (
              <Grid item XSmall={12}>
                <FoundationAlert hasCloseAffordance={false} severity='Error' variant='Feedback'>
                  {voiceContentModeratedMessage}
                </FoundationAlert>
              </Grid>
            )}
            {isNameModerated && (
              <Grid item XSmall={12}>
                <FoundationAlert hasCloseAffordance={false} severity='Warning' variant='Feedback'>
                  {translate('Message.AudioNameModerated')}
                </FoundationAlert>
              </Grid>
            )}
            <Grid item XSmall={12}>
              <BasicInfoForm
                betweenNameAndDescriptionSlot={
                  isDescriptionModerated ? (
                    <div className='margin-bottom-medium'>
                      <FoundationAlert
                        hasCloseAffordance={false}
                        severity='Warning'
                        variant='Feedback'>
                        {translate('Message.AudioDescriptionModerated')}
                      </FoundationAlert>
                    </div>
                  ) : undefined
                }
              />
            </Grid>
            {enableAssetAccessForm && !isVoiceContentModerated && (
              <Grid item XSmall={12}>
                <Divider classes={{ root: divider }} />
                <AssetAccessForm developerItemDetails={developerItemDetails} />
              </Grid>
            )}
          </Grid>
          {!hasNoThumbnail && (
            <Grid
              container
              item
              XSmall={12}
              Large={4}
              XLarge={2}
              classes={{ root: imageContainer }}
              data-testid='developer-item-thumbnail'>
              {thumbnailImage}
            </Grid>
          )}
        </Grid>
        <Grid container item XSmall={12} XLarge={8}>
          <Grid item XSmall={12}>
            <Divider />
          </Grid>
          <Grid container item XSmall={12} classes={{ root: buttonContainer }}>
            <Button
              classes={{ root: button }}
              color='primary'
              disabled={isSubmitting}
              onClick={handleFormCancel}
              size='large'
              variant='outlined'>
              {translate('Action.Cancel')}
            </Button>
            <Button
              classes={{ root: button }}
              data-testid='save-button'
              disabled={!isDirty || (!isValidating && !isValid)}
              loading={isSubmitting || isLoading}
              onClick={methods.handleSubmit(handleFormSubmit)}
              size='large'
              variant='contained'>
              {translate('Action.SaveChanges')}
            </Button>
            {errorMessage && (
              <FormHelperText classes={{ root: errorMessageContainer }}>
                {errorMessage}
              </FormHelperText>
            )}
          </Grid>
        </Grid>
      </Grid>
    </FormProvider>
  );
};

export default ConfigureGenericNoDistributionForm;
