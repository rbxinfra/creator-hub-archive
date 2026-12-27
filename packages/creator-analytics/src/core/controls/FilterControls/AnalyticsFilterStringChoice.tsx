import React, { type ReactElement, type ReactNode, useCallback, useMemo } from 'react';
import { Tooltip, TooltipTrigger } from '@rbx/foundation-ui';
import { FoundationLikeMultiSelect } from '../FoundationLikeMultiSelect/FoundationLikeMultiSelect';
import {
  Menu,
  MenuItem,
  MenuSection,
} from '../FoundationLikeMultiSelect/FoundationLikeMultiSelectMenu';
import type { TDropdownSize } from '../FoundationLikeMultiSelect/FoundationLikeShared';
import { useControlTranslation } from '../useControlTranslation';

export const CoreBlankHandlingType = {
  Value: 0,
  Option: 1,
} as const;

export type CoreBlankHandlingType =
  (typeof CoreBlankHandlingType)[keyof typeof CoreBlankHandlingType];

export type CoreBlankHandlingConfig<T extends string> =
  | {
      readonly type: typeof CoreBlankHandlingType.Value;
      readonly value: string;
    }
  | {
      readonly type: typeof CoreBlankHandlingType.Option;
      readonly option: T;
    };

export type AnalyticsFilterStringChoiceSize = TDropdownSize;

export type AnalyticsFilterStringChoiceProps<T extends string> = {
  readonly label?: string;
  readonly ariaLabel?: string;
  readonly isLoading?: boolean;
  readonly multiple?: boolean;
  readonly selectedOptions: readonly T[];
  readonly formatOption: 'literal' | ((option: T) => string);
  readonly options: readonly T[];
  readonly onChange: (newValue: T[]) => void;
  readonly blankHandling?: CoreBlankHandlingConfig<T>;
  readonly helperText?: string;
  /** Renders the trigger stroke and `helperText` in the alert color. */
  readonly hasError?: boolean;
  readonly size?: AnalyticsFilterStringChoiceSize;
  readonly tooltipOnDisabled?: ReactNode;
  readonly renderDisabledTooltip?: (control: ReactElement, tooltip: ReactNode) => ReactElement;
  readonly className?: string;
  readonly maxSelectedOptions?: number;
  readonly pinnedOptions?: readonly T[];
  readonly truncateValue?: boolean;
  /**
   * When an option's formatted label ends with ` (<optionValue>)` (e.g. a Place
   * rendered as `My Game (1234567890)`), render the trailing id on a muted
   * second line in the menu and keep only the name as the row title. This keeps
   * the disambiguating id fully visible instead of truncating it to fit the
   * fixed-width dropdown. No-op for options whose label doesn't carry the id.
   */
  readonly showOptionIdAsDescription?: boolean;
};

const BLANK_TOKEN = '_$_EMPTY_$_';
const NO_PINNED_OPTIONS = [] as const;

export function AnalyticsFilterStringChoice<T extends string>({
  label,
  ariaLabel,
  multiple,
  selectedOptions,
  isLoading,
  options: optionsGiven,
  formatOption: formatOptionGiven,
  onChange: onChangeGiven,
  blankHandling,
  helperText,
  hasError,
  size = 'Medium',
  tooltipOnDisabled,
  renderDisabledTooltip,
  className,
  maxSelectedOptions,
  pinnedOptions: pinnedOptionsGiven,
  truncateValue,
  showOptionIdAsDescription,
}: AnalyticsFilterStringChoiceProps<T>): ReactElement {
  const { translate } = useControlTranslation();
  const pinnedOptions = pinnedOptionsGiven ?? NO_PINNED_OPTIONS;

  const formatOption = useCallback(
    (option: T): string => {
      if (formatOptionGiven === 'literal') {
        return option;
      }
      return formatOptionGiven(option);
    },
    [formatOptionGiven],
  );

  // While loading we can only surface what's already selected; once options
  // arrive we merge in any selected values that aren't part of the fetched set
  // (e.g. stale persisted selections) so they remain visible/selectable.
  const displayOptions = useMemo<T[]>(() => {
    if (isLoading) {
      return [...selectedOptions];
    }
    return [...optionsGiven, ...selectedOptions.filter((opt) => !optionsGiven.includes(opt))];
  }, [isLoading, optionsGiven, selectedOptions]);

  const isDisplayOption = useCallback(
    (candidate: string | undefined): candidate is T =>
      candidate !== undefined && displayOptions.some((opt) => opt === candidate),
    [displayOptions],
  );

  const disabled = Boolean(isLoading) || displayOptions.length === 0;

  const blankValueText = useMemo<string | undefined>(() => {
    if (!blankHandling) {
      return undefined;
    }
    switch (blankHandling.type) {
      case CoreBlankHandlingType.Value:
        return blankHandling.value;
      case CoreBlankHandlingType.Option:
        return formatOption(blankHandling.option);
      default: {
        const exhaustiveCheck: never = blankHandling;
        throw new Error(`Unhandled blankHandling type ${String(exhaustiveCheck)}`);
      }
    }
  }, [blankHandling, formatOption]);

  // The array handed to the underlying multiselect. In single-select mode we
  // keep it to a single entry (or the blank sentinel) so the check mark and
  // trigger label line up with the legacy `Select` behaviour.
  const value = useMemo<string[]>(() => {
    if (multiple) {
      return [...selectedOptions];
    }
    const [firstSelected] = selectedOptions;
    if (firstSelected !== undefined) {
      return [firstSelected];
    }
    if (blankHandling?.type === CoreBlankHandlingType.Option) {
      return [blankHandling.option];
    }
    if (blankHandling?.type === CoreBlankHandlingType.Value) {
      return [BLANK_TOKEN];
    }
    return [];
  }, [blankHandling, multiple, selectedOptions]);

  const menuItems = useMemo(() => {
    const hasReachedMaxSelectedOptions =
      multiple === true &&
      maxSelectedOptions !== undefined &&
      selectedOptions.length >= maxSelectedOptions;

    const items = displayOptions.map((option) => {
      const fullLabel = formatOption(option);
      let title = fullLabel;
      let description: string | undefined;
      if (showOptionIdAsDescription) {
        const idSuffix = ` (${option})`;
        if (fullLabel.length > idSuffix.length && fullLabel.endsWith(idSuffix)) {
          title = fullLabel.slice(0, -idSuffix.length);
          description = option;
        }
      }
      const isDisabledByMaxSelectedOptions =
        hasReachedMaxSelectedOptions && !selectedOptions.includes(option);
      const isPinned = pinnedOptions.includes(option);
      return (
        <MenuItem
          key={option}
          value={option}
          title={title}
          description={description}
          disabled={isDisabledByMaxSelectedOptions || isPinned}
        />
      );
    });

    if (!multiple && blankHandling?.type === CoreBlankHandlingType.Value) {
      return [
        <MenuItem key={BLANK_TOKEN} value={BLANK_TOKEN} title={blankHandling.value} />,
        ...items,
      ];
    }
    return items;
  }, [
    blankHandling,
    displayOptions,
    formatOption,
    maxSelectedOptions,
    multiple,
    pinnedOptions,
    selectedOptions,
    showOptionIdAsDescription,
  ]);

  const formatValue = useCallback(
    (selected: string[]): string => {
      if (multiple) {
        if (!selectedOptions.length) {
          return blankValueText ?? '';
        }
        return selectedOptions.map((option) => formatOption(option)).join(', ');
      }
      const [first] = selected;
      if (!selectedOptions.length || first === BLANK_TOKEN || !isDisplayOption(first)) {
        return blankValueText ?? '';
      }
      return formatOption(first);
    },
    [blankValueText, formatOption, isDisplayOption, multiple, selectedOptions],
  );

  const onValueChange = useCallback(
    (next: string[]) => {
      if (multiple) {
        const narrowedNext = next.filter(isDisplayOption);
        const nextWithPinnedOptions: T[] = [
          ...narrowedNext,
          ...pinnedOptions.filter((option) => !narrowedNext.includes(option)),
        ];
        if (maxSelectedOptions !== undefined && nextWithPinnedOptions.length > maxSelectedOptions) {
          return;
        }
        onChangeGiven(nextWithPinnedOptions);
        return;
      }
      // Single-select: the multiselect reports a toggled set, so derive the
      // newly added entry. Selecting the already-active row is a no-op.
      const added = next.find((v) => !value.includes(v));
      if (added === undefined) {
        return;
      }
      if (added === BLANK_TOKEN) {
        onChangeGiven([]);
        return;
      }
      if (isDisplayOption(added)) {
        onChangeGiven([added]);
      }
    },
    [isDisplayOption, maxSelectedOptions, multiple, onChangeGiven, pinnedOptions, value],
  );

  const hasValue = multiple ? Boolean(blankValueText) || selectedOptions.length > 0 : undefined;

  const control = (
    <FoundationLikeMultiSelect
      className={className}
      label={label}
      ariaLabel={
        label
          ? undefined
          : (ariaLabel ??
            translate({ key: 'Action.FilterBy', namespace: 'CreatorDashboard.Analytics' }))
      }
      size={size}
      placeholder={label ?? ''}
      value={value}
      onValueChange={onValueChange}
      formatValue={formatValue}
      truncateValue={truncateValue}
      hasValue={hasValue}
      hint={helperText}
      hasError={hasError}
      isDisabled={disabled}>
      <Menu>
        <MenuSection>{menuItems}</MenuSection>
      </Menu>
    </FoundationLikeMultiSelect>
  );

  if (disabled && tooltipOnDisabled) {
    if (renderDisabledTooltip) {
      return renderDisabledTooltip(control, tooltipOnDisabled);
    }
    return (
      <Tooltip position='top-center' title={tooltipOnDisabled}>
        <TooltipTrigger asChild>
          <div className='width-full'>{control}</div>
        </TooltipTrigger>
      </Tooltip>
    );
  }

  return control;
}

export default AnalyticsFilterStringChoice;
