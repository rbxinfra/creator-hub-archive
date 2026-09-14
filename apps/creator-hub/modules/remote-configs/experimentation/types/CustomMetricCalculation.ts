/**
 * The computation a custom metric performs on its selected event source.
 *
 * TEMPORARY enum: the custom-metrics calculations will fold into `RAQIV2Metric`
 * once the two unify, but they are kept as a separate local enum for now. Only
 * the Phase 1 / Alpha **P0** calculations are modelled here — the P1
 * calculations (custom counts, currency penetration / transaction counts,
 * ending wallet balance, etc.) are intentionally omitted until they're built.
 *
 * Each value belongs to exactly one category (see `CALCULATIONS_BY_CATEGORY` in
 * `customMetricOptions`). Formulae, for reference:
 * - Economy net/source/sink deltas are summed economy amounts (by flow type)
 *   over enrolled users.
 * - Custom value calculations are summed custom-event values over the enrolled
 *   users who logged the event (or all enrolled users), and penetration is the
 *   share of enrolled users who logged the event at least once.
 * - Funnel conversions are the per-user and per-instance completion rates of the
 *   selected funnel up to the chosen step (there is no separate cumulative
 *   conversion — it's the two: user % and session %).
 */
export enum CustomMetricCalculation {
  // --- Custom event ---
  // sum of custom event values ÷ enrolled users who logged 1+ of the event
  AverageCustomValue = 'AverageCustomValue',
  // sum of custom event values ÷ all enrolled users
  AverageCustomValueAllUsers = 'AverageCustomValueAllUsers',
  // enrolled users who logged 1+ of the event ÷ all enrolled users
  CustomPenetration = 'CustomPenetration',

  // --- Economy ---
  // (sum of 'Source' amounts − sum of 'Sink' amounts) ÷ all enrolled users
  AverageNetCurrencyDelta = 'AverageNetCurrencyDelta',
  // sum of 'Source' amounts ÷ all enrolled users
  AverageCurrencySourceDelta = 'AverageCurrencySourceDelta',
  // sum of 'Sink' amounts ÷ all enrolled users
  AverageCurrencySinkDelta = 'AverageCurrencySinkDelta',

  // --- Funnel ---
  // user %: unique users reaching the chosen step ÷ unique users who logged any step
  PerUserFunnelConversion = 'PerUserFunnelConversion',
  // unique funnel sessions reaching the threshold step ÷ sessions logging any step
  PerInstanceFunnelConversion = 'PerInstanceFunnelConversion',
}

// NOTE: the auto-generated metric name uses a SHORT, localized label per
// calculation (e.g. "Avg", "Net avg", "Funnel session conversion") rather than
// the full dropdown label. Those short labels are `calculationShortLabel` in
// `useCustomMetricDrawerLabels` and are fed into `buildAutoMetricName`
// (see `customMetricDraft.ts`) so the generated name is localized to the
// creator's locale, matching the auto-naming spec.
