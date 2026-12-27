/* istanbul ignore file */
import { memo } from 'react';
import { Badge } from '@rbx/foundation-ui';
import type { Locale } from '@rbx/intl';
import { useLocalization, useTranslationWithNamespace, withTranslation } from '@rbx/intl';
import TranslationNamespace from '@modules/miscellaneous/localization/enums/TranslationNamespace';
import { useEventId } from '@modules/monetization-shared/route/useEventId';
import { useUniverseId } from '@modules/monetization-shared/route/useUniverseId';
import PageTitle from '@modules/monetization-shared/title';
import { useUniversePermissions } from '@modules/react-query/groups/resolvedPermissionsQueries';
import EventStatusBadge from '../common/EventStatusBadge';
import { EXPECTED_PRICE_TEST_DURATION_DAYS } from '../constants/durations';
import { PriceExperimentTitleAction } from '../experiment-details/components/PriceExperimentTitleAction';
import { MILLISECONDS_PER_DAY } from '../overview/constants';
import { useGetManagedPricingEvent } from '../queries/useGetManagedPricingEvent';
import type { ManagedPricingEvent } from '../types';

const EVENT_TYPE_TITLE_KEYS = {
  PriceTest: 'Label.PriceTest',
} satisfies Record<ManagedPricingEvent['eventType'], `Label.${string}`>;

function formatDate(date: Date, locale: Locale | null): string {
  return date.toLocaleDateString(locale ?? undefined, {
    month: 'numeric',
    day: 'numeric',
    year: 'numeric',
  });
}

function getDisplayedEndTime(event: ManagedPricingEvent, startTime: Date): Date | null {
  if (event.status === 'Cancelled' || event.status === 'Rescheduled') {
    return null;
  }

  // The backend doesn't set an end time until the event completes
  if (event.status === 'Upcoming' || event.status === 'Active') {
    return (
      event.endTime ??
      new Date(startTime.getTime() + EXPECTED_PRICE_TEST_DURATION_DAYS * MILLISECONDS_PER_DAY)
    );
  }

  return event.endTime;
}

function formatEventDateRange(event: ManagedPricingEvent, locale: Locale | null) {
  const { startTime } = event;
  if (startTime === null) {
    return null;
  }

  const endTime = getDisplayedEndTime(event, startTime);
  return endTime
    ? `${formatDate(startTime, locale)} - ${formatDate(endTime, locale)}`
    : formatDate(startTime, locale);
}

/**
 * Title for the Managed Pricing Event Details page
 * Note this is dynamic based on the event type and status
 */
function ManagedPricingEventDetailsPageTitle() {
  const { translate } = useTranslationWithNamespace(TranslationNamespace.ManagedPricing);
  const { locale } = useLocalization();
  const { universeId } = useUniverseId();
  const { eventId } = useEventId();

  const { data: permissions } = useUniversePermissions(universeId);
  const { data: event } = useGetManagedPricingEvent({ universeId, eventId });

  const hasPermission = permissions?.canMonetize === true || permissions?.canViewAnalytics === true;
  if (!hasPermission || !event || !universeId || !eventId) {
    // Note: this is the title component, which will not be rendered under certain conditions
    return null;
  }

  const dateRangeLabel = formatEventDateRange(event, locale);

  return (
    <PageTitle
      title={
        <div className='flex wrap items-center gap-medium medium:gap-xlarge'>
          <h1 className='text-heading-large text-no-wrap margin-none'>
            {translate(EVENT_TYPE_TITLE_KEYS[event.eventType])}
          </h1>
          <span className='flex gap-medium medium:gap-xlarge'>
            <EventStatusBadge status={event.status} />
            {dateRangeLabel && <Badge variant='Neutral' label={dateRangeLabel} />}
          </span>
        </div>
      }
      actions={
        event.eventType === 'PriceTest' ? (
          <PriceExperimentTitleAction
            universeId={universeId}
            event={event}
            disabled={!permissions?.canMonetize}
            className='width-full medium:width-fit'
          />
        ) : undefined
      }
      className='wrap'
    />
  );
}

export default withTranslation(memo(ManagedPricingEventDetailsPageTitle), [
  TranslationNamespace.ManagedPricing,
]);
