import type { FunctionComponent } from 'react';
import { useCallback, useMemo, useState } from 'react';
import { SearchCreatorType, SearchSortParameter, Surface } from '@rbx/client-universes-api/v1';
import { SortOrder } from '@rbx/core';
import { Autocomplete, AutocompleteOption } from '@rbx/foundation-ui';
import { useTranslation } from '@rbx/intl';
import { useAuthentication } from '@modules/authentication/providers';
import type { TExperience } from '@modules/home/providers/ExperienceProvider';
import { useDebouncedFunction } from '@modules/miscellaneous/hooks/useDebouncedFunction';
import { useCurrentGroup } from '@modules/providers/groups/GroupsProvider';
import useSearchUniverses from '@modules/react-query/universes/useSearchUniverses';
import { SearchDebounceMilliseconds } from '../constants/shareLinkConstants';

const SEARCH_PAGE_SIZE = 25;

export interface DebouncedExperienceSearchProps {
  value?: TExperience;
  onSelect: (value?: TExperience) => void;
  textFieldLabel?: string;
  isDisabled?: boolean;
  textPlaceholder?: string;
  debounceTimeValue?: number;
  required?: boolean;
}

const DebouncedExperienceSearch: FunctionComponent<DebouncedExperienceSearchProps> = ({
  value,
  onSelect,
  textFieldLabel,
  isDisabled = false,
  textPlaceholder,
  debounceTimeValue = SearchDebounceMilliseconds,
  required = false,
}) => {
  const { translate } = useTranslation();
  const { user } = useAuthentication();
  const currentGroup = useCurrentGroup();
  const isGroup = (currentGroup?.id ?? 0) !== 0;
  const creatorTargetId = isGroup ? currentGroup?.id : user?.id;

  // Undefined while not searching, so the field shows the picked experience.
  const [searchText, setSearchText] = useState<string>();
  const [isTouched, setIsTouched] = useState(false);
  const [searchString, setSearchString] = useState('');
  const [setSearchStringDebounced, cancelSearchStringDebounced] = useDebouncedFunction(
    setSearchString,
    debounceTimeValue,
  );

  const {
    data: searchResults,
    isFetching,
    isError,
  } = useSearchUniverses({
    search: searchString,
    creatorType: isGroup ? SearchCreatorType.Group : SearchCreatorType.User,
    creatorTargetId,
    isArchived: false,
    sortOrder: SortOrder.Desc,
    sortParam: SearchSortParameter.LastUpdated,
    surface: Surface.CreatorHubShareLinks,
    pageSize: SEARCH_PAGE_SIZE,
  });

  const experiences = useMemo(
    () =>
      (searchResults?.data ?? []).flatMap((result): TExperience[] =>
        result.id === undefined
          ? []
          : [
              {
                id: result.id,
                name: result.name ?? undefined,
                description: result.description ?? undefined,
                creatorType: result.creatorType ?? undefined,
                creatorTargetId: result.creatorTargetId ?? undefined,
                rootPlaceId: result.rootPlaceId ?? undefined,
              },
            ],
      ),
    [searchResults],
  );

  const selectedText = value ? (value.name ?? String(value.id)) : '';

  // Editing the picked experience's text means it's no longer the pick.
  const onInputValueChange = useCallback(
    (text: string) => {
      setSearchText(text);
      setSearchStringDebounced(text.trim());
      if (value && text !== selectedText) {
        onSelect(undefined);
      }
    },
    [onSelect, selectedText, setSearchStringDebounced, value],
  );

  const endSearch = useCallback(() => {
    cancelSearchStringDebounced();
    setSearchText(undefined);
    setSearchString('');
  }, [cancelSearchStringDebounced]);

  const onBlur = useCallback(() => setIsTouched(true), []);

  const onValueChange = useCallback(
    (selected?: string) => {
      const experience = experiences.find((option) => String(option.id) === selected);
      // Picking also sets the input to the option's value, which isn't a search.
      endSearch();
      onSelect(experience);
    },
    [endSearch, experiences, onSelect],
  );

  let error: string | undefined;
  if (isError) {
    error = translate('Error.SearchingExperiences');
  } else if (required && isTouched && !value) {
    error = translate('Error.ChooseExperience');
  }

  let emptyState = translate('Label.NoExperiencesFound');
  if (isError) {
    emptyState = translate('Error.SearchingExperiences');
  } else if (isFetching) {
    emptyState = translate('Label.Loading');
  }

  return (
    <Autocomplete
      size='Large'
      label={textFieldLabel}
      placeholder={textPlaceholder}
      aria-label={textFieldLabel ?? textPlaceholder}
      isRequired={required}
      isDisabled={isDisabled}
      leadingIconName='icon-regular-magnifying-glass'
      id='experience-search'
      value={value ? String(value.id) : ''}
      inputValue={searchText ?? selectedText}
      onInputValueChange={onInputValueChange}
      onBlur={onBlur}
      onValueChange={onValueChange}
      error={error}
      emptyState={emptyState}>
      {experiences.map((experience) => (
        <AutocompleteOption
          key={experience.id}
          value={String(experience.id)}
          title={experience.name ?? String(experience.id)}
        />
      ))}
    </Autocomplete>
  );
};

export default DebouncedExperienceSearch;
