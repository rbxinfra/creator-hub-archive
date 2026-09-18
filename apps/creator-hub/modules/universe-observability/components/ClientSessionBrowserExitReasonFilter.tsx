import type { FC } from 'react';
import { useCallback } from 'react';
import { useTranslation } from '@rbx/intl';
import useTranslationWrapper from '@modules/analytics-translations/useTranslationWrapper';
import withNamespaceSwitchedTranslation from '@modules/analytics-translations/withNamespaceSwitchedTranslation';
import { translationKey } from '@modules/analytics-translations/wrapperFunctions';
import FilterStringChoice, {
  BlankHandlingType,
} from '@modules/charts-generic/components/FilterStringChoice';
import { TranslationNamespace } from '@modules/miscellaneous/localization';
import useClientSessionStatusLabels from '../hooks/useClientSessionStatusLabels';
import useSessionBrowserFilterLabels from '../hooks/useSessionBrowserFilterLabels';
import { ClientSessionExitReason } from '../types/ClientSessionExitReason';
import { SessionFilterFormSchema, type SessionFilters } from '../types/Filters';

const EXIT_REASON_FILTER_OPTIONS: ClientSessionExitReason[] = [
  ClientSessionExitReason.Crashed,
  ClientSessionExitReason.Ended,
  ClientSessionExitReason.Active,
];

const EMPTY_SELECTED_OPTIONS: ClientSessionExitReason[] = [];

export type ClientSessionBrowserExitReasonFilterProps = {
  readonly filters: SessionFilters;
  readonly onChange: (filters: SessionFilters) => void;
};

const ClientSessionBrowserExitReasonFilter: FC<ClientSessionBrowserExitReasonFilterProps> = ({
  filters,
  onChange,
}) => {
  const { translate } = useTranslationWrapper(useTranslation());
  const { exitReasonLabel } = useSessionBrowserFilterLabels();
  const statusLabels = useClientSessionStatusLabels();
  // Shares the date range picker's registered "All" option label.
  const allExitReasonsLabel = translate(
    translationKey('ServerDetailsPage.Logs.DateRange.All', TranslationNamespace.ServerManagement),
  );

  const formatOption = useCallback(
    (exitReason: ClientSessionExitReason) => statusLabels[exitReason],
    [statusLabels],
  );

  const handleChange = useCallback(
    (exitReasons: ClientSessionExitReason[]) => {
      onChange(SessionFilterFormSchema.parse({ ...filters, exitReasons }));
    },
    [filters, onChange],
  );

  return (
    <FilterStringChoice
      className='min-width-[220px]'
      label={exitReasonLabel}
      multiple
      truncateValue
      selectedOptions={filters.exitReasons ?? EMPTY_SELECTED_OPTIONS}
      options={EXIT_REASON_FILTER_OPTIONS}
      formatOption={formatOption}
      blankHandling={{ type: BlankHandlingType.Value, value: allExitReasonsLabel }}
      onChange={handleChange}
    />
  );
};

export default withNamespaceSwitchedTranslation(ClientSessionBrowserExitReasonFilter, [
  TranslationNamespace.ServerManagement,
]);
