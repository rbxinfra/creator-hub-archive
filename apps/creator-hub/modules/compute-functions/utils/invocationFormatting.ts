/** UTC timestamp to the second, matching the log timestamps. */
export const formatInvocationTime = (time: Date, locale: string): string =>
  time.toLocaleString(locale, {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
    second: '2-digit',
    timeZone: 'UTC',
    timeZoneName: 'short',
  });
