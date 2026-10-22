import type { FunctionComponent, RefObject } from 'react';
import React, { useState, useEffect, useCallback, useMemo } from 'react';
import { numberFormatter } from '@rbx/core';
import { useFlag } from '@rbx/flags';
import { Button as FoundationButton } from '@rbx/foundation-ui';
import { useLocalization, useTranslation } from '@rbx/intl';
import { Button, Grid, Typography, Link, RobuxIcon, CircularProgress } from '@rbx/ui';
import { shouldUseWatermarkFiatCalculation } from '@generated/flags/devex';
import useTranslationWrapper from '@modules/analytics-translations/useTranslationWrapper';
import { translationKey } from '@modules/analytics-translations/wrapperFunctions';
import billingClient from '@modules/clients/billing';
import { TAX_ONBOARDING_INCOMPLETE } from '@modules/clients/devexEligibility';
import type { GetDevExInfoResponse } from '@modules/clients/economy';
import { useUnifiedLoggerProvider } from '@modules/miscellaneous/hooks/UnifiedLoggerProvider';
import { TranslationNamespace } from '@modules/miscellaneous/localization';
import {
  allocateDevexWatermarkBuckets,
  normalizeEstimatedFiatResponse,
  resolveHeadlineUsdForRobuxAmount,
  type NormalizedEstimatedFiat,
} from '../../cashOut/utils/devexWatermarkUtil';
import { SETTINGS_URL } from '../../constants/externalLinkConstants';
import { useGetDevexEligibleRobux } from '../../queries/useGetDevexEligibleRobux';
import { useTaxImpression } from '../../telemetry/hooks/useTaxImpression';
import {
  type TaxImpressionStatus,
  getTaxHubRoute,
  logDevexTaxEntryClick,
} from '../../telemetry/utils/devexTelemetry';
import { getDevexEligibilityForImpression } from '../../telemetry/utils/taxImpressionState';
import type { DevexEligibilityState } from '../hooks/useDevexEligibility';
import { isCashOutBlockedBySuspension, isDevExSuspended } from '../utils/devexEligibility';
import { getIntlLocale } from '../utils/getIntlLocale';
import useCashOutBoxStyles from './CashOutBox.styles';
import EarnedRatesDialog from './EarnedRatesDialog';
import ProgressCircle from './ProgressCircle';

interface CashOutBoxProps {
  userRobux?: number;
  cashoutInfo: GetDevExInfoResponse;
  onCashoutClick: () => void;
  devexEligibility?: Extract<DevexEligibilityState, { isLoading: false }>;
  canAccessTaxDocumentation?: boolean;
  taxStatus?: TaxImpressionStatus;
  actionImpressionRef?: RefObject<string | undefined>;
}

const CashOutBox: FunctionComponent<React.PropsWithChildren<CashOutBoxProps>> = ({
  userRobux,
  cashoutInfo,
  onCashoutClick,
  devexEligibility,
  canAccessTaxDocumentation = false,
  taxStatus = 'loading',
  actionImpressionRef,
}) => {
  const {
    classes: {
      root,
      leftContainer,
      robuxAmount,
      robuxAmountValueContainer,
      robuxAmountNumber,
      cashoutUsdAmountText,
      iconBig,
      iconLink,
    },
  } = useCashOutBoxStyles();

  const translation = useTranslation();
  const { translate, translateHTML } = translation;
  const { tPendingTranslation } = useTranslationWrapper(translation);
  const { locale } = useLocalization();
  const { unifiedLogger } = useUnifiedLoggerProvider();
  const isCashOutOtherwiseAllowed =
    cashoutInfo.canProceedToCashout === true && !isCashOutBlockedBySuspension(cashoutInfo);
  const showCompleteTaxInfo =
    canAccessTaxDocumentation &&
    devexEligibility?.isCashOutAllowed === false &&
    devexEligibility.ineligibilityReason === TAX_ONBOARDING_INCOMPLETE;
  const eligibilityParameters = useMemo(
    () =>
      devexEligibility
        ? getDevexEligibilityForImpression(devexEligibility, cashoutInfo)
        : undefined,
    [devexEligibility, cashoutInfo],
  );
  const actionImpressionParameters = useMemo(
    () =>
      translation.ready
        ? {
            action: showCompleteTaxInfo ? 'complete_tax_info' : 'cash_out',
            tax_status: taxStatus,
            ...eligibilityParameters,
            enabled: String(
              showCompleteTaxInfo ||
                (isCashOutOtherwiseAllowed && devexEligibility?.isCashOutAllowed !== false),
            ),
          }
        : undefined,
    [
      translation.ready,
      showCompleteTaxInfo,
      taxStatus,
      eligibilityParameters,
      isCashOutOtherwiseAllowed,
      devexEligibility?.isCashOutAllowed,
    ],
  );
  useTaxImpression(
    'devex_cash_out_action_impression',
    actionImpressionParameters,
    actionImpressionRef,
  );
  const completeTaxInfoLabel = tPendingTranslation(
    'Complete tax info',
    'Button that directs people to taxes page.',
    translationKey('Action.CompleteTaxInfo', TranslationNamespace.DevEx),
  );
  const onCompleteTaxInfoClick = useCallback(() => {
    logDevexTaxEntryClick(unifiedLogger, {
      taxStatus,
      eligibility: eligibilityParameters,
    });
  }, [unifiedLogger, taxStatus, eligibilityParameters]);

  const { data: devexEligibleData, isSuccess: isEligibleRobuxLoaded } = useGetDevexEligibleRobux();

  const [estimate, setEstimate] = useState<NormalizedEstimatedFiat | undefined>();
  const [ratesDialogOpen, setRatesDialogOpen] = useState(false);
  const openRatesDialog = useCallback(() => setRatesDialogOpen(true), []);
  const closeRatesDialog = useCallback(() => setRatesDialogOpen(false), []);

  useEffect(() => {
    if (!isEligibleRobuxLoaded) {
      return () => {};
    }

    const estimateRobuxAmount = devexEligibleData?.eligibleRobux ?? userRobux ?? 0;
    let cancelled = false;
    const fetchEstimate = async () => {
      try {
        const response = await billingClient.DevexAPI.v1EstimatedFiatGet({
          robuxAmount: estimateRobuxAmount,
        });
        const normalized = normalizeEstimatedFiatResponse(response);
        if (!cancelled) {
          setEstimate(normalized);
        }
      } catch {
        // leave estimate undefined; display falls back gracefully
      }
    };
    void fetchEstimate();
    return () => {
      cancelled = true;
    };
  }, [userRobux, devexEligibleData, isEligibleRobuxLoaded]);

  const { value: isWatermarkFiatCalculationEnabled } = useFlag(shouldUseWatermarkFiatCalculation);

  const cashoutUsdAmount = (() => {
    if (estimate === undefined) {
      return undefined;
    }
    if (isWatermarkFiatCalculationEnabled) {
      const eligibleRobux = devexEligibleData?.eligibleRobux ?? 0;
      const allocation = allocateDevexWatermarkBuckets(eligibleRobux, estimate);
      const usd = resolveHeadlineUsdForRobuxAmount(eligibleRobux, allocation);
      return String(numberFormatter(usd, 'currency'));
    }
    return String(numberFormatter(estimate.usdAmountMicro / 1_000_000, 'currency'));
  })();

  const devexEligiblePercentage =
    devexEligibleData?.eligibleRobux !== undefined
      ? Math.min(
          Math.floor(
            (devexEligibleData.eligibleRobux * 100) / (cashoutInfo?.minRobuxToCashOut ?? 30000),
          ),
          100,
        )
      : undefined;

  const getStatusMessage = () => {
    if (isDevExSuspended(cashoutInfo)) {
      return translate('Message.DevExSuspendedStatus');
    }
    if (devexEligibility?.isCashOutAllowed === false) {
      return translate('Message.CashoutIneligibleV2');
    }
    if (
      cashoutInfo.canProceedToCashout &&
      (devexEligiblePercentage === undefined || devexEligiblePercentage === 100)
    ) {
      return translate('Message.CashOutEligible');
    }
    if (cashoutInfo.lastImbursementStatus === 'Completed') {
      return translate('Message.CashOutRecentRequestV2');
    }
    if (!cashoutInfo.emailIsVerified) {
      return translateHTML('Message.MissingEmail2FA', [
        {
          opening: 'settingsLinkStart',
          closing: 'settingsLinkEnd',
          // NOTE (jcountryman, 2/6/24): Turned off to check in @rbx/ui upgrade. Codeowners is
          // responsible for triaging issue.
          content(chunks) {
            return (
              <Link href={SETTINGS_URL} target='_blank'>
                {chunks}
              </Link>
            );
          },
        },
      ]);
    }
    if (cashoutInfo.isImbursementBlacklistUser) {
      return translate('Message.CashoutIneligibleV2');
    }
    if (
      (cashoutInfo.percentRobux !== undefined && cashoutInfo.percentRobux < 100) ||
      (devexEligiblePercentage !== undefined && devexEligiblePercentage < 100)
    ) {
      return translate('Message.CashOutInsufficientBalance');
    }
    return translate('Message.CashoutIneligibleV2');
  };

  return (
    <Grid className={root} container spacing={1} data-testid='devex-cash-out-box'>
      <Grid item className={leftContainer}>
        <ProgressCircle
          progress={devexEligiblePercentage ?? cashoutInfo.percentRobux ?? 0}
          showRing={
            (cashoutInfo.emailIsVerified &&
              cashoutInfo.lastImbursementStatus !== 'Completed' &&
              !cashoutInfo.isImbursementBlacklistUser &&
              !(cashoutInfo.percentRobux === 100 && !cashoutInfo.canProceedToCashout)) ??
            false
          }
        />
        <Grid item container direction='column'>
          <Typography variant='body1' color='secondary'>
            {getStatusMessage()}
          </Typography>
          <Grid item container className={robuxAmount}>
            <RobuxIcon className={iconBig} />
            <Grid item className={robuxAmountValueContainer}>
              {isEligibleRobuxLoaded ? (
                <>
                  <Typography variant='h3' color='primary' className={robuxAmountNumber}>
                    {translateHTML('Label.RobuxEligible', [
                      {
                        opening: 'robuxStart',
                        closing: 'robuxEnd',
                        content: () =>
                          (devexEligibleData?.eligibleRobux ?? 0).toLocaleString(
                            getIntlLocale(locale),
                          ),
                      },
                    ])}
                  </Typography>
                  {cashoutUsdAmount !== undefined && (
                    <Typography className={cashoutUsdAmountText}>{cashoutUsdAmount}</Typography>
                  )}
                </>
              ) : (
                <CircularProgress size={28} data-testid='devex-eligible-robux-loading' />
              )}
            </Grid>
            <Link component='button' onClick={openRatesDialog} className={iconLink}>
              <Typography color='inherit' variant='caption'>
                {translate('Label.ViewRates')}
              </Typography>
            </Link>
          </Grid>
        </Grid>
      </Grid>
      <Grid item XSmall={12} Medium='auto'>
        {showCompleteTaxInfo ? (
          <FoundationButton
            as='a'
            href={getTaxHubRoute('devex_cash_out')}
            variant='Standard'
            size='Large'
            className='width-full'
            onClick={onCompleteTaxInfoClick}
            data-testid='devex-complete-tax-info-button'>
            {completeTaxInfoLabel}
          </FoundationButton>
        ) : (
          <Button
            fullWidth
            variant='contained'
            color='primaryBrand'
            onClick={onCashoutClick}
            disabled={devexEligibility?.isCashOutAllowed === false || !isCashOutOtherwiseAllowed}
            data-testid='devex-form-open-button'>
            {translate('Action.CashOut')}
          </Button>
        )}
      </Grid>
      <EarnedRatesDialog
        open={ratesDialogOpen}
        onClose={closeRatesDialog}
        o18Rate={estimate?.effectiveO18ToUsdRate}
        r35Rate={estimate?.robuxAt35ToUsdRate}
        r38Rate={estimate?.robuxAt38ToUsdRate}
        showO18={estimate?.shouldDisplayEffectiveO18Robux}
      />
    </Grid>
  );
};

export default CashOutBox;
