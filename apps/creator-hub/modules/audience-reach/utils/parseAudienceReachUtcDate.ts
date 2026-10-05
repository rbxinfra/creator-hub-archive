/**
 * Core-content sends HEP `updatedAt` as a UTC date-time without `Z`/offset.
 * `new Date(...)` treats that as local, and the openapi-generator client does the same.
 */
export const parseAudienceReachUtcDate = (
  value: Date | string | null | undefined,
): Date | undefined => {
  if (value == null) {
    return undefined;
  }

  if (typeof value === 'string') {
    const hasOffset = /(?:[zZ]|[+-]\d{2}:?\d{2})$/.test(value);
    const date = new Date(hasOffset ? value : `${value}Z`);
    return Number.isNaN(date.getTime()) ? undefined : date;
  }

  // Generator client already ran `new Date(noZString)`; local fields are the UTC wall clock.
  const date = new Date(
    Date.UTC(
      value.getFullYear(),
      value.getMonth(),
      value.getDate(),
      value.getHours(),
      value.getMinutes(),
      value.getSeconds(),
      value.getMilliseconds(),
    ),
  );
  return Number.isNaN(date.getTime()) ? undefined : date;
};
