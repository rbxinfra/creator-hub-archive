import type { ReactNode } from 'react';
import { useCallback, useMemo, useEffect, useRef, useState } from 'react';
import type { ControllerRenderProps, SubmitHandler } from 'react-hook-form';
import { Controller, FormProvider, useForm } from 'react-hook-form';
import type { RobloxApiDevelopModelsUniverseSettingsRequestV2PlayableDevicesEnum as DevicesV2Type } from '@rbx/client-develop/v2';
import {
  Button as FoundationButton,
  Checkbox as FoundationCheckbox,
  Link as FoundationLink,
  Radio as FoundationRadio,
  RadioGroup as FoundationRadioGroup,
  Toggle,
} from '@rbx/foundation-ui';
import { Locale, useLocalization, useTranslation } from '@rbx/intl';
import {
  Alert,
  AlertTitle,
  Button as LegacyButton,
  CloseIcon,
  FormHelperText,
  Grid,
  IconButton,
  InfoOutlinedIcon,
  Link,
  Tooltip,
  Typography,
} from '@rbx/ui';
/* eslint-disable @typescript-eslint/no-floating-promises, @typescript-eslint/no-misused-promises -- pre-existing: promise-returning handlers passed to void-expecting props */
/* eslint-disable @typescript-eslint/no-unsafe-enum-comparison -- pre-existing: enum-to-primitive comparisons */
/* eslint-disable @typescript-eslint/no-unsafe-type-assertion -- pre-existing: narrow type assertions */
/* eslint-disable @typescript-eslint/no-unnecessary-type-conversion -- pre-existing */
import { useAuthentication } from '@modules/authentication/providers';
import developClient, {
  ActivateExperienceErrorCodes,
  DevicesType,
  FiatProductChangeType,
  FiatProductModerationStatus,
} from '@modules/clients/develop';
import UniverseSettingsErrorCode from '@modules/clients/develop/enums/UniverseSettingsErrorCode';
import type {
  CreatorControlsAgeRestriction,
  CreatorControlsGeoRestriction,
} from '@modules/clients/experienceGuidelinesService';
import experienceGuidelinesServiceApiClient from '@modules/clients/experienceGuidelinesService';
import groupsClient from '@modules/clients/groups';
import universesClient from '@modules/clients/universes';
import tryParseResponseError from '@modules/clients/utils/tryParseResponseError';
import { CreatorType } from '@modules/miscellaneous/common';
import { PRIVATE_SERVER_LEARN_MORE_URL } from '@modules/miscellaneous/common/constants/linkConstants';
import FormMode from '@modules/miscellaneous/common/enums/FormMode';
import { getEnumKeyByValue } from '@modules/miscellaneous/utils/enumUtils';
import { ButtonLink } from '@modules/monetization-shared/button-link';
import { toast } from '@modules/monetization-shared/snackbar/actions';
import { useCurrentGame } from '@modules/providers/game/GameProvider';
import { useDeactivateProduct } from '@modules/react-query/fiatPaidAccess/fiatPaidAccessQueries';
import {
  devicesTypeTranslationKeys,
  FIAT_PAID_ACCESS_LEARN_MORE_URL,
  FORM_MAX_WIDTH_PX,
  FORM_SECTION_GAP_PX,
  MinimumRobuxPriceForPlaceSales,
  PAYMENT_ALERT_MAX_WIDTH_PX,
  TELEPORT_LEARN_MORE_URL,
} from '../constants/AccessConstants';
import { openAccessChangeConfirmationDialog } from '../dialogs/AccessChangeConfirmationDialog';
import type { AccessChangeType } from '../dialogs/AccessChangeConfirmationDialog';
import type {
  CountryInfo,
  DevicesTypeForm,
  ExperienceAccessFormType,
  UniverseAccessConfiguration,
  ExperienceAccessMetaData,
} from '../ExperienceAccessTypes';
import {
  AccessType,
  PaymentType,
  Privacy,
  PlaceJoinRestrictionType,
} from '../ExperienceAccessTypes';
import getPriceChangeTooSoonMessage from '../utils/getPriceChangeTooSoonMessage';
import ExcludeFromRecommendationsToggle from './ExcludeFromRecommendationsToggle';
import ExperienceAccessAgeV2 from './ExperienceAccessAgeV2';
import ExperienceAccessClearJoinRestrictionsOverridesButton from './ExperienceAccessClearJoinRestrictionsOverridesButton';
import useExperienceAccessFormStyles from './ExperienceAccessForm.styles';
import ExperienceAccessPayment from './ExperienceAccessPayment';
import ExperienceAccessPaymentTypeV2 from './ExperienceAccessPaymentTypeV2';
import ExperienceAccessRegionV2 from './ExperienceAccessRegionV2';
import ExperienceAccessSection from './ExperienceAccessSection';
import ExperiencePrivateServerCard from './ExperiencePrivateServerCard';

const hasPositivePrivateServerPrice = (price: number | undefined): boolean =>
  typeof price !== 'undefined' && price > 0;

type Props = {
  universeAccessConfiguration: UniverseAccessConfiguration;
  universeAccessMetaData: ExperienceAccessMetaData;
  showVrDeviceOption: boolean | null;
  allCountries: CountryInfo[];
  enableAudienceControls?: boolean;
  enableAudiencesReplacement?: boolean;
  isAudiencePublic?: boolean;
  showTvDeviceOption?: boolean;
  canManage?: boolean;
  recommendationsSection?: ReactNode;
};

function ExperienceAccessFormV2({
  universeAccessConfiguration,
  universeAccessMetaData,
  showVrDeviceOption,
  showTvDeviceOption,
  allCountries,
  enableAudienceControls = false,
  enableAudiencesReplacement = false,
  isAudiencePublic = true,
  canManage = true,
  recommendationsSection,
}: Props) {
  // When audience controls are enabled and the audience is not Public, the
  // user cannot enable private servers or paid access; disable those controls.
  const isAudienceNonPublicLocked = enableAudienceControls && !isAudiencePublic;
  const {
    classes: { switchStyle, privateServerGrid, devicesTooltip, tooltipLabel, title },
  } = useExperienceAccessFormStyles();
  const { translate, translateHTML } = useTranslation();
  const locale = useLocalization().locale ?? Locale.English;

  const { gameDetails, refreshGameDetails } = useCurrentGame();
  const { user } = useAuthentication();
  const [isCurrentUserGroupOwner, setIsCurrentUserGroupOwner] = useState<boolean | undefined>();
  const [fiatProductModerationStatus, setFiatProductModerationStatus] = useState<
    FiatProductModerationStatus | undefined
  >(universeAccessConfiguration.fiatProductModerationStatus);
  const { mutateAsync: deactivateProduct } = useDeactivateProduct();
  const rootPlaceId = gameDetails?.rootPlaceId ?? -1;
  const isGroup = gameDetails?.creator?.type === CreatorType.Group;

  const getDevicesDefaultFormValue = useMemo(() => {
    return {
      [DevicesType.Computer]: universeAccessConfiguration.devices.includes(DevicesType.Computer),
      [DevicesType.Console]: universeAccessConfiguration.devices.includes(DevicesType.Console),
      [DevicesType.Phone]: universeAccessConfiguration.devices.includes(DevicesType.Phone),
      [DevicesType.Tablet]: universeAccessConfiguration.devices.includes(DevicesType.Tablet),
      [DevicesType.Vr]: universeAccessConfiguration.devices.includes(DevicesType.Vr),
      [DevicesType.Tv]: universeAccessConfiguration.devices.includes(DevicesType.Tv),
    };
  }, [universeAccessConfiguration]);

  const experienceAccessFormDefaultValue = useMemo(() => {
    let paymentType = PaymentType.Free;
    if (
      universeAccessConfiguration.isForSaleInFiat ||
      (fiatProductModerationStatus !== FiatProductModerationStatus.NotModerated &&
        fiatProductModerationStatus !== FiatProductModerationStatus.Rejected)
    ) {
      paymentType = PaymentType.Fiat;
    } else if (universeAccessConfiguration.isForSale) {
      paymentType = PaymentType.Robux;
    }

    const responseType = universeAccessConfiguration.placeJoinRestrictionType;
    const isAllowed = universeAccessConfiguration.isSpecificJoinToNonRootPlacesAllowed;
    let joinRestrictionType;
    if (!responseType) {
      joinRestrictionType = isAllowed
        ? PlaceJoinRestrictionType.Open
        : PlaceJoinRestrictionType.Legacy;
    } else {
      joinRestrictionType = responseType;
    }

    return {
      accessType: universeAccessConfiguration.accessType,
      isForSale: universeAccessConfiguration.isForSale,
      paymentType,
      price: universeAccessConfiguration.price,
      fiatBasePriceId: universeAccessConfiguration.fiatBasePriceId,
      devices: getDevicesDefaultFormValue,
      isPrivateServersAllowed: universeAccessConfiguration.isPrivateServersAllowed,
      isPrivateServerForSale: hasPositivePrivateServerPrice(
        universeAccessConfiguration.privateServerPrice,
      ),
      privateServerPrice: universeAccessConfiguration.privateServerPrice,
      isSpecificJoinToNonRootPlacesAllowed: isAllowed,
      hasPlaceOverrides: universeAccessConfiguration.hasPlaceOverrides,
      placeJoinRestrictionType: joinRestrictionType,
      privacy: universeAccessConfiguration.privacy,
      minimumAge: universeAccessConfiguration.minimumAge,
      restrictedCountries: universeAccessConfiguration.restrictedCountries,
      demoModeEnabled: universeAccessConfiguration.demoModeEnabled ?? false,
    };
  }, [universeAccessConfiguration, getDevicesDefaultFormValue, fiatProductModerationStatus]);

  const methods = useForm<ExperienceAccessFormType>({
    mode: FormMode.OnChange,
    reValidateMode: FormMode.OnChange,
    defaultValues: experienceAccessFormDefaultValue,
    shouldUnregister: true,
  });

  const { control, formState, reset, getValues, watch, setValue, handleSubmit } = methods;
  const { isSubmitting, errors, isValid, isValidating, isDirty, dirtyFields, defaultValues } =
    formState;
  const [errorMessage, setErrorMessage] = useState<string>('');

  // Captured when Allow Private Servers is toggled off; undefined means the section has
  // never been toggled off this session (distinguishes first enable from re-enable).
  const savedIsPrivateServerForSaleRef = useRef<boolean | undefined>(undefined);

  // Last known private-server price, kept across both Allow Private Servers and Requires
  // Robux toggle-offs since either toggle unmounts (and unregisters) the price field.
  const savedPrivateServerPriceRef = useRef<number | undefined>(
    hasPositivePrivateServerPrice(universeAccessConfiguration.privateServerPrice)
      ? universeAccessConfiguration.privateServerPrice
      : undefined,
  );

  // oxlint-disable-next-line react/incompatible-library -- react-hook-form watch is intentionally used for dependent access settings.
  const currentIsPrivateServersAllowedValue = watch('isPrivateServersAllowed');
  const isAccessPublic = enableAudiencesReplacement
    ? isAudiencePublic
    : universeAccessConfiguration.accessType === AccessType.Public;
  const currentPaymentType = watch('paymentType');
  const currentFiatBasePriceId = watch('fiatBasePriceId');

  const isPrivateServerClosed = useMemo(() => {
    return !currentIsPrivateServersAllowedValue && dirtyFields.isPrivateServersAllowed;
  }, [currentIsPrivateServersAllowedValue, dirtyFields.isPrivateServersAllowed]);

  const currentIsPrivateServerForSale = watch('isPrivateServerForSale');
  const currentPrivateServerPrice = watch('privateServerPrice');

  const privateServerChangeType: AccessChangeType | undefined = useMemo(() => {
    if (
      !universeAccessConfiguration.isPrivateServersAllowed ||
      !currentIsPrivateServersAllowedValue
    ) {
      return undefined;
    }

    const wasForSale = hasPositivePrivateServerPrice(
      universeAccessConfiguration.privateServerPrice,
    );
    const isForSale = Boolean(currentIsPrivateServerForSale);

    if (!wasForSale && isForSale && hasPositivePrivateServerPrice(currentPrivateServerPrice)) {
      return 'PrivateServerFreeToPaid';
    }

    if (wasForSale && !isForSale) {
      return 'PrivateServerPaidToFree';
    }

    return undefined;
  }, [
    universeAccessConfiguration.isPrivateServersAllowed,
    universeAccessConfiguration.privateServerPrice,
    currentIsPrivateServersAllowedValue,
    currentIsPrivateServerForSale,
    currentPrivateServerPrice,
  ]);

  useEffect(() => {
    const fetchGroupOwner = async () => {
      if (isGroup && !!gameDetails?.creator?.id) {
        const groupInfo = await groupsClient.getGroupInfo(gameDetails.creator.id);
        return groupInfo.owner?.userId;
      }

      return undefined;
    };
    fetchGroupOwner().then((groupOwner: number | undefined) => {
      if (groupOwner && user) {
        setIsCurrentUserGroupOwner(groupOwner === user.id);
      }
    });
  }, [isGroup, user, gameDetails]);

  const setDeviceValue = useCallback(
    (device: DevicesType, checked: boolean) => {
      const devices = getValues('devices');
      const newDevices = { ...devices, [device]: checked };
      setValue('devices', newDevices, {
        shouldValidate: true,
        shouldDirty: true,
      });
    },
    [setValue, getValues],
  );

  const convertDevicesFormToArray = useCallback((devicesForm: DevicesTypeForm) => {
    return (
      Object.entries(devicesForm)
        // NOTE (jcountryman, 2/6/24): Turned off to check in @rbx/ui upgrade. Codeowners is
        // responsible for triaging issue.
        // eslint-disable-next-line @typescript-eslint/no-unused-vars -- this is standard map/filtering
        .filter(([deviceName, isSelected]) => isSelected)
        // NOTE (jcountryman, 2/6/24): Turned off to check in @rbx/ui upgrade. Codeowners is
        // responsible for triaging issue.
        // eslint-disable-next-line @typescript-eslint/no-unused-vars -- this is standard map/filtering
        .map(([deviceName, isSelected]) => deviceName as DevicesV2Type)
    );
  }, []);

  const handlePaymentTypeChange = useCallback(
    (value: PaymentType, fieldOnChange: ControllerRenderProps['onChange']) => {
      if (value === PaymentType.Robux && getValues('price') === 0) {
        setValue('price', MinimumRobuxPriceForPlaceSales, {
          shouldDirty: true,
        });
      } else if (value === PaymentType.Fiat) {
        setDeviceValue(DevicesType.Computer, true);
      }
      fieldOnChange(value);
    },
    [getValues, setDeviceValue, setValue],
  );

  const handlePrivateServerPaymentOnchange = useCallback(
    (checked: boolean, fieldOnChange: ControllerRenderProps['onChange']) => {
      if (!checked) {
        // Capture before fieldOnChange unmounts the price field and unregisters it from RHF.
        savedPrivateServerPriceRef.current = getValues('privateServerPrice');
      } else if (savedPrivateServerPriceRef.current !== undefined) {
        // Pre-populate RHF before fieldOnChange mounts the field so that the controller populates it
        setValue('privateServerPrice', savedPrivateServerPriceRef.current, { shouldDirty: true });
      }
      fieldOnChange(checked);
    },
    [getValues, setValue],
  );

  const handlePrivateServersAllowedChange = useCallback(
    (checked: boolean, fieldOnChange: ControllerRenderProps['onChange']) => {
      if (checked) {
        // Check if the section has never been toggled off this session.
        const isFirstEnable = savedIsPrivateServerForSaleRef.current === undefined;
        if (isFirstEnable) {
          // First enable: Default Requires Robux on; seed price from config if present, otherwise leave empty.
          setValue('isPrivateServerForSale', true, { shouldDirty: true });
          if (savedPrivateServerPriceRef.current !== undefined) {
            setValue('privateServerPrice', savedPrivateServerPriceRef.current, {
              shouldDirty: true,
            });
          }
        } else {
          // Re-enable: Restore prior Requires Robux and price selections.
          setValue('isPrivateServerForSale', savedIsPrivateServerForSaleRef.current, {
            shouldDirty: true,
          });
          if (
            savedIsPrivateServerForSaleRef.current &&
            savedPrivateServerPriceRef.current !== undefined
          ) {
            setValue('privateServerPrice', savedPrivateServerPriceRef.current, {
              shouldDirty: true,
            });
          }
        }
      } else {
        const wasForSale = Boolean(getValues('isPrivateServerForSale'));
        savedIsPrivateServerForSaleRef.current = wasForSale;
        // Only capture price when Requires Robux is on - note getValues returns undefined for
        // unregistered fields, which would overwrite a previously captured price.
        if (wasForSale) {
          savedPrivateServerPriceRef.current = getValues('privateServerPrice');
        }
      }
      fieldOnChange(checked);
    },
    [getValues, setValue],
  );

  const updatePrivacy = useCallback(
    async (privacy: Privacy) => {
      try {
        if (privacy === Privacy.Public) {
          await developClient.activateGame(universeAccessConfiguration.id);
        } else {
          await developClient.deactivateGame(universeAccessConfiguration.id);
        }
      } catch (errRes) {
        let errorMsgKey = 'Error.UnknownError';
        const err = await tryParseResponseError(errRes);
        if (err) {
          const nameOfError = getEnumKeyByValue(ActivateExperienceErrorCodes, err.code);
          if (nameOfError) {
            errorMsgKey = `Error.${nameOfError}`;
          }
        }
        setErrorMessage(translate(errorMsgKey));
      }
    },
    [translate, universeAccessConfiguration.id],
  );

  const handleFormSubmit: SubmitHandler<ExperienceAccessFormType> = useCallback(
    async (data) => {
      setErrorMessage('');
      const updateValues = getValues();
      try {
        if (universeAccessConfiguration.id) {
          let fiatProductChangeType;
          if (
            data.paymentType === PaymentType.Fiat &&
            fiatProductModerationStatus !== FiatProductModerationStatus.Approved &&
            fiatProductModerationStatus !== FiatProductModerationStatus.Pending &&
            isCurrentUserGroupOwner !== false
          ) {
            fiatProductChangeType = FiatProductChangeType.Activate;
            setFiatProductModerationStatus(FiatProductModerationStatus.Pending);
          } else if (
            data.paymentType === PaymentType.Fiat &&
            fiatProductModerationStatus === FiatProductModerationStatus.Approved &&
            isCurrentUserGroupOwner !== false
          ) {
            fiatProductChangeType = FiatProductChangeType.Update;
          } else if (
            data.paymentType !== PaymentType.Fiat &&
            !!fiatProductModerationStatus &&
            fiatProductModerationStatus !== FiatProductModerationStatus.NotModerated &&
            isCurrentUserGroupOwner !== false
          ) {
            fiatProductChangeType = FiatProductChangeType.Deactivate;
            setFiatProductModerationStatus(FiatProductModerationStatus.NotModerated);
          }

          const isForSale =
            fiatProductChangeType === FiatProductChangeType.Activate ||
            fiatProductChangeType === FiatProductChangeType.Update
              ? undefined
              : data.paymentType === PaymentType.Robux;
          const price =
            (fiatProductChangeType === undefined ||
              fiatProductChangeType === FiatProductChangeType.Deactivate) &&
            (data.isForSale || data.paymentType === PaymentType.Robux)
              ? data.price
              : undefined;
          const demoModeEnabled =
            data.paymentType !== PaymentType.Free ? data.demoModeEnabled : undefined;

          await developClient.setUniverseConfigurationV2(
            universeAccessConfiguration.id,
            undefined, // name
            undefined, // description
            undefined, // isStudioAccessToApisAllowed
            undefined, // isMeshTextureApiAccessAllowed
            data.isPrivateServersAllowed,
            data.isPrivateServersAllowed && data.isPrivateServerForSale
              ? data.privateServerPrice
              : 0,
            undefined,
            convertDevicesFormToArray(data.devices),
            isForSale,
            price,
            data.fiatBasePriceId,
            fiatProductChangeType,
            undefined, // audiences
            demoModeEnabled,
          );

          await universesClient.updateJoinRestrictions({
            universeId: universeAccessConfiguration.id,
            placesUpdateJoinRestrictionsRequest: {
              isSpecificJoinToNonRootPlacesAllowed:
                data.placeJoinRestrictionType === PlaceJoinRestrictionType.Open,
              placeJoinRestrictionType: Number(data.placeJoinRestrictionType),
            },
          });

          if (dirtyFields.privacy && data.privacy) {
            await updatePrivacy(data.privacy);
          }

          if (dirtyFields.minimumAge) {
            const ageRestriction: CreatorControlsAgeRestriction = {
              minimumAge: Number(data.minimumAge),
            };

            await experienceGuidelinesServiceApiClient.saveCreatorControlsAgeRestriction(
              universeAccessConfiguration.id,
              ageRestriction,
            );
          }

          if (dirtyFields.restrictedCountries) {
            const geoRestriction: CreatorControlsGeoRestriction = {
              restrictedCountries: data.restrictedCountries,
            };

            await experienceGuidelinesServiceApiClient.saveCreatorControlsGeoRestriction(
              universeAccessConfiguration.id,
              geoRestriction,
            );
          }

          toast({ title: translate('Message.ExperienceSaveSuccess') });
          reset(updateValues);
          refreshGameDetails();
        }
      } catch (errRes) {
        let errorMsgKey = 'Error.UnknownError';
        let resolved: string | undefined;
        const err = await tryParseResponseError(errRes);
        if (err) {
          const cooldownErr = err.allErrors?.find(
            (e) => e.code === UniverseSettingsErrorCode.PriceChangeTooSoon,
          );
          if (cooldownErr) {
            resolved = getPriceChangeTooSoonMessage(
              { ...cooldownErr, status: err.status },
              locale,
              translate,
            );
          } else {
            const nameOfError = getEnumKeyByValue(UniverseSettingsErrorCode, err.code);
            if (nameOfError) {
              errorMsgKey = `Error.${nameOfError}`;
            }
          }
        }
        setErrorMessage(resolved ?? translate(errorMsgKey));
      }
    },
    [
      getValues,
      universeAccessConfiguration.id,
      fiatProductModerationStatus,
      isCurrentUserGroupOwner,
      convertDevicesFormToArray,
      dirtyFields.privacy,
      dirtyFields.minimumAge,
      dirtyFields.restrictedCountries,
      reset,
      refreshGameDetails,
      updatePrivacy,
      translate,
      locale,
    ],
  );

  const handleAccessChangeDialogOpen = useCallback(
    (changeType: AccessChangeType) => {
      openAccessChangeConfirmationDialog({
        changeType,
        onConfirm: handleSubmit(handleFormSubmit),
      });
    },
    [handleSubmit, handleFormSubmit],
  );

  // Turning off Robux paid access (Robux -> Free) starts a 24h re-enable cooldown, so warn first.
  const isPaidAccessTurnOff =
    defaultValues?.paymentType === PaymentType.Robux && currentPaymentType === PaymentType.Free;

  // TODO: make this a proper form submit handler
  const handleSaveButtonClick = useCallback(() => {
    if (isPrivateServerClosed) {
      handleAccessChangeDialogOpen('PrivateServerTurnOff');
    } else if (privateServerChangeType) {
      handleAccessChangeDialogOpen(privateServerChangeType);
    } else if (isPaidAccessTurnOff) {
      handleAccessChangeDialogOpen('PaidAccessTurnOff');
    } else {
      handleSubmit(handleFormSubmit)();
    }
  }, [
    handleSubmit,
    handleFormSubmit,
    isPrivateServerClosed,
    privateServerChangeType,
    handleAccessChangeDialogOpen,
    isPaidAccessTurnOff,
  ]);

  const handleClearJoinRestrictionsOverrides = useCallback(async () => {
    try {
      const response = await universesClient.getJoinRestrictions({
        universeId: universeAccessConfiguration.id,
      });

      const responseType = response.placeJoinRestrictionType;
      const isAllowed = response.isSpecificJoinToNonRootPlacesAllowed ?? false;

      let joinRestrictionType;
      if (!responseType || responseType === PlaceJoinRestrictionType.Default) {
        joinRestrictionType = isAllowed
          ? PlaceJoinRestrictionType.Open
          : PlaceJoinRestrictionType.Legacy;
      } else {
        joinRestrictionType = responseType;
      }

      setValue('hasPlaceOverrides', response.hasPlaceOverrides ?? false);
      setValue('isSpecificJoinToNonRootPlacesAllowed', isAllowed);
      setValue('placeJoinRestrictionType', joinRestrictionType);

      refreshGameDetails();
    } catch {
      setValue('hasPlaceOverrides', false);
    }
  }, [setValue, universeAccessConfiguration.id, refreshGameDetails]);

  const handleRejectionAlertDismissed = useCallback(async () => {
    await deactivateProduct({
      rootPlaceId,
    });
    setFiatProductModerationStatus(FiatProductModerationStatus.NotModerated);
  }, [deactivateProduct, rootPlaceId]);

  useEffect(() => {
    if (reset) {
      reset(experienceAccessFormDefaultValue);
    }
  }, [experienceAccessFormDefaultValue, reset]);

  return (
    <FormProvider {...methods}>
      <div
        className='flex flex-col'
        style={{ maxWidth: FORM_MAX_WIDTH_PX, gap: FORM_SECTION_GAP_PX }}>
        <div>
          {fiatProductModerationStatus === FiatProductModerationStatus.Pending && (
            <Alert severity='warning' variant='standard'>
              <AlertTitle className={title}>{translate('Label.UnderPolicyReview')}</AlertTitle>
              <span>
                {translate('Description.UnderPolicyReview', {
                  paymentType: universeAccessConfiguration.isForSale
                    ? translate('Label.RequiresRobux')
                    : translate('Label.FreeToPlay'),
                })}
              </span>
            </Alert>
          )}
          {fiatProductModerationStatus === FiatProductModerationStatus.Rejected && (
            <Alert
              severity='warning'
              variant='standard'
              action={
                <span>
                  <LegacyButton
                    size='small'
                    color='inherit'
                    onClick={() => window.open(FIAT_PAID_ACCESS_LEARN_MORE_URL, '_blank')}>
                    {translate('Label.ReviewPolicy')}
                  </LegacyButton>
                  <IconButton
                    aria-label='Close'
                    color='inherit'
                    onClick={() => handleRejectionAlertDismissed()}
                    size='small'>
                    <CloseIcon />
                  </IconButton>
                </span>
              }>
              <AlertTitle className={title}>{translate('Label.PolicyReviewRejected')}</AlertTitle>
              <span>{translate('Description.PolicyReviewRejected')}</span>
            </Alert>
          )}
        </div>

        <ExperienceAccessAgeV2 methods={methods} />

        <ExperienceAccessRegionV2 methods={methods} allCountries={allCountries} />

        <ExperienceAccessSection
          title={translate('Heading.DeviceType')}
          description={translate('Description.DeviceType')}>
          <div className='flex flex-col gap-medium'>
            {Object.values(DevicesType)
              .filter((deviceType) => {
                if (deviceType === DevicesType.Vr) {
                  return showVrDeviceOption;
                } else if (deviceType === DevicesType.Tv) {
                  return showTvDeviceOption;
                }
                return true;
              })
              .map((deviceType) => (
                <Controller
                  name='devices'
                  control={control}
                  key={deviceType}
                  render={({ field }) => {
                    const checkbox = (
                      <FoundationCheckbox
                        size='Medium'
                        placement='Start'
                        label={translate(devicesTypeTranslationKeys[deviceType])}
                        isChecked={field.value[deviceType]}
                        onCheckedChange={(checked) => {
                          setDeviceValue(deviceType, checked === true);
                        }}
                        isDisabled={
                          deviceType === DevicesType.Computer &&
                          (currentPaymentType === PaymentType.Fiat ||
                            (fiatProductModerationStatus === FiatProductModerationStatus.Pending &&
                              isCurrentUserGroupOwner === false))
                        }
                      />
                    );

                    return deviceType === DevicesType.Computer ? (
                      <Tooltip
                        title={
                          <Typography variant='body2' classes={{ root: devicesTooltip }}>
                            {translate('Tooltip.DesktopRequired')}
                          </Typography>
                        }
                        placement='right'
                        arrow>
                        <div className='width-fit'>{checkbox}</div>
                      </Tooltip>
                    ) : (
                      checkbox
                    );
                  }}
                />
              ))}
          </div>
          {errors.devices ? (
            <div className='text-body-small content-system-alert'>{errors.devices.message}</div>
          ) : null}
        </ExperienceAccessSection>

        {recommendationsSection ?? (
          <ExcludeFromRecommendationsToggle
            universeId={universeAccessConfiguration.id}
            canManage={canManage}
          />
        )}

        <ExperienceAccessSection title={translate('Label.Payment')}>
          {!!fiatProductModerationStatus &&
            fiatProductModerationStatus !== FiatProductModerationStatus.NotModerated &&
            isCurrentUserGroupOwner === false && (
              <div style={{ maxWidth: PAYMENT_ALERT_MAX_WIDTH_PX }}>
                <Alert severity='warning' variant='standard'>
                  <AlertTitle className={title}>
                    {translate('Label.PermissionNotAllowed')}
                  </AlertTitle>
                  <span>{translate('Description.PermissionNotAllowedEdit')}</span>
                </Alert>
              </div>
            )}
          <ExperienceAccessPaymentTypeV2
            handlePaymentTypeChange={handlePaymentTypeChange}
            isAccessPublic={isAccessPublic}
            currentPaymentType={currentPaymentType}
            experienceMarketPlaceCommissionRate={
              universeAccessMetaData.experienceMarketPlaceCommissionRate
            }
            currentIsPrivateServersAllowedValue={currentIsPrivateServersAllowedValue}
            isGroupOwner={isCurrentUserGroupOwner}
            universeAccessConfiguration={universeAccessConfiguration}
            isAudienceNonPublicLocked={isAudienceNonPublicLocked}
          />
        </ExperienceAccessSection>

        <ExperienceAccessSection
          title={translate('Heading.DirectAccessToPlaces')}
          description={translateHTML('Message.LearnMoreAboutPlaceAccessControls', [
            {
              opening: 'linkStart',
              closing: 'linkEnd',
              content(chunks) {
                return (
                  <FoundationLink
                    href={TELEPORT_LEARN_MORE_URL}
                    target='_blank'
                    variant='Inline'
                    underline='always'
                    isExternal>
                    {chunks}
                  </FoundationLink>
                );
              },
            },
          ])}>
          <Controller
            name='placeJoinRestrictionType'
            control={control}
            render={({ field }) => (
              <FoundationRadioGroup
                value={String(field.value)}
                onValueChange={(value) => field.onChange(Number(value))}
                size='Medium'
                placement='Start'>
                {[
                  PlaceJoinRestrictionType.Open,
                  PlaceJoinRestrictionType.Legacy,
                  PlaceJoinRestrictionType.Secure,
                ].map((restrictionType) => (
                  <FoundationRadio
                    key={restrictionType}
                    value={String(restrictionType)}
                    label={translate(
                      `Label.PlaceJoinRestriction.${getEnumKeyByValue(
                        PlaceJoinRestrictionType,
                        restrictionType,
                      )}`,
                    )}
                    hint={translate(
                      `Description.PlaceJoinRestriction.${getEnumKeyByValue(
                        PlaceJoinRestrictionType,
                        restrictionType,
                      )}`,
                    )}
                  />
                ))}
              </FoundationRadioGroup>
            )}
          />

          {getValues('hasPlaceOverrides') && (
            <Grid item container XSmall={12}>
              <Grid item XSmall={12} classes={{ root: switchStyle }}>
                <FormHelperText>
                  {translate('Message.HasPlaceOverridesInfo')}
                  <ExperienceAccessClearJoinRestrictionsOverridesButton
                    universeId={universeAccessConfiguration.id}
                    isSpecificJoinToNonRootPlacesAllowed={getValues(
                      'isSpecificJoinToNonRootPlacesAllowed',
                    )}
                    handleClear={handleClearJoinRestrictionsOverrides}
                  />
                </FormHelperText>
              </Grid>
            </Grid>
          )}
        </ExperienceAccessSection>

        <ExperienceAccessSection
          title={translate('Heading.AdditionalSettings')}
          description={translateHTML('Message.LearnMoreAboutPlaceAccessControls', [
            {
              opening: 'linkStart',
              closing: 'linkEnd',
              content(chunks) {
                return (
                  <FoundationLink
                    href={TELEPORT_LEARN_MORE_URL}
                    target='_blank'
                    variant='Inline'
                    underline='always'
                    isExternal>
                    {chunks}
                  </FoundationLink>
                );
              },
            },
          ])}>
          <div>
            <Controller
              name='isPrivateServersAllowed'
              control={control}
              render={({ field }) => (
                <div className='flex items-center gap-small'>
                  <Toggle
                    size='Large'
                    placement='Start'
                    label={translate('Label.AllowPrivateServer')}
                    onCheckedChange={(checked) =>
                      handlePrivateServersAllowedChange(checked, field.onChange)
                    }
                    isChecked={field.value}
                    isDisabled={
                      currentPaymentType === PaymentType.Robux ||
                      currentPaymentType === PaymentType.Fiat
                    }
                  />
                  <Tooltip
                    classes={{ tooltip: tooltipLabel }}
                    title={
                      <>
                        {translate('Message.PrivateServerInfo')}&nbsp;
                        <Link
                          href={PRIVATE_SERVER_LEARN_MORE_URL}
                          aria-label={`${translate('Message.PrivateServerInfo')}${translate(
                            'Label.LearnMore',
                          )}`}
                          target='_blank'>
                          {translate('Label.LearnMore')}
                        </Link>
                      </>
                    }
                    placement='right'
                    arrow>
                    <InfoOutlinedIcon />
                  </Tooltip>
                </div>
              )}
            />

            {currentIsPrivateServersAllowedValue && (
              <Grid item XSmall={12} classes={{ root: privateServerGrid }}>
                <ExperiencePrivateServerCard
                  activePrivateServerCount={universeAccessMetaData.activeServersCount}
                  activePrivateServerSubscriptionCount={
                    universeAccessMetaData.activeSubscriptionsCount
                  }
                />
                <Grid item XSmall={12}>
                  <Grid item XSmall={12} classes={{ root: switchStyle }}>
                    <Controller
                      name='isPrivateServerForSale'
                      control={control}
                      render={({ field }) => (
                        <Toggle
                          data-testid='requires-robux-private-server-toggle'
                          size='Large'
                          placement='Start'
                          label={translate('Label.RequiresRobux')}
                          onCheckedChange={(checked) =>
                            handlePrivateServerPaymentOnchange(checked, field.onChange)
                          }
                          isChecked={field.value}
                        />
                      )}
                    />
                  </Grid>
                  {currentIsPrivateServerForSale && (
                    <ExperienceAccessPayment
                      commissionRate={universeAccessMetaData.privateServerMarketPlaceCommissionRate}
                      fieldName='privateServerPrice'
                      isFiatPaidAccessEnabled={false}
                      universeId={universeAccessConfiguration.id}
                    />
                  )}
                </Grid>
              </Grid>
            )}
          </div>
        </ExperienceAccessSection>

        <div
          className='sticky flex gap-small padding-y-xxlarge'
          style={{
            bottom: 0,
            backdropFilter: 'blur(25px)',
            backgroundColor: 'var(--components-stickyfooter-fill)',
          }}>
          <FoundationButton
            type='button'
            data-testid='save-experience-access-button'
            variant='Emphasis'
            size='Large'
            isDisabled={
              !isDirty ||
              (!isValidating && !isValid) ||
              (currentPaymentType === PaymentType.Fiat && currentFiatBasePriceId === undefined)
            }
            onClick={handleSaveButtonClick}
            isLoading={isSubmitting}>
            {translate('Action.Save')}
          </FoundationButton>
          <ButtonLink
            data-testid='cancel-button'
            variant='Standard'
            size='Large'
            isDisabled={isSubmitting}
            href={`/dashboard/creations/experiences/${universeAccessConfiguration.id}/overview`}>
            {translate('Action.Cancel')}
          </ButtonLink>
        </div>
        {errorMessage ? (
          <div className='text-body-small content-system-alert'>{errorMessage}</div>
        ) : null}
      </div>
    </FormProvider>
  );
}

export default ExperienceAccessFormV2;
