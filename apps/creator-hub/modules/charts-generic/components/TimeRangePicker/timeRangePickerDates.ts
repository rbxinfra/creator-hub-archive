const MILLISECONDS_PER_MINUTE = 60_000;

const CUSTOM_DATE_FORMAT_OPTIONS: Intl.DateTimeFormatOptions = {
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
  hour: '2-digit',
  minute: '2-digit',
  timeZone: 'UTC',
};

// The date adapter operates in local time, but the control reads and writes UTC.
// Feed the picker a date whose local fields equal the stored instant's UTC fields,
// and convert back on change. State always stores the true UTC instant.
export const toPickerDate = (date: Date | null | undefined): Date | null => {
  if (!date) {
    return null;
  }
  return new Date(date.getTime() + date.getTimezoneOffset() * MILLISECONDS_PER_MINUTE);
};

export const fromPickerDate = (date: Date | null): Date | null => {
  if (!date) {
    return null;
  }
  return new Date(date.getTime() - date.getTimezoneOffset() * MILLISECONDS_PER_MINUTE);
};

export const formatUtcDateTime = (date: Date, locale: string): string =>
  new Intl.DateTimeFormat(locale, CUSTOM_DATE_FORMAT_OPTIONS).format(date);
