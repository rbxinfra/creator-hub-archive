/**
 * Earliest license start calendar day: local midnight representing UTC today plus `leadDays`
 * calendar days.
 *
 * `ip-licensing-service` enforces `startTime >= DateTime.UtcNow.Date.AddDays(minLeadDays)` and
 * `useApplyToLicenseMutation` sends the picked calendar day as `00:00:00.000Z`. Anchoring the
 * floor on UTC calendar today prevents west-of-UTC browsers (after 00:00 UTC) from offering a
 * local day that is one day before the server's UTC floor. Returning a local-midnight `Date`
 * keeps Foundation's `DateTimePicker` and `toLocaleDateString` aligned on that exact calendar day.
 */
export default function getEarliestSelectableLicenseStartMidnight(
  leadDays: number,
  fromDate: Date = new Date(),
): Date {
  const utcShifted = new Date(
    Date.UTC(fromDate.getUTCFullYear(), fromDate.getUTCMonth(), fromDate.getUTCDate() + leadDays),
  );
  return new Date(utcShifted.getUTCFullYear(), utcShifted.getUTCMonth(), utcShifted.getUTCDate());
}
