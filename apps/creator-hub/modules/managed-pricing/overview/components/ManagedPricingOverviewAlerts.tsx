import { useMemo, memo } from 'react';
import type { GetManagedPricingSummaryResponse } from '@rbx/client-price-configuration-api/v1';
import { useLocalization, useTranslationWithNamespace } from '@rbx/intl';
import { useGetHardCodedPricesSummary } from '@modules/hard-coded-prices/queries/useGetHardCodedPricesSummary';
import { TranslationNamespace } from '@modules/miscellaneous/localization';
import { dashboard } from '@modules/miscellaneous/urls/creatorHub';
import FeedbackAlertGroup, {
  type MultiFeedbackBannerItem as FeedbackAlertGroupItem,
} from '@modules/monetization-shared/multi-feedback-banner/MultiFeedbackBanner';
import { useManagedPricingAlerts } from '../hooks/useManagedPricingAlerts';
import { useTransactionVolumeSummary } from '../hooks/useTransactionVolumeSummary';
import { getExperimentEligibilityAlert } from '../utils/experiment-eligibility';

type Props = {
  universeId: number;
  isExperimentEligibilityEnabled: boolean;
  managedPricingSummary?: GetManagedPricingSummaryResponse;
};

const getHardCodedPricesUrl = dashboard.getMonetizationHardCodedPricesUrl;
const getManageItemsUrl = (universeId: number) =>
  dashboard.getManagedPricingUrl(universeId, 'manage-items');

const COMPACT_NUMBER_FORMAT_OPTIONS = {
  notation: 'compact',
  maximumFractionDigits: 1,
} as const satisfies Intl.NumberFormatOptions;

const CANCELLATION_DATE_FORMAT_OPTIONS = {
  month: 'short',
  day: 'numeric',
} as const satisfies Intl.DateTimeFormatOptions;

function ManagedPricingOverviewAlerts({
  universeId,
  isExperimentEligibilityEnabled,
  managedPricingSummary,
}: Props) {
  const { translate } = useTranslationWithNamespace(TranslationNamespace.ManagedPricing);
  const { locale } = useLocalization();

  const { data: isHardCodedPricesDetected, isLoading: isLoadingHardCodedPrices } =
    useGetHardCodedPricesSummary({ universeId }, { select: (data) => data.hasViolations });

  const {
    totalEnabledTransactionVolumeLast30Days,
    isLoading: isTransactionVolumeSummaryLoading,
    isError: isTransactionVolumeSummaryError,
  } = useTransactionVolumeSummary(universeId, {
    enabled: isExperimentEligibilityEnabled,
  });

  const experimentEligibilityAlert = useMemo(
    () =>
      isExperimentEligibilityEnabled
        ? getExperimentEligibilityAlert({
            managedPricingSummary,
            totalEnabledTransactionVolumeLast30Days: isTransactionVolumeSummaryError
              ? undefined
              : totalEnabledTransactionVolumeLast30Days,
          })
        : undefined,
    [
      isExperimentEligibilityEnabled,
      isTransactionVolumeSummaryError,
      managedPricingSummary,
      totalEnabledTransactionVolumeLast30Days,
    ],
  );

  const { dismiss: dismissAlert, isDismissed: isAlertDismissed } =
    useManagedPricingAlerts(universeId);

  const experimentEligibilityError =
    experimentEligibilityAlert?.severity === 'Error' ? experimentEligibilityAlert : undefined;
  const experimentEligibilityWarning =
    experimentEligibilityAlert?.severity === 'Warning' ? experimentEligibilityAlert : undefined;

  const warningAlertItems: FeedbackAlertGroupItem[] = useMemo(() => {
    const items: FeedbackAlertGroupItem[] = [];

    // Warning 1: experiment eligibility warning
    if (experimentEligibilityWarning) {
      const minimumTransactionVolume = new Intl.NumberFormat(
        locale ?? undefined,
        COMPACT_NUMBER_FORMAT_OPTIONS,
      ).format(experimentEligibilityWarning.minimumTransactionVolume);

      const actionProps: FeedbackAlertGroupItem['actionProps'] = {
        as: 'a',
        href: getManageItemsUrl(universeId),
        children: translate('Heading.ManageItems'),
      };

      // The price test cannot be scheduled: total universe volume meets the schedule threshold,
      // there is no current event, and enabled-product volume is below the schedule threshold.
      if (
        experimentEligibilityWarning.type === 'UnderThresholdToSchedule' &&
        !isAlertDismissed(experimentEligibilityWarning.type)
      ) {
        items.push({
          title: translate('Heading.UnderThresholdToSchedule'),
          description: translate('Description.UnderThresholdToSchedule', {
            minimumTransactionVolume,
          }),
          actionProps,
          onDismiss: () => {
            dismissAlert(experimentEligibilityWarning.type);
          },
        });
      }

      // The upcoming price test will be canceled: total universe volume meets the schedule
      // threshold, an upcoming event exists, and enabled-product volume is below the start threshold.
      if (
        experimentEligibilityWarning.type === 'UnderThresholdToStart' &&
        !isAlertDismissed(experimentEligibilityWarning.type)
      ) {
        const date = experimentEligibilityWarning.cancellationDate.toLocaleDateString(
          locale ?? undefined,
          CANCELLATION_DATE_FORMAT_OPTIONS,
        );

        items.push({
          title: translate('Heading.UnderThresholdToStart', { date }),
          description: translate('Description.UnderThresholdToStart', {
            minimumTransactionVolume,
          }),
          actionProps,
          onDismiss: () => {
            dismissAlert(experimentEligibilityWarning.type);
          },
        });
      }
    }

    // Warning 2: hard coded prices detected
    if (isHardCodedPricesDetected && !isAlertDismissed('DetectedHardCodedPrices')) {
      items.push({
        title: translate('Heading.HardCodedPricesDetected'),
        description: translate('Description.HardCodedPricesDetected'),
        actionProps: {
          as: 'a',
          href: getHardCodedPricesUrl(universeId),
          children: translate('Action.ViewReport'),
        },
        onDismiss: () => {
          dismissAlert('DetectedHardCodedPrices');
        },
      });
    }

    return items;
  }, [
    dismissAlert,
    experimentEligibilityWarning,
    isHardCodedPricesDetected,
    isAlertDismissed,
    locale,
    translate,
    universeId,
  ]);

  const errorAlertItems: FeedbackAlertGroupItem[] = useMemo(() => {
    if (experimentEligibilityError === undefined) {
      return [];
    }

    const alertKey =
      `${experimentEligibilityError.type}.${experimentEligibilityError.eventId}` as const;
    if (isAlertDismissed(alertKey)) {
      return [];
    }

    const minimumTransactionVolume = new Intl.NumberFormat(
      locale ?? undefined,
      COMPACT_NUMBER_FORMAT_OPTIONS,
    ).format(experimentEligibilityError.minimumTransactionVolume);

    return [
      {
        title: translate('Heading.CanceledDueToInsufficientVolume'),
        description: translate('Description.UnderThresholdToSchedule', {
          minimumTransactionVolume,
        }),
        actionProps: {
          as: 'a',
          href: getManageItemsUrl(universeId),
          children: translate('Heading.ManageItems'),
        },
        onDismiss: () => {
          dismissAlert(alertKey, { permanent: true });
        },
      },
    ];
  }, [dismissAlert, experimentEligibilityError, isAlertDismissed, locale, translate, universeId]);

  const isLoading =
    isLoadingHardCodedPrices ||
    (isExperimentEligibilityEnabled && isTransactionVolumeSummaryLoading);

  if (isLoading || (errorAlertItems.length === 0 && warningAlertItems.length === 0)) {
    return null;
  }

  return (
    <div className='flex flex-col gap-medium'>
      {errorAlertItems.length > 0 && (
        <FeedbackAlertGroup severity='Error' items={errorAlertItems} />
      )}

      {warningAlertItems.length > 0 && (
        <FeedbackAlertGroup severity='Warning' items={warningAlertItems} />
      )}
    </div>
  );
}

export default memo(ManagedPricingOverviewAlerts);
