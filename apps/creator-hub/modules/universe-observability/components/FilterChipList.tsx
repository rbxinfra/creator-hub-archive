import FilterChip from '@modules/charts-generic/components/FilterChip';

export type FilterChipItem<TKey extends string = string> = {
  readonly key: TKey;
  readonly label: string;
};

export type FilterChipListProps<TKey extends string> = {
  readonly chips: readonly FilterChipItem<TKey>[];
  readonly onDelete: (key: TKey) => void;
};

const FilterChipList = <TKey extends string>({ chips, onDelete }: FilterChipListProps<TKey>) => {
  if (chips.length === 0) {
    return null;
  }

  return (
    <div className='flex wrap gap-small'>
      {chips.map((chip) => (
        <FilterChip
          key={chip.key}
          label={chip.label}
          onDelete={() => {
            onDelete(chip.key);
          }}
        />
      ))}
    </div>
  );
};

export default FilterChipList;
