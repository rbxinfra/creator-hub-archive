import type { FunctionComponent, RefObject } from 'react';
import React from 'react';
import { useFlag } from '@rbx/flags';
import { useTranslation, useLocalization } from '@rbx/intl';
import { Link, Grid, Typography, List, ListItem, ListItemIcon, CheckIcon } from '@rbx/ui';
import { showOct20ShutoffBanner } from '@generated/flags/financialPlatform';
import type { GetDevExInfoResponse } from '@modules/clients/economy';
import { IXPLayers } from '@modules/clients/ixpExperiments';
import { useIXPParameters } from '@modules/miscellaneous/hooks';
import { useDevexWithholdingEnabled } from '../../cashOut/hooks/useDevexWithholdingEnabled';
import {
  getDevexTermsURL,
  getDevexInfoURL,
  getRobloxTermsURL,
  // DEVEX_UPDATES_URL,
} from '../../constants/externalLinkConstants';
import { useTaxDocumentationAccess } from '../../taxes/hooks/useTaxDocumentationAccess';
import { useGetTaxOnboardingStatus } from '../../taxes/queries/useGetTaxOnboardingStatus';
import { resolveTaxDocumentationBannerVariant } from '../../taxes/utils/taxDocumentationBanner';
import { resolveTaxDocumentationStatusVariant } from '../../taxes/utils/taxDocumentationStatus';
import type { TaxImpressionStatus } from '../../telemetry/utils/devexTelemetry';
import type { DevexEligibilityState } from '../hooks/useDevexEligibility';
import { isCashOutBlockedBySuspension, isDevExSuspended } from '../utils/devexEligibility';
import { getIntlLocale } from '../utils/getIntlLocale';
import CashOutBox from './CashOutBox';
import useDevexStyles from './Devex.styles';
import DevExBlockedTaxMigrationBanner from './DevExBlockedTaxMigrationBanner';
import DevExOct20ShutoffBanner from './DevExOct20ShutoffBanner';
import DevExTaxDocumentationBanner from './DevExTaxDocumentationBanner';
import RequestStatusMessage from './RequestStatusMessage';

interface DevexProps {
  cashoutInfo: GetDevExInfoResponse;
  userRobux?: number;
  onCashoutClick: () => void;
  devexEligibility?: Extract<DevexEligibilityState, { isLoading: false }>;
  taxStatus?: TaxImpressionStatus;
  actionImpressionRef?: RefObject<string | undefined>;
}

const Devex: FunctionComponent<React.PropsWithChildren<DevexProps>> = ({
  cashoutInfo,
  userRobux,
  onCashoutClick,
  devexEligibility,
  taxStatus,
  actionImpressionRef,
}) => {
  const {
    classes: { root, cashOutBoxContainer, marginBottom, bulletListIcon, bulletListItem },
  } = useDevexStyles();

  const { translate, translateHTML } = useTranslation();
  const { locale } = useLocalization();
  const { ready: isShutoffBannerReady, value: isShutoffBannerEnabled } =
    useFlag(showOct20ShutoffBanner);
  const isWithholdingEnabled = useDevexWithholdingEnabled();
  const showShutoffBanner = isShutoffBannerReady && isShutoffBannerEnabled && !isWithholdingEnabled;
  const { isFetched: isIXPFetched, params: ixpParams } = useIXPParameters(
    IXPLayers.CreatorDashboard,
  );

  const { canAccessTaxDocumentation, hasDevexed } = useTaxDocumentationAccess();
  const {
    data: taxOnboardingStatus,
    isError: isTaxStatusUnavailable,
    isLoading: isTaxStatusLoading,
  } = useGetTaxOnboardingStatus({
    enabled: isWithholdingEnabled && canAccessTaxDocumentation,
  });
  const taxDocumentationStatusVariant = resolveTaxDocumentationStatusVariant(
    taxOnboardingStatus?.onboardingStatus,
  );
  const taxDocumentationBannerVariant =
    !isWithholdingEnabled ||
    !canAccessTaxDocumentation ||
    isTaxStatusLoading ||
    isTaxStatusUnavailable ||
    taxOnboardingStatus?.onboardingStatus === undefined
      ? undefined
      : resolveTaxDocumentationBannerVariant(taxDocumentationStatusVariant);

  const canShowSubmitTaxInformation =
    hasDevexed &&
    cashoutInfo.canProceedToCashout === true &&
    !isCashOutBlockedBySuspension(cashoutInfo) &&
    devexEligibility?.isCashOutAllowed !== false;
  const showTaxDocumentationBanner =
    taxDocumentationBannerVariant !== undefined &&
    (taxDocumentationBannerVariant !== 'actionRequired' || canShowSubmitTaxInformation);

  const isBlockedByTaxMigration =
    devexEligibility?.isCashOutAllowed === false &&
    (devexEligibility.ineligibilityReason === 'DEV_EX_INELIGIBILITY_REASON_PLATFORM_PAUSED' ||
      devexEligibility.ineligibilityReason ===
        'DEV_EX_INELIGIBILITY_REASON_TIPALTI_ACCOUNT_NOT_PAYABLE');

  return (
    <Grid className={root} container spacing={2}>
      {showShutoffBanner && (
        <Grid item>
          {isBlockedByTaxMigration ? (
            <DevExBlockedTaxMigrationBanner />
          ) : (
            <DevExOct20ShutoffBanner />
          )}
        </Grid>
      )}
      {!showShutoffBanner && showTaxDocumentationBanner && (
        <Grid item>
          <DevExTaxDocumentationBanner
            variant={taxDocumentationBannerVariant}
            statusVariant={taxDocumentationStatusVariant}
          />
        </Grid>
      )}
      {/* NOTE (jcountryman, 04/24/2024): Requested by the team to comment out instead of removing in setting deletion exercise */}
      {/* <Grid item>
        <Alert severity='info' variant='standard'>
          {translateHTML(
            'Message.CashOutBannerUpdate',
            [
              {
                opening: 'linkStart',
                closing: 'linkEnd',
                content(chunks) {
                  return (
                    <Link href={DEVEX_UPDATES_URL} target='_blank'>
                      {chunks}
                    </Link>
                  );
                },
              },
            ],
            { lineBreak: <br /> },
          )}
        </Alert>
      </Grid> */}
      {!isDevExSuspended(cashoutInfo) && (
        <RequestStatusMessage
          lastImbursementStatus={cashoutInfo.lastImbursementStatus}
          lastImbursementSubmissionDate={cashoutInfo.lastImbursementSubmissionDate}
        />
      )}
      <Grid item className={cashOutBoxContainer}>
        <CashOutBox
          userRobux={userRobux}
          cashoutInfo={cashoutInfo}
          onCashoutClick={onCashoutClick}
          devexEligibility={devexEligibility}
          taxStatus={taxStatus}
          actionImpressionRef={actionImpressionRef}
          canAccessTaxDocumentation={canAccessTaxDocumentation}
        />
        {isIXPFetched && ixpParams?.enableDevexEarnedRobux && (
          <Typography color='secondary' component='p' variant='caption'>
            {translate('Description.EarnedFundsAsterisk')}
          </Typography>
        )}
      </Grid>
      <Grid item className={marginBottom}>
        <Typography color='secondary' component='p' variant='body1'>
          {translateHTML(
            isIXPFetched && ixpParams?.enableDevexEarnedRobux
              ? 'Description.DevExInfoV2'
              : 'Description.DevExInfo',
            null,
            {
              lineBreak: <br />,
              minCashoutValue:
                cashoutInfo.minRobuxToCashOut?.toLocaleString(getIntlLocale(locale)) ?? '—',
            },
          )}
        </Typography>
      </Grid>
      <Grid item>
        <Typography color='secondary' component='p' variant='body1'>
          {translate('Description.TermsAndRequirements')}
        </Typography>
      </Grid>
      <Grid item>
        <List>
          <ListItem className={bulletListItem}>
            <ListItemIcon className={bulletListIcon}>
              <CheckIcon fontSize='small' />
            </ListItemIcon>
            <Typography color='secondary' variant='body1'>
              {translate('Label.BalanceRequirementV2', {
                minCashoutValue:
                  cashoutInfo.minRobuxToCashOut?.toLocaleString(getIntlLocale(locale)) ?? '—',
              })}
            </Typography>
          </ListItem>
          <ListItem className={bulletListItem}>
            <ListItemIcon className={bulletListIcon}>
              <CheckIcon fontSize='small' />
            </ListItemIcon>
            <Typography color='secondary' variant='body1'>
              {translate('Label.Email2FARequirement')}
            </Typography>
          </ListItem>
          <ListItem className={bulletListItem}>
            <ListItemIcon className={bulletListIcon}>
              <CheckIcon fontSize='small' />
            </ListItemIcon>
            <Typography color='secondary' variant='body1'>
              {translate('Label.DevExPortalRequirement')}
            </Typography>
          </ListItem>
          <ListItem className={bulletListItem}>
            <ListItemIcon className={bulletListIcon}>
              <CheckIcon fontSize='small' />
            </ListItemIcon>
            <Typography color='secondary' variant='body1'>
              {translate('Label.AgeRequirementV2', { minAge: '13' })}
            </Typography>
          </ListItem>
          <ListItem className={bulletListItem}>
            <ListItemIcon className={bulletListIcon}>
              <CheckIcon fontSize='small' />
            </ListItemIcon>
            <Typography color='secondary' variant='body1'>
              {translateHTML('Label.CommunityRequirement', [
                {
                  opening: 'TOSLinkStart',
                  closing: 'TOSLinkEnd',
                  content(chunks) {
                    return (
                      <Link href={getRobloxTermsURL(locale)} target='_blank'>
                        {chunks}
                      </Link>
                    );
                  },
                },
              ])}
            </Typography>
          </ListItem>
        </List>
      </Grid>
      <Grid item className={marginBottom}>
        <Typography color='secondary' component='p' variant='body1'>
          {translate('Description.CashOutProcess')}
        </Typography>
      </Grid>
      <Grid item className={marginBottom}>
        <Link href={getDevexInfoURL(locale)} target='_blank'>
          <Typography color='inherit' variant='body1'>
            {translate('Label.MoreInfo')}
          </Typography>
        </Link>
      </Grid>
      <Grid item className={marginBottom}>
        <Link href={getDevexTermsURL(locale)} target='_blank'>
          <Typography color='inherit' variant='body1'>
            {translate('Label.TermsOfService')}
          </Typography>
        </Link>
      </Grid>
    </Grid>
  );
};

export default Devex;
