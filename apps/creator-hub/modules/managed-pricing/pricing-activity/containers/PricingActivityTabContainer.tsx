/* istanbul ignore file */
import { useMemo } from 'react';
import { useRouter } from 'next/router';
import { Alert } from '@rbx/foundation-ui';
import { useLocalization, useTranslation, withTranslation } from '@rbx/intl';
import EmptyState from '@modules/miscellaneous/components/EmptyState/EmptyState';
import FailureView from '@modules/miscellaneous/components/FailureView/FailureView';
import { TranslationNamespace } from '@modules/miscellaneous/localization';
import { useMonetizationFlags } from '@modules/monetization-shared/flags/useMonetizationFlags';
import { ProgressCircleLoader } from '@modules/monetization-shared/loaders';
import { useGetManagedPricingMetadata } from '../../queries/useGetManagedPricingMetadata';
import { useListAllManagedPricingEvents } from '../../queries/useListAllManagedPricingEvents';
import {
  FREEZE_DATE_FORMAT_OPTIONS,
  getUpcomingFreezes,
} from '../../utils/getSelectableDateRanges';
import ManagedPricingEventsTable from '../components/ManagedPricingEventsTable';

function PricingActivityTabContainer({ universeId }: { universeId: number }) {
  const { translate } = useTranslation();
  const { locale } = useLocalization();
  const router = useRouter();

  const { data: events = [], isLoading, isError } = useListAllManagedPricingEvents({ universeId });
  const { isManagedPricingHolidayFreezeAlertEnabled } = useMonetizationFlags(
    'isManagedPricingHolidayFreezeAlertEnabled',
  );
  const { data: metadata } = useGetManagedPricingMetadata(universeId);

  const freezeAlertMessage = useMemo(() => {
    const [freeze] = getUpcomingFreezes(metadata?.disabledDateRanges ?? []);
    if (!freeze) {
      return null;
    }

    const formatter = new Intl.DateTimeFormat(locale ?? undefined, FREEZE_DATE_FORMAT_OPTIONS);
    return translate('Description.PriceTestsUnavailableHolidays', {
      startDate: formatter.format(freeze.startDate),
      endDate: formatter.format(freeze.endDate),
    });
  }, [metadata, locale, translate]);

  if (isLoading) {
    return <ProgressCircleLoader />;
  }

  if (isError) {
    return (
      <FailureView
        title={translate('Heading.FailedToLoadPage')}
        message={translate('Message.FailedToLoadPage')}
        buttonText={translate('Action.FailedToLoadPage')}
        onReload={router.reload}
      />
    );
  }

  return (
    <div className='flex flex-col gap-xxlarge'>
      {isManagedPricingHolidayFreezeAlertEnabled && freezeAlertMessage && (
        <Alert variant='Feedback' severity='Info' hasCloseAffordance={false}>
          {freezeAlertMessage}
        </Alert>
      )}

      {events.length === 0 ? (
        <EmptyState
          title={translate('Heading.PriceTests')}
          description={translate('Description.PriceTestsEmptyState')}
          size='small'
          illustration='chart'
        />
      ) : (
        <ManagedPricingEventsTable universeId={universeId} events={events} />
      )}
    </div>
  );
}

export default withTranslation(PricingActivityTabContainer, [
  TranslationNamespace.Table,
  TranslationNamespace.Creations,
  TranslationNamespace.ManagedPricing,
]);
