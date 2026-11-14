import { useCallback, useMemo, useState, type FunctionComponent } from 'react';
import { Autocomplete, AutocompleteOption } from '@rbx/foundation-ui';
import { useTranslation } from '@rbx/intl';
import useTranslationWrapper from '@modules/analytics-translations/useTranslationWrapper';
import { translationKey } from '@modules/analytics-translations/wrapperFunctions';
import { TranslationNamespace } from '@modules/miscellaneous/localization';

interface ServerRegionSectionProps {
  label: string;
  options: string[];
  value: string[];
  onChange: (value: string[]) => void;
}

const ServerRegionSection: FunctionComponent<ServerRegionSectionProps> = ({
  label,
  options,
  value,
  onChange,
}) => {
  const { translate, tPendingTranslation } = useTranslationWrapper(useTranslation());
  const [search, setSearch] = useState('');
  const visibleOptions = useMemo(() => {
    const query = search.trim().toLocaleLowerCase();
    return query ? options.filter((option) => option.toLocaleLowerCase().includes(query)) : options;
  }, [options, search]);
  const removeLabel = useCallback(
    (region: string) =>
      tPendingTranslation(
        'Remove {region}',
        'Accessible action to remove a selected server region from the filter. {region} is the region code.',
        translationKey(
          'ServerListTable.Filter.ServerRegion.Remove',
          TranslationNamespace.ServerManagement,
        ),
        { region },
        { fallbackToEnglishWhenMissing: true },
      ),
    [tPendingTranslation],
  );
  const searchPlaceholder = tPendingTranslation(
    'Search regions',
    'Placeholder for the searchable server region filter.',
    translationKey(
      'ServerListTable.Filter.ServerRegion.Search',
      TranslationNamespace.ServerManagement,
    ),
    undefined,
    { fallbackToEnglishWhenMissing: true },
  );
  const noMatches = tPendingTranslation(
    'No matching regions',
    'Message shown when no server regions match the filter search.',
    translationKey(
      'ServerListTable.Filter.ServerRegion.NoMatches',
      TranslationNamespace.ServerManagement,
    ),
    undefined,
    { fallbackToEnglishWhenMissing: true },
  );

  return (
    <Autocomplete
      size='Medium'
      label={label}
      multiple
      value={value}
      inputValue={search}
      onInputValueChange={setSearch}
      onValueChange={(next) => {
        onChange(next);
        setSearch('');
      }}
      onOpenChange={(open) => {
        if (!open) {
          setSearch('');
        }
      }}
      placeholder={searchPlaceholder}
      isDisabled={options.length === 0}
      helperText={
        options.length === 0
          ? translate(
              translationKey(
                'ServerListTable.Filter.Dropdown.NoValues',
                TranslationNamespace.ServerManagement,
              ),
            )
          : undefined
      }
      emptyState={noMatches}
      removeLabel={removeLabel}>
      {visibleOptions.map((region) => (
        <AutocompleteOption key={region} value={region} title={region} />
      ))}
    </Autocomplete>
  );
};

export default ServerRegionSection;
