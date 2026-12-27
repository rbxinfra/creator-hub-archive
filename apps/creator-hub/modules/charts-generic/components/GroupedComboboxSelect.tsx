import type { FC } from 'react';
import React, { useCallback, useMemo } from 'react';
import { Divider, Tooltip, TooltipTrigger } from '@rbx/foundation-ui';
import type { TTextInputSize } from '@rbx/foundation-ui';
import ComboboxTypeahead, {
  ComboboxTypeaheadCheckSpacer,
  ComboboxTypeaheadOption,
} from './ComboboxTypeahead';

export type GroupedComboboxOption = {
  value: string;
  /** Full label. Shown in the closed field and matched by search. */
  label: string;
  disabled?: boolean;
  /** Disabled reason. Shown on hover and exposed to assistive tech on the option. */
  tooltip?: string;
  /**
   * Second line in the menu. When `label` ends with ` (${detail})`, the menu
   * title is the label with that suffix removed.
   */
  detail?: string;
};

const menuTitle = (option: GroupedComboboxOption): string => {
  if (!option.detail) {
    return option.label;
  }
  const suffix = ` (${option.detail})`;
  return option.label.endsWith(suffix) ? option.label.slice(0, -suffix.length) : option.label;
};

export type GroupedComboboxGroup = {
  /** Stable key for the group (used for React keys and header dedupe). */
  id: string;
  /** Already-translated section header. */
  label: string;
  options: GroupedComboboxOption[];
};

export type GroupedComboboxSelectProps = {
  groups: readonly GroupedComboboxGroup[];
  value: string | null;
  onChange: (value: string) => void;
  placeholder: string;
  label?: string;
  className?: string;
  isRequired?: boolean;
  disabled?: boolean;
  hasError?: boolean;
  error?: string;
  size?: TTextInputSize;
  /** Show the section header above each group. Defaults to true. */
  showGroupLabels?: boolean;
};

const filterGroups = (
  groups: readonly GroupedComboboxGroup[],
  query: string,
): GroupedComboboxGroup[] => {
  if (!query) {
    return [...groups];
  }
  const lowerQuery = query.toLowerCase();
  return groups
    .map((group) => {
      const groupMatches = group.label.toLowerCase().includes(lowerQuery);
      return {
        ...group,
        options: groupMatches
          ? group.options
          : group.options.filter((option) => option.label.toLowerCase().includes(lowerQuery)),
      };
    })
    .filter((group) => group.options.length > 0);
};

/**
 * A searchable single-select combobox whose options are rendered in labeled
 * sections: a sticky caption per group and a divider between groups. Built on
 * {@link ComboboxTypeahead}. The caption is sticky against the top edge of the
 * menu and paints across the full row, so a row from the previous group cannot
 * show above it. It uses the menu surface and, once a value is selected, reserves
 * the same leading check column as {@link ComboboxTypeaheadOption} so the caption
 * lines up with the option labels.
 *
 * Callers pass already-translated group headers and option labels.
 */
const GroupedComboboxSelect: FC<GroupedComboboxSelectProps> = ({
  groups,
  value,
  onChange,
  placeholder,
  label,
  className,
  isRequired,
  disabled,
  hasError,
  error,
  size = 'Large',
  showGroupLabels = true,
}) => {
  const selectedLabel = useMemo(() => {
    if (value === null) {
      return '';
    }
    for (const group of groups) {
      const match = group.options.find((option) => option.value === value);
      if (match) {
        return match.label;
      }
    }
    return '';
  }, [groups, value]);

  const handleSelect = useCallback(
    (optionValue: string, close: () => void) => {
      onChange(optionValue);
      close();
    },
    [onChange],
  );

  const hasOptions = groups.some((group) => group.options.length > 0);

  return (
    <ComboboxTypeahead
      className={className}
      label={label}
      placeholder={placeholder}
      selectedLabel={selectedLabel}
      hasResults={hasOptions}
      isRequired={isRequired}
      disabled={disabled}
      hasError={hasError}
      error={error}
      size={size}
      listboxInset='flushTop'>
      {({ searchText, close }) => {
        const filtered = filterGroups(groups, searchText);
        return filtered.map((group, idx) => (
          <React.Fragment key={group.id}>
            {showGroupLabels && idx > 0 && (
              <Divider variant='Standard' className='[margin-block:var(--padding-small)]' />
            )}
            <div>
              {showGroupLabels && (
                <div
                  role='none'
                  className='sticky top-[0px] [z-index:1] width-full bg-surface-200 padding-x-small padding-top-small padding-bottom-xsmall'>
                  <div className='flex items-center padding-y-xsmall text-caption-medium content-default'>
                    <ComboboxTypeaheadCheckSpacer />
                    <span>{group.label}</span>
                  </div>
                </div>
              )}
              {group.options.map((option) => {
                const optionNode = (
                  <ComboboxTypeaheadOption
                    label={menuTitle(option)}
                    detail={option.detail}
                    isSelected={value === option.value}
                    disabled={option.disabled}
                    description={option.disabled ? option.tooltip : undefined}
                    onClick={() => handleSelect(option.value, close)}
                  />
                );
                const optionRow = <div className='padding-x-small'>{optionNode}</div>;
                if (!option.disabled || !option.tooltip) {
                  return <React.Fragment key={option.value}>{optionRow}</React.Fragment>;
                }
                return (
                  <Tooltip key={option.value} title={option.tooltip} position='top-start'>
                    <TooltipTrigger asChild>
                      <span className='block'>{optionRow}</span>
                    </TooltipTrigger>
                  </Tooltip>
                );
              })}
            </div>
          </React.Fragment>
        ));
      }}
    </ComboboxTypeahead>
  );
};

export default GroupedComboboxSelect;
