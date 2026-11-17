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
import {
  ANTI_CHEAT_TRUST_LEVELS,
  AntiCheatTrustLevel,
  mapTrustLevels,
} from '../antiCheatTrustLevels';
import useAntiCheatTrustLevelLabels from '../hooks/useAntiCheatTrustLevelLabels';
import useFormatList from '../hooks/useFormatList';

/** Whether each trust level is included in the breakdown. */
export type IncludedTrustLevels = Record<AntiCheatTrustLevel, boolean>;

type AntiCheatTrustLevelSelectProps = {
  value: IncludedTrustLevels;
  /** Called with the new selection and the levels whose inclusion changed. */
  onChange: (value: IncludedTrustLevels, changedLevels: AntiCheatTrustLevel[]) => void;
};

const isAntiCheatTrustLevel = (value: string): value is AntiCheatTrustLevel =>
  isValidEnumValue(AntiCheatTrustLevel, value);

/**
 * Multi-select of the trust levels the breakdown includes. At least one level always stays
 * selected, so the chart never filters to nothing.
 */
const AntiCheatTrustLevelSelect: FC<AntiCheatTrustLevelSelectProps> = ({ value, onChange }) => {
  const { tPendingTranslation } = useTranslationWrapper(useTranslation());
  const labels = useAntiCheatTrustLevelLabels();
  const formatList = useFormatList();

  const label = tPendingTranslation(
    'Trust level breakdowns',
    'Label for the dropdown where creators choose which device trust levels the anti-cheat breakdown chart includes.',
    translationKey('Heading.TrustLevelsToBlock', TranslationNamespace.AntiCheat),
  );

  const selected = ANTI_CHEAT_TRUST_LEVELS.filter((level) => value[level]);

  const formatValue = useCallback(
    (levels: string[]) =>
      formatList(
        ANTI_CHEAT_TRUST_LEVELS.filter((level) => levels.includes(level)).map(
          (level) => labels[level].name,
        ),
      ),
    [formatList, labels],
  );

  const handleValueChange = useCallback(
    (levels: string[]) => {
      const next = new Set(levels.filter(isAntiCheatTrustLevel));
      if (next.size === 0) {
        return;
      }
      const nextValue = mapTrustLevels((level) => next.has(level));
      const changedLevels = ANTI_CHEAT_TRUST_LEVELS.filter(
        (level) => nextValue[level] !== value[level],
      );
      onChange(nextValue, changedLevels);
    },
    [onChange, value],
  );

  return (
    <FoundationLikeMultiSelect
      className='width-[220px]'
      label={label}
      size='Medium'
      placeholder={label}
      value={selected}
      formatValue={formatValue}
      onValueChange={handleValueChange}>
      <MultiSelectMenu>
        {ANTI_CHEAT_TRUST_LEVELS.map((level) => (
          <MultiSelectMenuItem key={level} value={level} title={labels[level].name} />
        ))}
      </MultiSelectMenu>
    </FoundationLikeMultiSelect>
  );
};

export default AntiCheatTrustLevelSelect;
