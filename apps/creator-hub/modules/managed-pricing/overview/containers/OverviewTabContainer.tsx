/* istanbul ignore file */
import { useMemo } from 'react';
import type { GiftingTradingStatus } from '@rbx/client-developer-products-api/v1';
import type { GetManagedPricingSummaryResponse } from '@rbx/client-price-configuration-api/v1';
import { useLocalization, useTranslationWithNamespace, withTranslation } from '@rbx/intl';
import SingleDateType from '@modules/charts-generic/enums/SingleDateType';
import { RAQIV2ChartResourceType } from '@modules/clients/analytics';
import { AnalyticsContextLayerInnerProvider } from '@modules/experience-analytics-shared/context/AnalyticsContextLayerProvider';
import getUniverseAnalyticsTabLayout from '@modules/experience-analytics-shared/pages/getUniverseAnalyticsTabLayout';
import type { CreatorAnalyticsPageSurfaceConfig } from '@modules/experience-analytics-shared/types/RAQIV2PageConfig';
import { useGetHardCodedPricesSummary } from '@modules/hard-coded-prices/queries/useGetHardCodedPricesSummary';
import EmptyState from '@modules/miscellaneous/components/EmptyState/EmptyState';
import { TranslationNamespace } from '@modules/miscellaneous/localization';
import { dashboard } from '@modules/miscellaneous/urls/creatorHub';
import MultiFeedbackBanner, {
  type MultiFeedbackBannerItem,
} from '@modules/monetization-shared/multi-feedback-banner/MultiFeedbackBanner';
import AnalyticsCharts from '../components/AnalyticsCharts';
import OverviewSummaryContainer from '../components/OverviewSummaryContainer';
import TopProductsTable from '../components/TopProductsTable';
import { useManagedPricingAlerts } from '../hooks/useManagedPricingAlerts';
import { useProductCountSummary } from '../hooks/useProductCountSummary';
import { useTransactionVolumeSummary } from '../hooks/useTransactionVolumeSummary';
import { getExperimentEligibilityAlert } from '../utils/experiment-eligibility';

type Props = {
  universeId: number;
  giftingTradingStatus?: GiftingTradingStatus;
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

const pageConfig: CreatorAnalyticsPageSurfaceConfig = {
  resourceTypes: [RAQIV2ChartResourceType.Universe],
  filterDimensions: [],
  breakdownDimensions: [],
  timeRangeOptions: {
    type: 'singleDay',
    supportedDates: [SingleDateType.MostRecent],
    defaultDate: SingleDateType.MostRecent,
  },
  surfaceAnnotationOptions: {
    supportedAnnotationTypes: [],
    defaultAnnotationTypes: [],
    showAnnotationsControl: false,
  },
  body: [],
};

function AnalyticsProviders({ children }: { children: React.ReactNode }) {
  return getUniverseAnalyticsTabLayout(
    <AnalyticsContextLayerInnerProvider config={pageConfig}>
      {children}
    </AnalyticsContextLayerInnerProvider>,
  );
}

function OverviewTabContainer({
  universeId,
  giftingTradingStatus,
  isExperimentEligibilityEnabled,
  managedPricingSummary,
}: Props) {
  const { translate } = useTranslationWithNamespace(TranslationNamespace.ManagedPricing);
  const { locale } = useLocalization();
  const { dismiss: dismissAlert, isDismissed: isAlertDismissed } =
    useManagedPricingAlerts(universeId);

  const { hasEligibleProducts, isLoading, isError, isLocalError } =
    useProductCountSummary(universeId);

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

  const experimentEligibilityError =
    experimentEligibilityAlert?.severity === 'Error' ? experimentEligibilityAlert : undefined;
  const experimentEligibilityWarning =
    experimentEligibilityAlert?.severity === 'Warning' ? experimentEligibilityAlert : undefined;

  const warningBannerItems: MultiFeedbackBannerItem[] = useMemo(() => {
    const items: MultiFeedbackBannerItem[] = [];

    // Warning 1: hard coded prices detected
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

    if (experimentEligibilityWarning) {
      const minimumTransactionVolume = new Intl.NumberFormat(
        locale ?? undefined,
        COMPACT_NUMBER_FORMAT_OPTIONS,
      ).format(experimentEligibilityWarning.minimumTransactionVolume);

      const actionProps: MultiFeedbackBannerItem['actionProps'] = {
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

  const errorBannerItems: MultiFeedbackBannerItem[] = useMemo(() => {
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

  // Individual components will handle their loading state respectively,
  // so we only need to show empty state when data is loaded and there are no eligible products.
  if (!hasEligibleProducts && !isLoading && !isError && !isLocalError) {
    return (
      <EmptyState
        title={translate('Heading.Overview')}
        description={translate('Description.ManageItemsEmptyState')}
        size='small'
        illustration='chart'
      />
    );
  }

  const isAlertsLoading =
    isLoadingHardCodedPrices ||
    (isExperimentEligibilityEnabled && isTransactionVolumeSummaryLoading);

  const hasAlerts =
    !isAlertsLoading && (errorBannerItems.length > 0 || warningBannerItems.length > 0);

  return (
    <AnalyticsProviders>
      <div className='flex flex-col gap-xxlarge'>
        {hasAlerts && (
          // TODO(@jeminpark) Should prob refactor to a separate component given the logic bloat... will revisit.
          <div className='flex flex-col gap-medium'>
            {errorBannerItems.length > 0 && (
              <MultiFeedbackBanner severity='Error' items={errorBannerItems} />
            )}

            {warningBannerItems.length > 0 && (
              <MultiFeedbackBanner severity='Warning' items={warningBannerItems} />
            )}
          </div>
        )}

        <OverviewSummaryContainer universeId={universeId} />
        <TopProductsTable universeId={universeId} giftingTradingStatus={giftingTradingStatus} />
        <AnalyticsCharts universeId={universeId} />
      </div>
    </AnalyticsProviders>
  );
}

export default withTranslation(OverviewTabContainer, [
  TranslationNamespace.Navigation,
  TranslationNamespace.Analytics,
  TranslationNamespace.Creations,
  TranslationNamespace.Error,
  TranslationNamespace.Table,
  TranslationNamespace.ManagedPricing,
]);
