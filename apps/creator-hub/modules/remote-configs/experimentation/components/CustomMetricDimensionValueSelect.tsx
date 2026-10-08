import type { FC } from 'react';
import {
  RAQIV2DateRangeType,
  RAQIV2Dimension,
  RAQIV2MetricGranularity,
} from '@rbx/creator-hub-analytics-config';
import type { TRAQIV2APIMetric } from '@rbx/creator-hub-analytics-config';
import { Dropdown, Menu, MenuItem } from '@rbx/foundation-ui';
import { useTranslation } from '@rbx/intl';
import useTranslationWrapper from '@modules/analytics-translations/useTranslationWrapper';
import { translationKey } from '@modules/analytics-translations/wrapperFunctions';
import { FoundationLikeMultiSelect } from '@modules/charts-generic/components/FoundationLikeMultiSelect/FoundationLikeMultiSelect';
import {
  Menu as MultiSelectMenu,
  MenuItem as MultiSelectMenuItem,
} from '@modules/charts-generic/components/FoundationLikeMultiSelect/FoundationLikeMultiSelectMenu';
import type { RAQIV2APIQueryFilter, RAQIV2ChartResource } from '@modules/clients/analytics';
import useRAQIV2DimensionChoiceRenderBundle from '@modules/experience-analytics-shared/hooks/useRAQIV2DimensionChoiceRenderBundle';
import type TDateRangeSelection from '@modules/experience-analytics-shared/types/DateRangeSelection';
import { DateRangeSelectionType } from '@modules/experience-analytics-shared/types/DateRangeSelection';
import { TranslationNamespace } from '@modules/miscellaneous/localization';
import { isValidFunnelTargetStep } from '../utils/customMetricDraft';

// Fixed window for the dimension-value lookup. The value list only needs to be
// broad enough to surface the experience's events/currencies/funnels the
// creator can pick from, so we use a wide, stable range instead of wiring this
// drawer to a date-range picker (matching the 90-day default the economy /
// funnel analytics pages use for their breakdowns).
const VALUE_LOOKUP_DATE_RANGE: TDateRangeSelection = {
  type: DateRangeSelectionType.Preset,
  rangeType: RAQIV2DateRangeType.Last90Days,
  granularity: RAQIV2MetricGranularity.None,
};

export type CustomMetricDimensionValueSelectProps = {
  resource: RAQIV2ChartResource;
  dimension: RAQIV2Dimension;
  contextMetrics: TRAQIV2APIMetric[];
  // Optional scoping filters forwarded to the gateway so a dependent dimension's
  // values (and display names) are narrowed by another selection — e.g. funnel
  // step values scoped to the chosen funnel.
  scopingFilter?: readonly RAQIV2APIQueryFilter[];
  // Multi-select (filter values) vs. single-select (the primary "Event type").
  multiple: boolean;
  value: string[];
  onChange: (next: string[]) => void;
  onBlur?: () => void;
  placeholder: string;
  isDisabled?: boolean;
  hasError?: boolean;
  hint?: string;
  // Optional native field label rendered above the select (with the same
  // label-to-input spacing the foundation inputs use). Used by the drawer's
  // primary-selection field so it matches the other definition fields.
  label?: string;
  // Reports the human-readable display labels for the just-selected values
  // (value → label, from the gateway's `formatOption`). The stored dimension
  // value often differs from its label (e.g. `FUNNEL_TYPE_ONBOARDING` →
  // "Onboarding"), so callers that render the value elsewhere (the drawer's
  // auto-generated metric name) can show the label instead of the raw enum.
  onValueLabelsChange?: (labelsByValue: Record<string, string>) => void;
};

/**
 * Dimension-value dropdown backed by the analytics query gateway — the same
 * source the analytics filter drawer uses. Fetches the available values for
 * `dimension` (scoped by `contextMetrics`) via
 * {@link useRAQIV2DimensionChoiceRenderBundle} and renders them as a multi- or
 * single-select. Callers must ensure a real `dimension` is passed (guard the
 * "no dimension chosen yet" state upstream) so the value-fetch hook runs
 * unconditionally, per the Rules of Hooks.
 *
 * While the lookup is in flight (including after `dimension` / `scopingFilter`
 * change) the dropdown is disabled with a loading placeholder, so values from a
 * previous request are never offered as the current ones; an empty lookup
 * likewise disables it with a placeholder saying so. A caller-disabled
 * select (e.g. awaiting the selection it is scoped by) keeps the caller's
 * placeholder.
 */
const CustomMetricDimensionValueSelect: FC<CustomMetricDimensionValueSelectProps> = ({
  resource,
  dimension,
  contextMetrics,
  scopingFilter,
  multiple,
  value,
  onChange,
  onBlur,
  placeholder,
  isDisabled = false,
  hasError = false,
  hint,
  label,
  onValueLabelsChange,
}) => {
  const { tPendingTranslation } = useTranslationWrapper(useTranslation());
  const {
    enumOptions: dimensionOptions,
    isDataLoading,
    formatOption,
  } = useRAQIV2DimensionChoiceRenderBundle(
    resource,
    dimension,
    contextMetrics,
    VALUE_LOOKUP_DATE_RANGE,
    { onlyFilterSupportedValues: true, filter: scopingFilter, refetchShouldSetLoading: true },
  );

  const enumOptions =
    dimension === RAQIV2Dimension.FunnelStep
      ? dimensionOptions.filter(isValidFunnelTargetStep)
      : dimensionOptions;
  const isChoiceDisabled = isDisabled || isDataLoading || enumOptions.length === 0;

  // The placeholder doubles as the lookup status while there is nothing to pick.
  // An existing selection still renders over it (it's only shown when empty).
  const getStatusPlaceholder = (): string => {
    if (isDisabled) {
      return placeholder;
    }
    if (isDataLoading) {
      return tPendingTranslation(
        'Loading...',
        'Placeholder of a disabled custom metric value dropdown while its available values are being fetched.',
        translationKey(
          'Message.ExperimentCreation.CustomMetricValuesLoading',
          TranslationNamespace.UniverseConfigAndExperimentation,
        ),
      );
    }
    if (enumOptions.length === 0) {
      return tPendingTranslation(
        'No values',
        'Placeholder of a disabled custom metric value dropdown when the selected dimension has no values to choose from.',
        translationKey(
          'Message.ExperimentCreation.CustomMetricValuesEmpty',
          TranslationNamespace.UniverseConfigAndExperimentation,
        ),
      );
    }
    return placeholder;
  };
  const statusPlaceholder = getStatusPlaceholder();

  // Surface the display labels for a selection so callers can render the label
  // (e.g. "Onboarding") instead of the stored value (e.g. "FUNNEL_TYPE_ONBOARDING").
  const reportLabels = (selected: string[]): void => {
    if (!onValueLabelsChange) {
      return;
    }
    onValueLabelsChange(
      Object.fromEntries(selected.map((option) => [option, String(formatOption(option))])),
    );
  };

  if (multiple) {
    const formatValue = (selected: string[]) =>
      selected.length === 0 ? '' : selected.map((option) => formatOption(option)).join(', ');

    return (
      <FoundationLikeMultiSelect
        size='Medium'
        label={label}
        placeholder={statusPlaceholder}
        value={value}
        onValueChange={(next) => {
          reportLabels(next);
          onChange(next);
        }}
        onOpenChange={(open) => {
          if (!open) {
            onBlur?.();
          }
        }}
        isDisabled={isChoiceDisabled}
        hasError={hasError}
        hint={hint}
        formatValue={formatValue}>
        <MultiSelectMenu>
          {enumOptions.map((option) => (
            <MultiSelectMenuItem key={option} value={option} title={formatOption(option)} />
          ))}
        </MultiSelectMenu>
      </FoundationLikeMultiSelect>
    );
  }

  const singleValue = value[0];
  const dropdownValue = singleValue && enumOptions.includes(singleValue) ? singleValue : undefined;

  return (
    <Dropdown
      size='Medium'
      label={label}
      placeholder={statusPlaceholder}
      value={dropdownValue}
      isDisabled={isChoiceDisabled}
      hasError={hasError}
      hint={hint}
      onOpenChange={(open) => {
        if (!open) {
          onBlur?.();
        }
      }}
      onValueChange={(next) => {
        reportLabels([next]);
        onChange([next]);
        onBlur?.();
      }}>
      <Menu>
        {enumOptions.map((option) => (
          <MenuItem key={option} value={option} title={String(formatOption(option))} />
        ))}
      </Menu>
    </Dropdown>
  );
};

export default CustomMetricDimensionValueSelect;
