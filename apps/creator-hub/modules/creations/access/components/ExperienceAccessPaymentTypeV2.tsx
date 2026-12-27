import { useState } from 'react';
import type { ControllerRenderProps } from 'react-hook-form';
import { Controller, useFormContext } from 'react-hook-form';
import { Radio, RadioGroup } from '@rbx/foundation-ui';
import { useTranslation } from '@rbx/intl';
import { Typography, Grid, Link, Alert, AlertTitle, Button } from '@rbx/ui';
import { FiatProductModerationStatus } from '@modules/clients/develop';
import FiatPaidAccessChecks from '@modules/fiat-paid-access/components/PaidAccessChecks/PaidAccessChecks';
import { TranslationNamespace } from '@modules/miscellaneous/localization';
import {
  FIAT_PAID_ACCESS_LEARN_MORE_URL,
  RADIO_CONTENT_INDENT_PX,
  ROBUX_PAID_ACCESS_LEARN_MORE_URL,
  unselectedRadioStrokeClassName,
} from '../constants/AccessConstants';
import type {
  ExperienceAccessFormType,
  UniverseAccessConfiguration,
} from '../ExperienceAccessTypes';
import { PaymentType } from '../ExperienceAccessTypes';
import ExperienceAccessDemoMode from './ExperienceAccessDemoMode';
import useExperienceAccessFormStyles from './ExperienceAccessForm.styles';
import ExperienceAccessPayment from './ExperienceAccessPayment';
import ExperienceAccessPaymentSettings from './ExperienceAccessPaymentSettings';

type Props = {
  handlePaymentTypeChange: (
    value: PaymentType,
    fieldOnChange: ControllerRenderProps['onChange'],
  ) => void;
  isAccessPublic: boolean;
  currentPaymentType: PaymentType;
  experienceMarketPlaceCommissionRate: number;
  currentIsPrivateServersAllowedValue: boolean;
  isGroupOwner?: boolean;
  universeAccessConfiguration: UniverseAccessConfiguration;
  // When true, Robux/Fiat payment options are disabled because the experience
  // audience is not Public.
  isAudienceNonPublicLocked?: boolean;
};

function ExperienceAccessPaymentTypeV2({
  handlePaymentTypeChange,
  isAccessPublic,
  currentPaymentType,
  experienceMarketPlaceCommissionRate,
  currentIsPrivateServersAllowedValue,
  isGroupOwner,
  universeAccessConfiguration,
  isAudienceNonPublicLocked = false,
}: Props) {
  const { translate, translateWithNamespace } = useTranslation();
  const {
    classes: { title, paymentSettingsCard },
  } = useExperienceAccessFormStyles();
  const [isEligibleForFiatPaidAccess, setIsEligibleForFiatPaidAccess] = useState<boolean>(false);
  const { control, formState } = useFormContext<ExperienceAccessFormType>();

  const [renderTime] = useState(() => Date.now());
  const changeableAfter = universeAccessConfiguration.demoModeChangeableAfter;
  const isDemoModeCooldownActive =
    formState.isSubmitSuccessful ||
    (changeableAfter != null && new Date(changeableAfter).getTime() > renderTime);

  const isFiatProductModerationRequested =
    !!universeAccessConfiguration.fiatProductModerationStatus &&
    universeAccessConfiguration.fiatProductModerationStatus !==
      FiatProductModerationStatus.NotModerated &&
    universeAccessConfiguration.fiatProductModerationStatus !==
      FiatProductModerationStatus.Rejected;
  const isPaymentSettingsSelectionDisabled =
    isGroupOwner === false ||
    universeAccessConfiguration.fiatProductModerationStatus === FiatProductModerationStatus.Pending;
  const isPaymentTypeSelectionDisabled = isGroupOwner === false && isFiatProductModerationRequested;
  const showPaymentSettings = isEligibleForFiatPaidAccess || isFiatProductModerationRequested;
  const showEligibilityChecks =
    !universeAccessConfiguration.isForSaleInFiat &&
    !isEligibleForFiatPaidAccess &&
    isGroupOwner !== false;
  const showGroupPermissionAlert =
    isGroupOwner === false &&
    (universeAccessConfiguration.fiatProductModerationStatus ===
      FiatProductModerationStatus.NotModerated ||
      universeAccessConfiguration.fiatProductModerationStatus ===
        FiatProductModerationStatus.Rejected);

  return (
    <div>
      <Controller
        name='paymentType'
        control={control}
        render={({ field }) => (
          <RadioGroup
            value={field.value}
            onValueChange={(value) => {
              if (value === 'free') {
                handlePaymentTypeChange(PaymentType.Free, field.onChange);
              } else if (value === 'robux') {
                handlePaymentTypeChange(PaymentType.Robux, field.onChange);
              } else if (value === 'fiat') {
                handlePaymentTypeChange(PaymentType.Fiat, field.onChange);
              }
            }}
            size='Medium'
            placement='Start'>
            <Radio
              className={unselectedRadioStrokeClassName}
              value={PaymentType.Free}
              label={translate('Label.FreeToPlay')}
              hint={translate('Description.FreeToPlay')}
              isDisabled={isPaymentTypeSelectionDisabled}
            />
            <Radio
              className={unselectedRadioStrokeClassName}
              value={PaymentType.Robux}
              label={translate('Label.RequiresRobux')}
              hint={translate('Description.RequiresRobux')}
              isDisabled={
                isPaymentTypeSelectionDisabled ||
                !isAccessPublic ||
                currentIsPrivateServersAllowedValue ||
                isAudienceNonPublicLocked
              }
            />
            <div
              className='text-body-medium content-default'
              style={{ marginLeft: RADIO_CONTENT_INDENT_PX }}>
              {translate('Message.PaymentInfo')}
            </div>
            {isAccessPublic && currentPaymentType === PaymentType.Robux ? (
              <div style={{ marginLeft: RADIO_CONTENT_INDENT_PX }}>
                <ExperienceAccessPayment
                  commissionRate={experienceMarketPlaceCommissionRate}
                  fieldName='price'
                  universeId={universeAccessConfiguration.id}>
                  <ExperienceAccessDemoMode
                    control={control}
                    id='demo-mode-toggle-robux'
                    learnMoreUrl={ROBUX_PAID_ACCESS_LEARN_MORE_URL}
                    disabled={isDemoModeCooldownActive}
                    isDemoModeCooldownActive={isDemoModeCooldownActive}
                  />
                </ExperienceAccessPayment>
              </div>
            ) : null}
            <Radio
              className={unselectedRadioStrokeClassName}
              value={PaymentType.Fiat}
              label={translate('Label.RequiresLocalCurrency')}
              hint={translate('Description.RequiresLocalCurrencyPayment')}
              isDisabled={
                isPaymentTypeSelectionDisabled ||
                !isAccessPublic ||
                currentIsPrivateServersAllowedValue ||
                isAudienceNonPublicLocked
              }
            />
            <div
              className='text-body-medium content-default'
              style={{ marginLeft: RADIO_CONTENT_INDENT_PX }}>
              {translate('Description.RequiresLocalCurrencyAccess')}
            </div>
            {currentPaymentType === PaymentType.Fiat ? (
              <div style={{ marginLeft: RADIO_CONTENT_INDENT_PX }}>
                <Grid container gap={2} alignContent='flex-start'>
                  <Grid item XSmall={12}>
                    <Link
                      aria-label={translateWithNamespace(
                        TranslationNamespace.Creations,
                        'Action.ViewDetails',
                      )}
                      href={FIAT_PAID_ACCESS_LEARN_MORE_URL}
                      target='_blank'>
                      {translateWithNamespace(TranslationNamespace.Creations, 'Action.ViewDetails')}
                    </Link>
                  </Grid>
                  {currentPaymentType === PaymentType.Fiat && showGroupPermissionAlert && (
                    <>
                      <Grid item XSmall={10}>
                        <Alert severity='warning' variant='standard'>
                          <AlertTitle className={title}>
                            {translate('Label.PermissionNotAllowed')}
                          </AlertTitle>
                          <span>{translate('Description.PermissionNotAllowedView')}</span>
                        </Alert>
                      </Grid>
                      <Grid
                        container
                        XSmall={10}
                        direction='column'
                        gap={0.5}
                        className={paymentSettingsCard}
                        item>
                        <Typography className={title} variant='h5'>
                          {translate('Label.PaymentSettings')}
                        </Typography>
                        <Typography variant='body2' color='secondary'>
                          {translate('Description.PaymentSettings')}
                        </Typography>
                      </Grid>
                    </>
                  )}
                  {currentPaymentType === PaymentType.Fiat && showPaymentSettings && (
                    <ExperienceAccessPaymentSettings
                      disabled={isPaymentSettingsSelectionDisabled}
                      control={control}
                      isDemoModeCooldownActive={isDemoModeCooldownActive}
                      isGroupOwner={isGroupOwner}
                    />
                  )}
                  {currentPaymentType === PaymentType.Fiat && showEligibilityChecks && (
                    <Grid container item XSmall={10} gap={2}>
                      <Alert
                        severity='info'
                        variant='outlined'
                        action={
                          <Button
                            sx={{ whiteSpace: 'nowrap' }}
                            onClick={() => window.open(FIAT_PAID_ACCESS_LEARN_MORE_URL, '_blank')}>
                            {translateWithNamespace(
                              TranslationNamespace.Creations,
                              'Action.ViewDetails',
                            )}
                          </Button>
                        }>
                        <Grid container direction='column'>
                          <Typography variant='h6' color='inherit'>
                            {translate('Label.PaymentInfoRequired')}
                          </Typography>
                          <Typography variant='body2'>
                            {' '}
                            {translate('Description.PaymentInfoRequired')}
                          </Typography>
                        </Grid>
                      </Alert>
                      <FiatPaidAccessChecks
                        isCardComponent
                        setIsEligible={setIsEligibleForFiatPaidAccess}
                      />
                    </Grid>
                  )}
                </Grid>
              </div>
            ) : null}
          </RadioGroup>
        )}
      />
    </div>
  );
}

export default ExperienceAccessPaymentTypeV2;
