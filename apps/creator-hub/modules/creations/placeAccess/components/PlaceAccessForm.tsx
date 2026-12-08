import type { FunctionComponent } from 'react';
import {
  useCallback,
  useEffect,
  useMemo,
  useState,
  type PropsWithChildren,
  type ReactNode,
} from 'react';
import { useRouter } from 'next/router';
import type { SubmitHandler } from 'react-hook-form';
import { Controller, useForm } from 'react-hook-form';
import { useTranslation } from '@rbx/intl';
import {
  Button,
  Divider,
  FormControlLabel,
  FormHelperText,
  FormLabel,
  Grid,
  InfoOutlinedIcon,
  Link,
  Radio,
  RadioGroup,
  TextField,
  Tooltip,
  Typography,
  useMediaQuery,
  useSnackbar,
} from '@rbx/ui';
import developClient from '@modules/clients/develop';
import universesClient from '@modules/clients/universes';
import { FormMode } from '@modules/miscellaneous/common';
import { isValidEnumValue } from '@modules/miscellaneous/utils/enumUtils';
import { TELEPORT_LEARN_MORE_URL } from '../../access/constants/AccessConstants';
import {
  defaultCustomSocialSlots,
  defaultIsSpecificJoinToNonRootPlacesAllowed,
  defaultMaxPlayerCount,
} from './constants';
import PlaceAccessClearJoinRestrictionsOverrideButton from './PlaceAccessClearJoinRestrictionsOverrideButton';
import usePlaceAccessFormStyles from './PlaceAccessForm.styles';
import type { PlaceAccessFormType } from './types';
import { PlaceAccessSocialSlotStrategy, PlaceJoinRestrictionType } from './types';

export type PlaceAccessFormProps = {
  placeId: number;
  maxPlayersAllowed: number;
  maxPlayerCount: number;
  socialSlotStrategy: PlaceAccessSocialSlotStrategy;
  customSocialSlotsCount: number;
  isSpecificJoinToNonRootPlacesAllowed: boolean;
  hasPlaceOverride: boolean;
  isRootPlace: boolean;
  placeJoinRestrictionType: PlaceJoinRestrictionType;
};

const PlaceAccessForm: FunctionComponent<PropsWithChildren<PlaceAccessFormProps>> = ({
  placeId,
  maxPlayersAllowed,
  maxPlayerCount,
  socialSlotStrategy,
  customSocialSlotsCount,
  isSpecificJoinToNonRootPlacesAllowed,
  hasPlaceOverride,
  isRootPlace,
  placeJoinRestrictionType,
}) => {
  const { translate, translateHTML } = useTranslation();
  const {
    classes: {
      divider,
      button,
      error,
      info,
      subtitle,
      subtitleAccessControl,
      radioGroup,
      maxPlayer,
      customSlots,
      container,
      switchStyle,
      placeJoinRestrictionSwitchStyle,
      placeJoinRestrictionLabel,
      placeJoinRestrictionContainer,
    },
  } = usePlaceAccessFormStyles();
  const {
    handleSubmit,
    control,
    formState: { errors, isSubmitting, isValidating, isValid, isDirty },
    trigger,
    getValues,
    resetField,
    reset,
    watch,
    setValue,
  } = useForm<PlaceAccessFormType>({
    mode: FormMode.OnChange,
    reValidateMode: FormMode.OnChange,
    defaultValues: {
      maxPlayerCount,
      socialSlotStrategy,
      customSocialSlotsCount,
      isSpecificJoinToNonRootPlacesAllowed,
      placeJoinRestrictionType,
    },
    shouldUnregister: false,
  });
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const { enqueue } = useSnackbar();
  const router = useRouter();
  const isCompactView = useMediaQuery((theme) => theme.breakpoints.down('Large'));

  // oxlint-disable-next-line react/incompatible-library -- React Hook Form's watch cannot be compiler-optimized
  const selectedOption = watch('socialSlotStrategy');
  const currentMaxPlayerCount = watch('maxPlayerCount');

  const shouldDisableCustomize = useMemo(() => {
    return !!errors.maxPlayerCount || parseInt(currentMaxPlayerCount.toString(), 10) === 1;
  }, [errors.maxPlayerCount, currentMaxPlayerCount]);

  // Places with max players <= 100: 90% of max players with an upper bound of 20 slots
  // Places with max players > 100: 20% of max players
  const thresholdForLargePlace = 100;
  const socialSlotRatioForLargePlace = 0.2;
  const maxSocialSlotsAllowedForSmallPlace = Math.floor(
    thresholdForLargePlace * socialSlotRatioForLargePlace,
  );

  const [hasPlaceOverrideValue, setHasPlaceOverrideValue] = useState<boolean>(hasPlaceOverride);

  useEffect(() => {
    if (selectedOption !== PlaceAccessSocialSlotStrategy.Customized) {
      resetField('customSocialSlotsCount');
    }
  }, [resetField, selectedOption]);

  useEffect(() => {
    if (shouldDisableCustomize && selectedOption === PlaceAccessSocialSlotStrategy.Customized) {
      setValue('socialSlotStrategy', PlaceAccessSocialSlotStrategy.Disabled);
      resetField('customSocialSlotsCount');
    }
  }, [setValue, resetField, shouldDisableCustomize, selectedOption]);

  const getElementWithInfo = (node: ReactNode, information: string) => {
    return (
      <Grid container direction='row' alignItems='center'>
        <Grid item>{node}</Grid>
        <Grid className={info} item>
          <Tooltip arrow title={information} placement='bottom'>
            <InfoOutlinedIcon fontSize='small' />
          </Tooltip>
        </Grid>
      </Grid>
    );
  };

  const handleClickCancelButton = useCallback(() => {
    void router.push(`${router.asPath.split('places')[0]}places`);
  }, [router]);

  const handleFormSubmit: SubmitHandler<PlaceAccessFormType> = useCallback(
    async (data) => {
      try {
        setErrorMessage(null);
        const response = await developClient.patchPlaceConfigurationInfo({
          placeId,
          _configuration: {
            maxPlayerCount: data.maxPlayerCount,
            socialSlotType: data.socialSlotStrategy,
            customSocialSlotsCount: data.customSocialSlotsCount,
          },
        });
        resetField('maxPlayerCount', {
          defaultValue: response.maxPlayerCount ?? defaultMaxPlayerCount,
        });
        resetField('customSocialSlotsCount', {
          defaultValue: response.customSocialSlotsCount ?? defaultCustomSocialSlots,
        });
        const { socialSlotType } = response;
        resetField('socialSlotStrategy', {
          defaultValue:
            socialSlotType !== undefined &&
            isValidEnumValue(PlaceAccessSocialSlotStrategy, socialSlotType)
              ? socialSlotType
              : undefined,
        });

        if (!isRootPlace) {
          const isOpen = data.placeJoinRestrictionType === PlaceJoinRestrictionType.Open;
          await universesClient.updatePlaceJoinRestrictions({
            placeId,
            placesUpdatePlaceJoinRestrictionsRequest: {
              isSpecificJoinToNonRootPlacesAllowed: isOpen,
              ...(data.placeJoinRestrictionType !== PlaceJoinRestrictionType.Default && {
                placeJoinRestrictionType: data.placeJoinRestrictionType,
              }),
            },
          });
          resetField('isSpecificJoinToNonRootPlacesAllowed', {
            defaultValue: data.isSpecificJoinToNonRootPlacesAllowed,
          });
          resetField('placeJoinRestrictionType', {
            defaultValue: data.placeJoinRestrictionType,
          });
          setHasPlaceOverrideValue(true);
        }

        reset();

        enqueue(
          {
            message: (
              <span data-testid='success-message'>{translate('Message.PlaceAccessUpdated')}</span>
            ),
            autoHide: true,
          },
          (reason) => reason === 'timeout',
        );
      } catch {
        setErrorMessage(translate('Error.FailedToSaveChanges'));
      }
    },
    [enqueue, placeId, resetField, reset, translate, isRootPlace],
  );

  const handleClearJoinRestrictionOverrides = useCallback(async () => {
    const response = await universesClient.getPlaceJoinRestrictions({ placeId });
    const responseType = response.placeJoinRestrictionType;
    const isAllowed =
      response.isSpecificJoinToNonRootPlacesAllowed ?? defaultIsSpecificJoinToNonRootPlacesAllowed;

    let joinRestrictionType: PlaceJoinRestrictionType;
    if (
      responseType &&
      isValidEnumValue(PlaceJoinRestrictionType, responseType) &&
      responseType !== PlaceJoinRestrictionType.Default
    ) {
      joinRestrictionType = responseType;
    } else {
      joinRestrictionType = isAllowed
        ? PlaceJoinRestrictionType.Open
        : PlaceJoinRestrictionType.Legacy;
    }

    resetField('isSpecificJoinToNonRootPlacesAllowed', {
      defaultValue: isAllowed,
    });
    resetField('placeJoinRestrictionType', {
      defaultValue: joinRestrictionType,
    });
    setHasPlaceOverrideValue(false);
  }, [resetField, placeId]);

  return (
    <Grid className={container}>
      <Grid container item XSmall={12} direction='column'>
        <Grid className={subtitle}>
          <Typography variant='h2'>{translate('Label.BasicSettings')}</Typography>
        </Grid>
        <Grid className={maxPlayer} item XSmall={12} Large={3}>
          <Controller
            name='maxPlayerCount'
            control={control}
            rules={{
              required: translate('Error.FieldCannotBeEmpty'),
              validate: {
                pattern: () => {
                  const regExp = new RegExp(/^[1-9]\d*$/);
                  return (
                    regExp.test(getValues('maxPlayerCount').toString()) ||
                    translate('Error.NumberShouldBeValid')
                  );
                },
                max: () => {
                  return (
                    getValues('maxPlayerCount') <= maxPlayersAllowed ||
                    translate('Error.ValueTooBig', { value: maxPlayersAllowed.toString() })
                  );
                },
              },
            }}
            render={({ field }) => (
              <TextField
                {...field}
                onChange={(e) => {
                  field.onChange(e);
                  void trigger();
                }}
                error={!!errors.maxPlayerCount}
                id='maxPlayerCount'
                fullWidth
                label={translate('Label.MaxPlayerCount')}
                InputLabelProps={{ shrink: true }}
                helperText={errors.maxPlayerCount && errors.maxPlayerCount.message}
              />
            )}
          />
        </Grid>
      </Grid>
      <Grid container item XSmall={12}>
        <Grid className={subtitle}>
          <Typography variant='h2'>{translate('Label.ServerSettings')}</Typography>
        </Grid>
        <Grid container item XSmall={12} direction='column'>
          <Controller
            name='socialSlotStrategy'
            control={control}
            render={({ field }) => (
              <>
                <FormLabel>{translate('Label.SocialSlots')}</FormLabel>
                <RadioGroup className={radioGroup} {...field}>
                  <FormControlLabel
                    value={PlaceAccessSocialSlotStrategy.RobloxOptimized}
                    control={<Radio aria-label={PlaceAccessSocialSlotStrategy.RobloxOptimized} />}
                    label={getElementWithInfo(
                      translate('Label.RobloxOptimized'),
                      translate('Label.RobloxOptimizedDescription'),
                    )}
                  />
                  <FormControlLabel
                    value={PlaceAccessSocialSlotStrategy.Disabled}
                    control={<Radio aria-label={PlaceAccessSocialSlotStrategy.Disabled} />}
                    label={getElementWithInfo(
                      translate('Label.Disable'),
                      translate('Label.DisableDescription'),
                    )}
                  />
                  <FormControlLabel
                    value={PlaceAccessSocialSlotStrategy.Customized}
                    control={
                      <Radio
                        onChange={(e) => {
                          field.onChange(e);
                          const isSmallPlace = currentMaxPlayerCount <= thresholdForLargePlace;
                          const socialSlotRatio = isSmallPlace ? 1 : socialSlotRatioForLargePlace;

                          const maxSocialSlotsAllowed =
                            currentMaxPlayerCount <= thresholdForLargePlace
                              ? Math.min(
                                  maxSocialSlotsAllowedForSmallPlace,
                                  currentMaxPlayerCount - 1,
                                )
                              : Number.POSITIVE_INFINITY;

                          const calculatedSocialSlots = Math.min(
                            Math.floor(currentMaxPlayerCount * socialSlotRatio),
                            maxSocialSlotsAllowed,
                          );

                          const newSocialSlotsCount = Math.max(calculatedSocialSlots, 1);

                          if (newSocialSlotsCount < customSocialSlotsCount) {
                            setValue('customSocialSlotsCount', newSocialSlotsCount);
                          }
                        }}
                        aria-label={PlaceAccessSocialSlotStrategy.Customized}
                        disabled={shouldDisableCustomize}
                      />
                    }
                    label={getElementWithInfo(
                      translate('Label.Customize'),
                      translate('Label.CustomizeDescription'),
                    )}
                  />
                </RadioGroup>
              </>
            )}
          />
        </Grid>
        {selectedOption === PlaceAccessSocialSlotStrategy.Customized && (
          <Grid className={customSlots} item XSmall={12} Large={3}>
            <Controller
              name='customSocialSlotsCount'
              control={control}
              rules={{
                required: translate('Error.FieldCannotBeEmpty'),
                validate: {
                  pattern: () => {
                    const regExp = new RegExp(/^[1-9]\d*$/);
                    return (
                      regExp.test(getValues('customSocialSlotsCount').toString()) ||
                      translate('Error.NumberShouldBeValid')
                    );
                  },
                  max: () => {
                    const isSmallPlace =
                      getValues('maxPlayerCount') >= 1 &&
                      getValues('maxPlayerCount') <= thresholdForLargePlace;

                    const maxAllowedSocialSlot = isSmallPlace
                      ? Math.max(
                          1,
                          Math.min(
                            getValues('maxPlayerCount') - 1,
                            maxSocialSlotsAllowedForSmallPlace,
                          ),
                        )
                      : Math.floor(socialSlotRatioForLargePlace * getValues('maxPlayerCount'));
                    if (
                      getValues('customSocialSlotsCount') < 1 ||
                      getValues('customSocialSlotsCount') > maxAllowedSocialSlot
                    ) {
                      return translate('Error.SocialSlotAllowedRange', {
                        value: maxAllowedSocialSlot.toString(),
                      });
                    }
                    return true;
                  },
                },
              }}
              render={({ field }) => (
                <TextField
                  {...field}
                  error={!!errors.customSocialSlotsCount}
                  id='customSocialSlotsCount'
                  fullWidth
                  label={translate('Label.CustomSocialSlots')}
                  InputLabelProps={{ shrink: true }}
                  helperText={
                    errors.customSocialSlotsCount && errors.customSocialSlotsCount.message
                  }
                />
              )}
            />
          </Grid>
        )}
      </Grid>
      {!isRootPlace && (
        <Grid container item XSmall={12}>
          <Grid className={subtitleAccessControl}>
            <Typography variant='h2'>{translate('Label.AccessControlToPlace')}</Typography>
          </Grid>
          <Grid item XSmall={12}>
            <FormHelperText>
              {translateHTML('Message.LearnMoreAboutPlaceAccessControls', [
                {
                  opening: 'linkStart',
                  closing: 'linkEnd',
                  content(chunks) {
                    return (
                      <Link href={TELEPORT_LEARN_MORE_URL} target='_blank' underline='always'>
                        {chunks}
                      </Link>
                    );
                  },
                },
              ])}
            </FormHelperText>
          </Grid>
          <Grid container item XSmall={12} direction='column'>
            <Grid item XSmall={12} classes={{ root: placeJoinRestrictionSwitchStyle }}>
              <Controller
                name='placeJoinRestrictionType'
                control={control}
                render={({ field }) => (
                  <RadioGroup {...field}>
                    <FormControlLabel
                      value={PlaceJoinRestrictionType.Open}
                      control={<Radio aria-label={translate('Label.PlaceJoinRestriction.Open')} />}
                      classes={{ root: placeJoinRestrictionContainer }}
                      label={
                        <Grid container direction='column' className={placeJoinRestrictionLabel}>
                          <Typography variant='body1'>
                            {translate('Label.PlaceJoinRestriction.Open')}
                          </Typography>
                          <FormHelperText>
                            {translate('Description.PlaceJoinRestriction.Open')}
                          </FormHelperText>
                        </Grid>
                      }
                    />
                    <FormControlLabel
                      value={PlaceJoinRestrictionType.Legacy}
                      control={
                        <Radio aria-label={translate('Label.PlaceJoinRestriction.Legacy')} />
                      }
                      classes={{ root: placeJoinRestrictionContainer }}
                      label={
                        <Grid container direction='column' className={placeJoinRestrictionLabel}>
                          <Typography variant='body1'>
                            {translate('Label.PlaceJoinRestriction.Legacy')}
                          </Typography>
                          <FormHelperText>
                            {translate('Description.PlaceJoinRestriction.Legacy')}
                          </FormHelperText>
                        </Grid>
                      }
                    />
                    <FormControlLabel
                      value={PlaceJoinRestrictionType.Secure}
                      control={
                        <Radio aria-label={translate('Label.PlaceJoinRestriction.Secure')} />
                      }
                      classes={{ root: placeJoinRestrictionContainer }}
                      label={
                        <Grid container direction='column' className={placeJoinRestrictionLabel}>
                          <Typography variant='body1'>
                            {translate('Label.PlaceJoinRestriction.Secure')}
                          </Typography>
                          <FormHelperText>
                            {translate('Description.PlaceJoinRestriction.Secure')}
                          </FormHelperText>
                        </Grid>
                      }
                    />
                  </RadioGroup>
                )}
              />
            </Grid>
          </Grid>

          {hasPlaceOverrideValue && (
            <Grid container item XSmall={12}>
              <Grid item XSmall={12} classes={{ root: switchStyle }}>
                <FormHelperText>
                  {translate('Message.HasPlaceOverrideInfo')}
                  <PlaceAccessClearJoinRestrictionsOverrideButton
                    placeId={placeId}
                    handleClear={handleClearJoinRestrictionOverrides}
                  />
                </FormHelperText>
              </Grid>
            </Grid>
          )}
        </Grid>
      )}
      <Grid item XSmall={12} XLarge={8}>
        <Divider className={divider} />
        <Grid container direction={isCompactView ? 'column' : 'row'}>
          <Button
            data-testid='cancel-button'
            className={button}
            size='large'
            variant='outlined'
            color='primary'
            onClick={handleClickCancelButton}>
            {translate('Label.Cancel')}
          </Button>
          <Button
            data-testid='save-button'
            size='large'
            variant='contained'
            color='primaryBrand'
            loading={isSubmitting}
            disabled={!isValid || isValidating || !isDirty}
            onClick={handleSubmit(handleFormSubmit)}>
            {translate('Label.Save')}
          </Button>
        </Grid>
        {errorMessage && (
          <Grid className={error}>
            <Typography variant='smallLabel2' color='error'>
              {errorMessage}
            </Typography>
          </Grid>
        )}
      </Grid>
    </Grid>
  );
};

export default PlaceAccessForm;
