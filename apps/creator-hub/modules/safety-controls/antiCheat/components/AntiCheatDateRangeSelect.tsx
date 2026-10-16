import type { FC } from 'react';
import { useCallback, useMemo } from 'react';
import { RAQIV2DateRangeType } from '@rbx/creator-hub-analytics-config';
import { Dropdown, Icon, Menu, MenuItem } from '@rbx/foundation-ui';
import { useTranslation } from '@rbx/intl';
import useTranslationWrapper from '@modules/analytics-translations/useTranslationWrapper';
import { translationKey } from '@modules/analytics-translations/wrapperFunctions';
import dateRangeStrings from '@modules/charts-generic/constants/dateRangeStrings';
import { TranslationNamespace } from '@modules/miscellaneous/localization';
import {
  ANTI_CHEAT_IMPACT_DATE_RANGES,
  AntiCheatImpactDateRange,
} from '../impact/antiCheatImpactDateRange';

const DATE_RANGE_TYPES: Record<AntiCheatImpactDateRange, RAQIV2DateRangeType> = {
  [AntiCheatImpactDateRange.Last7Days]: RAQIV2DateRangeType.Last7Days,
  [AntiCheatImpactDateRange.Last28Days]: RAQIV2DateRangeType.Last28Days,
};

const DATE_RANGE_VALUES: ReadonlySet<string> = new Set(ANTI_CHEAT_IMPACT_DATE_RANGES);

const isAntiCheatImpactDateRange = (value: string): value is AntiCheatImpactDateRange =>
  DATE_RANGE_VALUES.has(value);

type AntiCheatDateRangeSelectProps = {
  value: AntiCheatImpactDateRange;
  onChange: (dateRange: AntiCheatImpactDateRange) => void;
};

/** Date range for the trust level breakdown, reusing the analytics date range labels. */
const AntiCheatDateRangeSelect: FC<AntiCheatDateRangeSelectProps> = ({ value, onChange }) => {
  const { translate } = useTranslationWrapper(useTranslation());

  const labels = useMemo(
    () =>
      ANTI_CHEAT_IMPACT_DATE_RANGES.map((dateRange) => ({
        dateRange,
        label: translate(dateRangeStrings[DATE_RANGE_TYPES[dateRange]]),
      })),
    [translate],
  );

  const handleValueChange = useCallback(
    (nextValue: string) => {
      if (isAntiCheatImpactDateRange(nextValue)) {
        onChange(nextValue);
      }
    },
    [onChange],
  );

  return (
    <Dropdown
      className='width-[200px] shrink-0'
      size='Medium'
      label={translate(translationKey('Label.DateRange', TranslationNamespace.Analytics))}
      placeholder={translate(dateRangeStrings[DATE_RANGE_TYPES[value]])}
      value={value}
      onValueChange={handleValueChange}>
      <Menu>
        {labels.map(({ dateRange, label }) => (
          <MenuItem
            key={dateRange}
            value={dateRange}
            title={label}
            trailing={
              dateRange === value ? <Icon name='icon-filled-check' size='Medium' /> : undefined
            }
          />
        ))}
      </Menu>
    </Dropdown>
  );
};

export default AntiCheatDateRangeSelect;
