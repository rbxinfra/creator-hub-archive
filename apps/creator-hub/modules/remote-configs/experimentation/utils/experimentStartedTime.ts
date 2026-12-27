// The calendar day in a time zone, as YYYY-MM-DD, to compare days across time zones.
const calendarDay = (date: Date, timeZone: string | undefined) =>
  date.toLocaleDateString('en-CA', { timeZone });

/**
 * An experiment's start time in the viewer's time zone, for the tooltip on its UTC start time. It
 * includes the date only when the viewer's day differs from the UTC day, e.g. "Feb 9, 11:44 PM"
 * rather than "11:44 PM". `timeZone` defaults to the viewer's.
 */
export const formatLocalStartedTime = (startedTime: Date, locale: string, timeZone?: string) => {
  const isSameDay = calendarDay(startedTime, timeZone) === calendarDay(startedTime, 'UTC');
  return startedTime.toLocaleString(locale, {
    ...(!isSameDay && { month: 'short', day: 'numeric' }),
    hour: 'numeric',
    minute: '2-digit',
    timeZone,
  });
};
