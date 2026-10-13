import { useTranslationWithNamespace } from '@rbx/intl';
import { brandPretranslatedText } from '@modules/analytics-translations/wrapperFunctions';
import GenericSummaryCard from '@modules/charts-generic/cards/summaryCards/GenericSummaryCard';
import { noDataSymbol } from '@modules/charts-generic/components/MetricValue/MetricValue';
import useLocale from '@modules/charts-generic/context/useLocale';
import { TranslationNamespace } from '@modules/miscellaneous/localization';
import { useListAllPassesForUniverse } from '@modules/passes/queries/useListAllPassesForUniverse';
import type { FreeTrialPass } from '../types';

// TODO: replace with an analytics summary card once a trials-started metric exists.
const TRIALS_STARTED_PLACEHOLDER = 0;

/** Share of passes with a free trial enabled, from 0 to 1. Null when there are no passes. */
const getPercentPassesEnabled = (passes: readonly FreeTrialPass[]): number | null => {
  if (passes.length === 0) {
    return null;
  }
  const enabledCount = passes.filter((pass) => pass.isTrialEnabled).length;
  return enabledCount / passes.length;
};

export function PercentPassesEnabledSummaryCard({ universeId }: { universeId: number }) {
  const { translate } = useTranslationWithNamespace(TranslationNamespace.ProductTrials);
  const locale = useLocale();

  // Same query as the free trials table, so the card reads from the shared cache.
  const {
    data: percentPassesEnabled,
    isLoading,
    isError,
  } = useListAllPassesForUniverse(
    { universeId, isForSale: true },
    { select: getPercentPassesEnabled },
  );

  const value =
    percentPassesEnabled == null
      ? noDataSymbol
      : new Intl.NumberFormat(locale, { style: 'percent', maximumFractionDigits: 0 }).format(
          percentPassesEnabled,
        );

  return (
    <GenericSummaryCard
      label={{
        labelText: brandPretranslatedText(translate('Label.PercentPassesEnabled')),
      }}
      value={value}
      isDataLoading={isLoading}
      isResponseFailed={isError}
      isUserForbidden={false}
    />
  );
}

export function TrialsStartedSummaryCard() {
  const { translate } = useTranslationWithNamespace(TranslationNamespace.ProductTrials);
  const locale = useLocale();

  return (
    <GenericSummaryCard
      label={{
        labelText: brandPretranslatedText(translate('Label.TrialsStarted')),
        tooltip: brandPretranslatedText(translate('Description.TrialsStarted')),
      }}
      value={new Intl.NumberFormat(locale).format(TRIALS_STARTED_PLACEHOLDER)}
      isDataLoading={false}
      isResponseFailed={false}
      isUserForbidden={false}
    />
  );
}
