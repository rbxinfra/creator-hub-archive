import type { Locale } from '@rbx/intl';

/** Formats a moment modified timestamp as "Wed, Jun 3, 4:24PM". */
export const formatMomentModifiedAt = (isoDate: string, locale: Locale): string => {
  const date = new Date(isoDate);
  const time = date.getTime();
  if (Number.isNaN(time) || time === 0) {
    return '';
  }

  const timeZone = Intl.DateTimeFormat().resolvedOptions().timeZone;
  const parts = new Intl.DateTimeFormat(locale.toString(), {
    weekday: 'short',
    month: 'short',
    day: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
    hour12: true,
    timeZone,
  }).formatToParts(date);

  const getPart = (type: Intl.DateTimeFormatPartTypes): string =>
    parts.find((part) => part.type === type)?.value ?? '';

  const dayPeriod = getPart('dayPeriod').toUpperCase();

  return `${getPart('weekday')}, ${getPart('month')} ${getPart('day')}, ${getPart('hour')}:${getPart('minute')}${dayPeriod}`;
};
