import type { FC } from 'react';
import { useCallback } from 'react';
import { useTranslation } from '@rbx/intl';
import useTranslationWrapper from '@modules/analytics-translations/useTranslationWrapper';
import { translationKey } from '@modules/analytics-translations/wrapperFunctions';
import { FoundationLikeMultiSelect } from '@modules/charts-generic/components/FoundationLikeMultiSelect/FoundationLikeMultiSelect';
import {
  Menu as MultiSelectMenu,
  MenuItem as MultiSelectMenuItem,
} from '@modules/charts-generic/components/FoundationLikeMultiSelect/FoundationLikeMultiSelectMenu';
import { TranslationNamespace } from '@modules/miscellaneous/localization';
import { isValidEnumValue } from '@modules/miscellaneous/utils/enumUtils';
import useAntiCheatOperatingSystemLabels from '../hooks/useAntiCheatOperatingSystemLabels';
import useFormatList from '../hooks/useFormatList';
import type { AntiCheatImpactDateRange } from '../impact/antiCheatImpactDateRange';
import {
  ANTI_CHEAT_OPERATING_SYSTEMS,
  AVAILABLE_ANTI_CHEAT_OPERATING_SYSTEMS,
  AntiCheatOperatingSystem,
  normalizeAntiCheatOperatingSystems,
} from '../impact/antiCheatImpactOperatingSystem';
import AntiCheatDateRangeSelect from './AntiCheatDateRangeSelect';

const isAntiCheatOperatingSystem = (value: string): value is AntiCheatOperatingSystem =>
  isValidEnumValue(AntiCheatOperatingSystem, value);

type AntiCheatImpactFiltersProps = {
  dateRange: AntiCheatImpactDateRange;
  onDateRangeChange: (dateRange: AntiCheatImpactDateRange) => void;
  /** The OS filter. Empty means every OS. */
  operatingSystems: readonly AntiCheatOperatingSystem[];
  onOperatingSystemsChange: (operatingSystems: AntiCheatOperatingSystem[]) => void;
};

/**
 * Controls for the trust level breakdown: a date range dropdown and an operating system
 * multi-select. Operating systems without device trust yet are listed as coming soon, and at least
 * one operating system always stays selected.
 */
const AntiCheatImpactFilters: FC<AntiCheatImpactFiltersProps> = ({
  dateRange,
  onDateRangeChange,
  operatingSystems,
  onOperatingSystemsChange,
}) => {
  const { tPendingTranslation } = useTranslationWrapper(useTranslation());
  const operatingSystemLabels = useAntiCheatOperatingSystemLabels();
  const formatList = useFormatList();

  const operatingSystemLabel = tPendingTranslation(
    'Operating system',
    'Label for the dropdown that filters the anti-cheat trust level breakdown by operating system.',
    translationKey('Heading.ImpactFiltersDevice', TranslationNamespace.AntiCheat),
  );
  const comingSoonHint = tPendingTranslation(
    'Coming soon',
    'Hint under an operating system the anti-cheat impact estimate can’t be filtered by yet, because device trust isn’t checked on it yet.',
    translationKey('Label.ComingSoon', TranslationNamespace.AntiCheat),
  );

  const formatOperatingSystems = useCallback(
    (selected: string[]) =>
      formatList(
        normalizeAntiCheatOperatingSystems(selected.filter(isAntiCheatOperatingSystem)).map(
          (operatingSystem) => operatingSystemLabels[operatingSystem],
        ),
      ),
    [formatList, operatingSystemLabels],
  );

  const handleOperatingSystemsChange = useCallback(
    (selected: string[]) => {
      const next = normalizeAntiCheatOperatingSystems(selected.filter(isAntiCheatOperatingSystem));
      // Keep at least one operating system selected, so the breakdown never filters to nothing.
      if (next.length > 0) {
        onOperatingSystemsChange(next);
      }
    },
    [onOperatingSystemsChange],
  );

  return (
    <div className='gap-medium flex wrap items-end'>
      <AntiCheatDateRangeSelect value={dateRange} onChange={onDateRangeChange} />
      <FoundationLikeMultiSelect
        className='width-[200px] shrink-0'
        label={operatingSystemLabel}
        size='Medium'
        placeholder={operatingSystemLabel}
        value={[...operatingSystems]}
        formatValue={formatOperatingSystems}
        onValueChange={handleOperatingSystemsChange}>
        <MultiSelectMenu>
          {ANTI_CHEAT_OPERATING_SYSTEMS.map((operatingSystem) => {
            const isAvailable = AVAILABLE_ANTI_CHEAT_OPERATING_SYSTEMS.has(operatingSystem);
            return (
              <MultiSelectMenuItem
                key={operatingSystem}
                value={operatingSystem}
                title={operatingSystemLabels[operatingSystem]}
                description={isAvailable ? undefined : comingSoonHint}
                disabled={!isAvailable}
              />
            );
          })}
        </MultiSelectMenu>
      </FoundationLikeMultiSelect>
    </div>
  );
};

export default AntiCheatImpactFilters;
