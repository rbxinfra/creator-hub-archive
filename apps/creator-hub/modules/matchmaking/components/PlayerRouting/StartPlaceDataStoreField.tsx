import type { FC, Ref } from 'react';
import { useCallback, useState } from 'react';
import { Autocomplete, AutocompleteOption } from '@rbx/foundation-ui';
import { useTranslation } from '@rbx/intl';
import useTranslationWrapper from '@modules/analytics-translations/useTranslationWrapper';
import { translationKey } from '@modules/analytics-translations/wrapperFunctions';
import { useDebouncedFunction } from '@modules/miscellaneous/hooks/useDebouncedFunction';
import TranslationNamespace from '@modules/miscellaneous/localization/enums/TranslationNamespace';
import { useDataStoreNamesQuery } from '../../hooks/useDataStoreNamesQuery';

export const SEARCH_DEBOUNCE_MILLISECONDS = 300;

export type StartPlaceDataStoreFieldProps = {
  ref?: Ref<HTMLInputElement>;
  universeId: number;
  value: string;
  defaultSearchText?: string;
  onChange: (dataStoreName: string) => void;
  onBlur: () => void;
  label: string;
  helperText: string;
  error?: string;
  isDisabled: boolean;
};

const StartPlaceDataStoreField: FC<StartPlaceDataStoreFieldProps> = ({
  ref,
  universeId,
  value,
  defaultSearchText,
  onChange,
  onBlur,
  label,
  helperText,
  error,
  isDisabled,
}) => {
  const { translate, tPendingTranslation } = useTranslationWrapper(useTranslation());
  // Undefined while not searching, so the field shows the chosen data store.
  const [searchText, setSearchText] = useState(defaultSearchText);
  const [prefix, setPrefix] = useState(defaultSearchText?.trim() ?? '');
  const [setPrefixDebounced, cancelPrefixDebounced] = useDebouncedFunction(
    setPrefix,
    SEARCH_DEBOUNCE_MILLISECONDS,
  );
  const {
    data: dataStoreNames = [],
    isFetching,
    isError,
  } = useDataStoreNamesQuery(universeId, prefix);

  // Editing the chosen name's text means it's no longer chosen.
  const onInputValueChange = useCallback(
    (text: string) => {
      setSearchText(text);
      setPrefixDebounced(text.trim());
      if (value && text !== value) {
        onChange('');
      }
    },
    [onChange, setPrefixDebounced, value],
  );

  const onValueChange = useCallback(
    (dataStoreName?: string) => {
      // Choosing also sets the input to the name, which isn't a search.
      cancelPrefixDebounced();
      setSearchText(undefined);
      setPrefix('');
      onChange(dataStoreName ?? '');
    },
    [cancelPrefixDebounced, onChange],
  );

  let emptyState = translate(translationKey('Label.NoDataStore', TranslationNamespace.Matchmaking));
  if (isFetching) {
    emptyState = translate(translationKey('Label.Loading', TranslationNamespace.Creations));
  } else if (isError) {
    emptyState = tPendingTranslation(
      "Couldn't load data stores. Try again.",
      "Shown in the data store dropdown of the Player Routing setup form when searching the experience's data stores fails",
      translationKey('Error.StartPlaceDataStoreSearch', TranslationNamespace.Matchmaking),
      undefined,
      { fallbackToEnglishWhenMissing: true },
    );
  }

  return (
    <Autocomplete
      ref={ref}
      id='start-place-data-store-name'
      size='Large'
      label={label}
      isRequired
      isDisabled={isDisabled}
      leadingIconName='icon-regular-magnifying-glass'
      value={value}
      inputValue={searchText ?? value}
      onInputValueChange={onInputValueChange}
      onValueChange={onValueChange}
      onBlur={onBlur}
      hasError={!!error}
      error={error}
      helperText={helperText}
      emptyState={emptyState}>
      {dataStoreNames.map((dataStoreName) => (
        <AutocompleteOption key={dataStoreName} value={dataStoreName} title={dataStoreName} />
      ))}
    </Autocomplete>
  );
};

export default StartPlaceDataStoreField;
