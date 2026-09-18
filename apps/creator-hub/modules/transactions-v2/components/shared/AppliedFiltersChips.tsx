import type { FC } from 'react';
import { useTranslation } from '@rbx/intl';
import useTranslationWrapper from '@modules/analytics-translations/useTranslationWrapper';
import { translationKey } from '@modules/analytics-translations/wrapperFunctions';
import { TranslationNamespace } from '@modules/miscellaneous/localization';
import DismissibleFilterChip from './DismissibleFilterChip';

export interface AppliedFilterChipItem {
  key: string;
  label: string;
  onRemove: () => void;
}

export interface AppliedFiltersChipsProps {
  chips: readonly AppliedFilterChipItem[];
}

const AppliedFiltersChips: FC<AppliedFiltersChipsProps> = ({ chips }) => {
  const { tPendingTranslation } = useTranslationWrapper(useTranslation());
  if (chips.length === 0) {
    return null;
  }

  return (
    <ul
      className='flex wrap width-full gap-small [list-style:none] margin-none padding-none'
      aria-label={tPendingTranslation(
        'Applied filters',
        'Accessible label for the list of applied transaction filters',
        translationKey('Aria.AppliedFilters', TranslationNamespace.Wallet),
      )}>
      {chips.map((chip) => (
        <li key={chip.key}>
          <DismissibleFilterChip
            text={chip.label}
            ariaLabel={tPendingTranslation(
              'Remove {filter}',
              'Accessible action to remove an applied filter; {filter} is its label',
              translationKey('Aria.RemoveFilter', TranslationNamespace.Wallet),
              { filter: chip.label },
            )}
            onRemove={chip.onRemove}
          />
        </li>
      ))}
    </ul>
  );
};

export default AppliedFiltersChips;
