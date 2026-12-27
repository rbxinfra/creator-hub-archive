import type { PagePriority } from './types';

// Neutral ranks below every band: it lights no bar segment and loses the dock to any measured metric.
export const statusRank = { neutral: -1, success: 0, warning: 1, alert: 2 } as const;

export const statusIndicatorColors = {
  neutral: 'Neutral',
  success: 'Success',
  warning: 'Warning',
  alert: 'Alert',
} as const;

export const statusContentClasses = {
  neutral: 'content-emphasis',
  success: 'content-system-success',
  warning: 'content-system-warning',
  alert: 'content-system-alert',
} as const;

export const priorityBadgeVariants: Readonly<
  Record<PagePriority, 'Alert' | 'Warning' | 'Neutral'>
> = {
  P0: 'Alert',
  P1: 'Warning',
  P2: 'Neutral',
};

// Host catalogs use `{name}` placeholders so counts are never baked into translated strings.
export function formatLabel(label: string, values: Readonly<Record<string, string | number>>) {
  return label.replaceAll(/\{(\w+)\}/g, (match, key: string) => {
    if (!(key in values)) {
      return match;
    }
    const value = values[key];
    return typeof value === 'number' ? value.toLocaleString() : value;
  });
}
