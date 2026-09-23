import React, { useState } from 'react';
import {
  AgreementCandidateIndexSortBy,
  AgreementCandidateIndexSortDirection,
} from '@rbx/client-content-licensing-api/v1';
import { useTranslation } from '@rbx/intl';
import { Chip, ExpandMoreIcon, Menu, MenuItem, Typography } from '@rbx/ui';
import useTranslationWrapper from '@modules/analytics-translations/useTranslationWrapper';
import { translationKey } from '@modules/analytics-translations/wrapperFunctions';
import { TranslationNamespace } from '@modules/miscellaneous/localization';

export interface CollectibleMatchesSort {
  sortBy: AgreementCandidateIndexSortBy;
  sortDirection: AgreementCandidateIndexSortDirection;
}

interface SortOption extends CollectibleMatchesSort {
  key:
    | 'favorite'
    | 'priceAscending'
    | 'priceDescending'
    | 'dateMatchedDescending'
    | 'dateMatchedAscending';
}

const SORT_OPTIONS: readonly SortOption[] = [
  {
    key: 'favorite',
    sortBy: AgreementCandidateIndexSortBy.FavoriteCount,
    sortDirection: AgreementCandidateIndexSortDirection.Desc,
  },
  {
    key: 'priceAscending',
    sortBy: AgreementCandidateIndexSortBy.Price,
    sortDirection: AgreementCandidateIndexSortDirection.Asc,
  },
  {
    key: 'priceDescending',
    sortBy: AgreementCandidateIndexSortBy.Price,
    sortDirection: AgreementCandidateIndexSortDirection.Desc,
  },
  {
    key: 'dateMatchedDescending',
    sortBy: AgreementCandidateIndexSortBy.DiscoveredAt,
    sortDirection: AgreementCandidateIndexSortDirection.Desc,
  },
  {
    key: 'dateMatchedAscending',
    sortBy: AgreementCandidateIndexSortBy.DiscoveredAt,
    sortDirection: AgreementCandidateIndexSortDirection.Asc,
  },
];

interface CollectibleMatchesSortChipProps {
  value?: CollectibleMatchesSort;
  onChange: (value: CollectibleMatchesSort) => void;
}

const CollectibleMatchesSortChip = ({ value, onChange }: CollectibleMatchesSortChipProps) => {
  const translation = useTranslation();
  const { tPendingTranslation } = useTranslationWrapper(translation);
  const [anchorEl, setAnchorEl] = useState<HTMLElement>();
  const sortLabel = tPendingTranslation(
    'Sort',
    'Label for sorting Avatar Marketplace matches',
    translationKey('Label.Sort', TranslationNamespace.AgreementsManager),
  );
  const getOptionLabel = (key: SortOption['key']): string => {
    switch (key) {
      case 'favorite':
        return tPendingTranslation(
          'Most favorited',
          'Sort Avatar Marketplace matches by most favorited',
          translationKey('Label.SortMostFavorited', TranslationNamespace.AgreementsManager),
        );
      case 'priceAscending':
        return tPendingTranslation(
          'Price: Low to high',
          'Sort Avatar Marketplace matches from lowest to highest price',
          translationKey('Label.SortPriceLowToHigh', TranslationNamespace.AgreementsManager),
        );
      case 'priceDescending':
        return tPendingTranslation(
          'Price: High to low',
          'Sort Avatar Marketplace matches from highest to lowest price',
          translationKey('Label.SortPriceHighToLow', TranslationNamespace.AgreementsManager),
        );
      case 'dateMatchedDescending':
        return tPendingTranslation(
          'Date matched: Most recent',
          'Sort Avatar Marketplace matches from most recently matched to least recently matched',
          translationKey('Label.SortDateMatchedMostRecent', TranslationNamespace.AgreementsManager),
        );
      case 'dateMatchedAscending':
        return tPendingTranslation(
          'Date matched: Least recent',
          'Sort Avatar Marketplace matches from least recently matched to most recently matched',
          translationKey(
            'Label.SortDateMatchedLeastRecent',
            TranslationNamespace.AgreementsManager,
          ),
        );
    }
    const exhaustiveKey: never = key;
    return exhaustiveKey;
  };
  const selectedOption = SORT_OPTIONS.find(
    (option) => option.sortBy === value?.sortBy && option.sortDirection === value.sortDirection,
  );
  const selectedLabel = selectedOption
    ? `${sortLabel}: ${getOptionLabel(selectedOption.key)}`
    : sortLabel;

  return (
    <>
      <Chip
        label={
          <span className='flex items-center gap-xxsmall'>
            <span>{selectedLabel}</span>
            <ExpandMoreIcon />
          </span>
        }
        onClick={(event) => setAnchorEl(event.currentTarget)}
        variant='filled'
        color='secondary'
      />
      <Menu
        anchorEl={anchorEl}
        open={anchorEl !== undefined}
        onClose={() => setAnchorEl(undefined)}
        anchorOrigin={{ vertical: 'bottom', horizontal: 'left' }}
        transformOrigin={{ vertical: 'top', horizontal: 'left' }}
        MenuListProps={{ style: { minWidth: anchorEl?.offsetWidth } }}>
        {SORT_OPTIONS.map((option) => (
          <MenuItem
            key={option.key}
            dense
            selected={selectedOption?.key === option.key}
            onClick={() => {
              onChange(option);
              setAnchorEl(undefined);
            }}>
            <Typography>{getOptionLabel(option.key)}</Typography>
          </MenuItem>
        ))}
      </Menu>
    </>
  );
};

export default CollectibleMatchesSortChip;
