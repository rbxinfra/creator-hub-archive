import { useCallback } from 'react';
import {
  useOptionalAnalyticsHost,
  type AnalyticsHostContextValue,
} from '../host/AnalyticsHostProvider';
import type { PendingTranslationFormatter } from '../types/metadata';
import { normalizeIntlLocale } from '../utils/normalizeIntlLocale';
const missingTranslator: AnalyticsHostContextValue['translate'] = ({ key }) => {
  throw new Error(`Rendering ${key} requires an AnalyticsHostProvider or a control translator`);
};

export const normalizeControlLocale = (locale: string | undefined) =>
  locale === undefined ? undefined : normalizeIntlLocale(locale);

/** Configured controls can supply their app translator when rendered outside the host bridge. */
export function useControlTranslation(
  translateLabel?: AnalyticsHostContextValue['translate'],
  translatePending?: PendingTranslationFormatter,
) {
  const host = useOptionalAnalyticsHost();
  const translate = translateLabel ?? host?.translate ?? missingTranslator;
  const translateRegistered = useCallback<PendingTranslationFormatter>(
    (_english, _description, descriptor, params) => translate(descriptor, params),
    [translate],
  );
  return {
    locale: normalizeControlLocale(host?.locale),
    translate,
    tPendingTranslation: translatePending ?? host?.tPendingTranslation ?? translateRegistered,
  };
}
