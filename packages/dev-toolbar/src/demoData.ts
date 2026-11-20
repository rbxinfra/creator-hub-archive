import type { Vitals } from './vitals';

// Placeholders, labelled as demo in the toolbar, until each value has a real source.
export const demoData = {
  priority: 'P0',
  vitals: { lcp: 5.4, ttfb: 0.95, pageSettled: 3.1 } satisfies Vitals,
  visits: '48.2k',
  bundle: '742 KB',
  experiments: 2,
};
