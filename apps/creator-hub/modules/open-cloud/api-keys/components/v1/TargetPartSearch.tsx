import { useState, useCallback, useMemo, useRef, useEffect } from 'react';
import type { V1SearchUniversesGetLimitEnum } from '@rbx/client-develop/v1';
import { SearchCreatorType, Surface } from '@rbx/client-universes-api/v1';
import { useFlag } from '@rbx/flags';
import { useTranslation } from '@rbx/intl';
import {
  Autocomplete,
  autocompleteClasses,
  CircularProgress,
  TextField,
  SearchIcon,
  InputAdornment,
} from '@rbx/ui';
import { isUniverseCreatorTargetsEnabled } from '@generated/flags/openCloud';
import useTranslationWrapper from '@modules/analytics-translations/useTranslationWrapper';
import { translationKey } from '@modules/analytics-translations/wrapperFunctions';
import { useAuthentication } from '@modules/authentication/providers';
import { getResponseFromError } from '@modules/clients/utils';
import TranslationNamespace from '@modules/miscellaneous/localization/enums/TranslationNamespace';
import { useGroups } from '@modules/providers/groups/GroupsProvider';
import type { UniverseCreatorSource } from '../../clients/targetPartApiClient';
import targetApiClient from '../../clients/targetPartApiClient';
import TargetPartNames from '../../enums/TargetPartNames';
import useScopeFormState from '../../hooks/useScopeFormState';
import type TargetPartMetadata from '../../interfaces/TargetPartMetadata';
import { toUniverseCreatorTarget } from '../../utils/creatorTargetUtils';
import {
  getTargetPartListApi,
  getLoadCount,
  getTargetPartTranslations,
} from '../../utils/targetPartConfigurationUtils';
import useTargetPartSearchStyles from './TargetPartSearch.styles';

type TargetPartWithCreatorType = Omit<TargetPartMetadata, 'id'> & {
  id?: number | string;
  /** Set on creator options (the user and their groups) */
  creatorType?: SearchCreatorType;
  /** Set on universe options */
  ownership?: SearchCreatorType;
  /** Set on universe options of the creator target */
  universeCreator?: SearchCreatorType;
};

/** Where the universe creator search continues: the current source and its next page */
interface UniverseCreatorPager {
  keyword: string;
  sources: UniverseCreatorSource[];
  index: number;
  cursor?: string;
}

interface TargetPartSearchProps {
  className?: string;
  value?: string;
  targetPartName: string;
  onChange?: (id: string) => void; // all target parts are strings
  creatorType: SearchCreatorType;
  creatorTargetId?: number;
  selectedIds?: string[];
  disabled?: boolean;
}

const TargetPartSearch = ({
  className,
  targetPartName,
  onChange,
  creatorType,
  creatorTargetId,
  // oxlint-disable-next-line react/no-object-type-as-default-prop -- pre-existing; surfaced by CI whole-file lint during clientsettings removal
  selectedIds = [],
  disabled = false,
}: TargetPartSearchProps) => {
  const [open, setOpen] = useState<boolean>(false);
  const [hasOpened, setHasOpened] = useState<boolean>(false);
  const [loading, setLoading] = useState<boolean>(false);
  const [universeOptions, setUniverseOptions] = useState<TargetPartWithCreatorType[]>([]);
  const [inputVal, setInputVal] = useState<string>('');
  const [selectedValue, setSelectedValue] = useState<TargetPartWithCreatorType | null>(null);
  const [errorText, setErrorText] = useState<string>('');
  const [hasFailedUniverseCreatorPage, setHasFailedUniverseCreatorPage] = useState<boolean>(false);
  const [initialQueryMade, setInitialQueryMade] = useState<boolean>(false);

  const [hasMoreUniverseCreators, setHasMoreUniverseCreators] = useState<boolean>(false);

  const debounceTimeoutRef = useRef<NodeJS.Timeout | null>(null);
  const universeCreatorRequestRef = useRef(0);
  const universeCreatorPagerRef = useRef<UniverseCreatorPager | null>(null);
  // The keyword of the latest search, set when it starts rather than when it finishes
  const universeCreatorKeywordRef = useRef<string | null>(null);
  const universeCreatorListedIdsRef = useRef<Set<string>>(new Set());

  const translation = useTranslation();
  const { translate } = translation;
  const { tPendingTranslation } = useTranslationWrapper(translation);
  const { setResourceCache } = useScopeFormState();
  const { user } = useAuthentication();
  const userId = user?.id;
  const { groups } = useGroups();
  const { value: isUniverseCreatorTargetsOn } = useFlag(isUniverseCreatorTargetsEnabled);
  const {
    classes: { universeCreatorListbox },
    cx,
  } = useTargetPartSearchStyles();

  const isCreatorTarget = targetPartName === TargetPartNames.Creator;
  // Creator targets search universes too, stored as `E<universeId>`. Group-owned keys only target their own group.
  const isUniverseCreatorSearch =
    isCreatorTarget &&
    creatorType === SearchCreatorType.User &&
    isUniverseCreatorTargetsOn === true;
  const isSearchEnabled = !isCreatorTarget || isUniverseCreatorSearch;

  const translationKeys = useMemo(
    () => getTargetPartTranslations(targetPartName),
    [targetPartName],
  );

  const creatorOptions = useMemo<Array<TargetPartWithCreatorType>>(() => {
    if (!isCreatorTarget) {
      return [];
    }

    const options: Array<TargetPartWithCreatorType> = [];

    // Add user option
    if (user) {
      options.push({
        id: 'U',
        name: user.name,
        creatorType: SearchCreatorType.User,
      });
    }

    // Add group options
    if (groups && groups.length > 0) {
      groups.forEach((group) => {
        options.push({
          id: `G${group.id}`,
          name: group.name,
          creatorType: SearchCreatorType.Group,
        });
      });
    }

    // Sort by creatorType so user appear first then group
    options.sort((a, b) => {
      if (a.creatorType === SearchCreatorType.User && b.creatorType === SearchCreatorType.Group) {
        return -1;
      }
      if (a.creatorType === SearchCreatorType.Group && b.creatorType === SearchCreatorType.User) {
        return 1;
      }
      return 0;
    });

    return options;
  }, [isCreatorTarget, user, groups]);

  // Filter creator options based on search input
  const filteredCreatorOptions = useMemo(() => {
    if (!isCreatorTarget) {
      return [];
    }
    if (!inputVal) {
      return creatorOptions;
    }
    const searchLower = inputVal.toLowerCase();
    return creatorOptions.filter(
      (option) =>
        option.name?.toLowerCase().includes(searchLower) ||
        String(option.id).toLowerCase().includes(searchLower),
    );
  }, [isCreatorTarget, creatorOptions, inputVal]);

  const handleClose = useCallback(() => {
    setOpen(false);
  }, []);

  const handleOpen = useCallback(() => {
    setOpen(true);
    setHasOpened(true);
  }, []);

  /**
   * Searches the universes the user can pick as a creator target, one source at a time: their own, then each of their
   * groups', then the ones shared with them. Rows append in that order, so each group heading stays contiguous and a
   * universe listed by several sources keeps its first source. With a keyword, starts a new search; without one,
   * continues the current search. Each call lists a page of new universes unless every source runs out first, and each
   * page's rows show as soon as they arrive.
   */
  const fetchUniverseCreators = useCallback(
    async (keyword?: string) => {
      universeCreatorRequestRef.current += 1;
      const requestId = universeCreatorRequestRef.current;
      const isNewSearch = keyword !== undefined || universeCreatorPagerRef.current === null;
      const pager: UniverseCreatorPager =
        !isNewSearch && universeCreatorPagerRef.current !== null
          ? { ...universeCreatorPagerRef.current }
          : {
              keyword: keyword ?? '',
              sources: [
                ...(userId === undefined
                  ? []
                  : [
                      {
                        creatorType: SearchCreatorType.User,
                        creatorTargetId: userId,
                        surface: Surface.CreatorHubOpenCloud,
                      },
                    ]),
                ...(groups ?? []).map((group) => ({
                  creatorType: SearchCreatorType.Group,
                  creatorTargetId: group.id,
                  surface: Surface.CreatorHubOpenCloud,
                })),
                // Without a surface, the shared search checks edit permission; `CreatorHubOpenCloud` checks a group
                // permission, which matches no universe shared with the user
                ...(userId === undefined
                  ? []
                  : [{ creatorType: SearchCreatorType.Team, creatorTargetId: userId }]),
              ],
              index: 0,
            };
      const limit = getLoadCount(TargetPartNames.Universe);
      setLoading(true);

      if (isNewSearch) {
        universeCreatorKeywordRef.current = pager.keyword;
        universeCreatorListedIdsRef.current = new Set();
      }
      const listedIds = universeCreatorListedIdsRef.current;
      // A new search replaces the previous rows with its first update
      let shouldReplaceRows = isNewSearch;
      const showRows = (rows: TargetPartWithCreatorType[]) => {
        const shouldReplace = shouldReplaceRows;
        shouldReplaceRows = false;
        setUniverseOptions((previous) => (shouldReplace ? rows : [...previous, ...rows]));
      };

      let newRowCount = 0;
      let hasFailedPage = false;
      const nextSource = () => {
        pager.index += 1;
        pager.cursor = undefined;
      };
      while (pager.index < pager.sources.length && newRowCount < limit) {
        const source = pager.sources[pager.index];
        try {
          const page = await targetApiClient.searchUniversesByCreator(
            source,
            pager.keyword,
            limit,
            pager.cursor,
          );
          if (requestId !== universeCreatorRequestRef.current) {
            return;
          }
          const rows: TargetPartWithCreatorType[] = [];
          (page.data ?? []).forEach(({ id, name }) => {
            if (id === undefined) {
              return;
            }
            const creatorTarget = toUniverseCreatorTarget(id);
            if (!listedIds.has(creatorTarget)) {
              listedIds.add(creatorTarget);
              rows.push({ id: creatorTarget, name, universeCreator: source.creatorType });
            }
          });
          newRowCount += rows.length;
          if (rows.length > 0) {
            showRows(rows);
          }
          // An empty page, or a next page index that doesn't move forward, would never finish the source
          const isSourceDone =
            page.nextPageCursor === undefined ||
            Number(page.nextPageCursor) <= Number(pager.cursor ?? 0) ||
            (page.data ?? []).length === 0;
          if (isSourceDone) {
            nextSource();
          } else {
            pager.cursor = page.nextPageCursor;
          }
        } catch {
          if (requestId !== universeCreatorRequestRef.current) {
            return;
          }
          // Skip a source that fails so the others still list
          hasFailedPage = true;
          nextSource();
        }
      }

      universeCreatorPagerRef.current = pager;
      if (shouldReplaceRows) {
        showRows([]);
      }
      setHasMoreUniverseCreators(pager.index < pager.sources.length);
      // With a failed page, an empty result may be incomplete rather than a real miss
      setErrorText(
        hasFailedPage && isNewSearch && newRowCount === 0
          ? translate('Message.GenericSearchError')
          : '',
      );
      setHasFailedUniverseCreatorPage((hadFailedPage) =>
        isNewSearch ? hasFailedPage : hadFailedPage || hasFailedPage,
      );
      setInitialQueryMade(true);
      setLoading(false);
    },
    [groups, translate, userId],
  );

  const fetchData = useCallback(
    async (keyword?: string) => {
      // Without universe creator targets, the creator target uses a static list - no API calls needed
      if (!isSearchEnabled) {
        setLoading(false);
        setInitialQueryMade(true);
        return;
      }

      const searchTerm = keyword ?? inputVal;
      if (isUniverseCreatorSearch) {
        await fetchUniverseCreators(searchTerm);
        return;
      }
      const getTargets = getTargetPartListApi(targetPartName);

      if (getTargets) {
        const loadCount = getLoadCount(targetPartName);
        try {
          const userExperience = await getTargets({
            creatorType,
            creatorTargetId,
            queryString: searchTerm,
            // oxlint-disable-next-line typescript/no-unsafe-type-assertion -- pre-existing; surfaced by CI whole-file lint during clientsettings removal
            limit: loadCount as V1SearchUniversesGetLimitEnum,
          });

          const userExperiences: TargetPartWithCreatorType[] = (userExperience.data ?? []).map(
            (resource) => ({
              ...resource,
              ownership: creatorType,
            }),
          );

          let allExperiences: TargetPartWithCreatorType[] = userExperiences;

          // If creatorType is User, fetch from all groups
          if (creatorType === SearchCreatorType.User && groups && groups.length > 0) {
            const groupResponses = await Promise.allSettled(
              groups.map((group) =>
                getTargets({
                  creatorType: SearchCreatorType.Group,
                  creatorTargetId: group.id,
                  queryString: searchTerm,
                  // oxlint-disable-next-line typescript/no-unsafe-type-assertion -- pre-existing; surfaced by CI whole-file lint during clientsettings removal
                  limit: loadCount as V1SearchUniversesGetLimitEnum,
                }),
              ),
            );

            // Collect group resources with ownership
            const groupExperiences: TargetPartWithCreatorType[] = [];
            groupResponses.forEach((result) => {
              if (result.status === 'fulfilled' && result.value.data) {
                result.value.data.forEach((resource) => {
                  groupExperiences.push({ ...resource, ownership: SearchCreatorType.Group });
                });
              }
            });

            // Deduplicate by id, keeping user-owned when there's a conflict
            const uniqueMap = new Map<number | string, TargetPartWithCreatorType>();
            userExperiences.forEach((r) => {
              if (r.id) {
                uniqueMap.set(r.id, r);
              }
            });
            groupExperiences.forEach((r) => {
              if (r.id && !uniqueMap.has(r.id)) {
                uniqueMap.set(r.id, r);
              }
            });
            allExperiences = Array.from(uniqueMap.values());
          }

          setUniverseOptions(allExperiences);
          setErrorText('');
          if (!initialQueryMade) {
            setInitialQueryMade(true);
          }
        } catch (e) {
          const response = getResponseFromError(e);
          // oxlint-disable-next-line typescript/no-unsafe-assignment -- pre-existing; surfaced by CI whole-file lint during clientsettings removal
          const responseBody = await response?.json();
          setErrorText(
            // oxlint-disable-next-line typescript/no-unsafe-member-access, typescript/no-unsafe-argument -- pre-existing; surfaced by CI whole-file lint during clientsettings removal
            responseBody && responseBody.message
              ? // oxlint-disable-next-line typescript/no-unsafe-member-access -- pre-existing; surfaced by CI whole-file lint during clientsettings removal
                responseBody.message
              : translate(
                  translationKeys?.autoCompleteKeys?.errorKey ?? 'Message.GenericSearchError',
                ),
          );
        }
        setLoading(false);
      }
    },
    [
      isSearchEnabled,
      isUniverseCreatorSearch,
      fetchUniverseCreators,
      creatorType,
      creatorTargetId,
      translate,
      inputVal,
      initialQueryMade,
      translationKeys,
      targetPartName,
      groups,
    ],
  );

  const handleListboxScroll = useCallback(
    (event: React.UIEvent<HTMLElement>) => {
      const listbox = event.currentTarget;
      const isAtBottom = listbox.scrollTop + listbox.clientHeight >= listbox.scrollHeight - 1;
      if (isAtBottom && !loading && hasMoreUniverseCreators) {
        void fetchUniverseCreators();
      }
    },
    [fetchUniverseCreators, hasMoreUniverseCreators, loading],
  );

  const handleChange = useCallback(
    (event: React.SyntheticEvent, value: TargetPartWithCreatorType | null) => {
      if (onChange) {
        if (value && typeof value.id !== 'undefined') {
          const id = String(value.id);
          const { name } = value;

          // For creator target, use TargetPartNames.Creator for caching
          const cacheTargetPartName = isCreatorTarget ? TargetPartNames.Creator : targetPartName;
          setResourceCache(cacheTargetPartName, id, {
            name,
          });
          onChange(id);

          if (debounceTimeoutRef.current) {
            clearTimeout(debounceTimeoutRef.current);
          }

          setInputVal('');
          setSelectedValue(null);
          // The latest universe creator search, finished or in flight, already lists the rows for an empty keyword
          const isListedWithoutKeyword =
            isUniverseCreatorSearch && universeCreatorKeywordRef.current === '';
          if (isSearchEnabled && !isListedWithoutKeyword) {
            void fetchData('');
          }
        }
      }
    },
    [
      onChange,
      setResourceCache,
      targetPartName,
      isCreatorTarget,
      isSearchEnabled,
      isUniverseCreatorSearch,
      fetchData,
    ],
  );

  // The universe creator search has sources for the user and each group, so it starts over when they load or change
  const universeCreatorSourcesKey = isUniverseCreatorSearch
    ? [userId, ...(groups ?? []).map((group) => group.id)].join(',')
    : '';

  // The universe creator search sends a request per source, so it waits until the list first opens
  const canStartSearch = !isUniverseCreatorSearch || hasOpened;

  useEffect(() => {
    if (!canStartSearch) {
      return;
    }
    if (isSearchEnabled) {
      void fetchData(inputVal);
    } else {
      setInitialQueryMade(true);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps -- fetch on initial load and when the searched sources change, not on every keystroke
  }, [isSearchEnabled, universeCreatorSourcesKey, canStartSearch]);

  useEffect(
    () => () => {
      if (debounceTimeoutRef.current) {
        clearTimeout(debounceTimeoutRef.current);
      }
      // Stops an in-flight universe creator search from requesting its next page
      universeCreatorRequestRef.current += 1;
    },
    [],
  );

  const handleInputChange = useCallback(
    (event: React.SyntheticEvent, value: string) => {
      setInputVal(value);

      if (debounceTimeoutRef.current) {
        clearTimeout(debounceTimeoutRef.current);
      }

      if (isSearchEnabled) {
        debounceTimeoutRef.current = setTimeout(() => {
          void fetchData(value);
        }, 300);
      }
    },
    [fetchData, isSearchEnabled],
  );

  const noOptionsMessage = useMemo(() => {
    if (errorText !== '') {
      return errorText;
    }
    return initialQueryMade
      ? translate('Message.NoOptionsText')
      : translate('Message.UniverseSearchInstructions');
  }, [errorText, initialQueryMade, translate]);

  const isExperienceAlreadySelected = useCallback(
    (option: TargetPartWithCreatorType) => {
      return selectedIds.includes(String(option.id));
    },
    [selectedIds],
  );

  // Use creator options for creator target (followed by universes when searched), otherwise use universe options
  const options: Array<TargetPartWithCreatorType> = isCreatorTarget
    ? [...filteredCreatorOptions, ...(isUniverseCreatorSearch ? universeOptions : [])]
    : universeOptions;

  const groupsGroupLabel = tPendingTranslation(
    'Groups',
    "Section heading in the API key creator picker above the user's groups.",
    translationKey('Label.CreatorTargetGroupGroups', TranslationNamespace.OpenCloud),
  );
  const sharedUniversesGroupLabel = tPendingTranslation(
    'Shared with me',
    "Section heading in the creator picker dropdown above experiences the user collaborates on but doesn't own.",
    translationKey('Label.CreatorTargetGroupSharedUniverses', TranslationNamespace.OpenCloud),
  );

  // Group by ownership when creatorType is User and targetPartName is Universe
  const groupBy = useMemo(() => {
    const groupByOwnership = (option: TargetPartWithCreatorType) =>
      option.ownership === SearchCreatorType.Group
        ? translate('Label.GroupOwnedExperiences')
        : translate('Label.UserOwnedExperiences');
    if (isUniverseCreatorSearch) {
      return (option: TargetPartWithCreatorType) => {
        // The user row leads the list without a heading
        if (option.creatorType === SearchCreatorType.User) {
          return '';
        }
        if (option.creatorType === SearchCreatorType.Group) {
          return groupsGroupLabel;
        }
        if (option.universeCreator === SearchCreatorType.Team) {
          return sharedUniversesGroupLabel;
        }
        return groupByOwnership({
          ownership:
            option.universeCreator === SearchCreatorType.Group
              ? SearchCreatorType.Group
              : SearchCreatorType.User,
        });
      };
    }
    if (creatorType === SearchCreatorType.User && targetPartName === TargetPartNames.Universe) {
      return groupByOwnership;
    }
    return undefined;
  }, [
    creatorType,
    groupsGroupLabel,
    isUniverseCreatorSearch,
    sharedUniversesGroupLabel,
    targetPartName,
    translate,
  ]);

  const universeCreatorPartialFailureText = tPendingTranslation(
    "Some experiences couldn't load.",
    'Helper text under the API key creator picker search when some experience results failed to load but others are listed.',
    translationKey('Message.UniverseCreatorSearchIncomplete', TranslationNamespace.OpenCloud),
  );

  const creatorOwnershipHelperText = tPendingTranslation(
    "Applies to assets owned by the creators and experiences you select. Selecting yourself or a group doesn't include assets owned by its experiences.",
    'Helper text under the API key creator picker explaining that each creator or experience selected limits the key to the assets that creator or experience owns.',
    translationKey('Message.CreatorTargetOwnershipHelp', TranslationNamespace.OpenCloud),
  );

  const creatorSearchPlaceholder = isUniverseCreatorSearch
    ? tPendingTranslation(
        'Search for a creator or experience',
        "Placeholder in the API key permission's creator picker search box.",
        translationKey(
          'Message.SearchCreatorsOrUniversesPlaceholder',
          TranslationNamespace.OpenCloud,
        ),
      )
    : translate('Message.SearchCreatorsPlaceHolder');

  return (
    <div className={className}>
      <Autocomplete
        data-testid='autocomplete'
        disabled={disabled}
        value={selectedValue}
        inputValue={inputVal}
        noOptionsText={noOptionsMessage}
        loadingText={translate(
          translationKeys?.autoCompleteKeys?.loadingTextKey ?? 'Message.GenericLoadingText',
        )}
        open={open}
        onOpen={handleOpen}
        onClose={handleClose}
        options={options}
        getOptionLabel={(option: TargetPartWithCreatorType) => {
          return option.name ?? '';
        }}
        getOptionDisabled={isExperienceAlreadySelected}
        ListboxProps={
          isUniverseCreatorSearch
            ? {
                className: cx(autocompleteClasses.listbox, universeCreatorListbox),
                onScroll: handleListboxScroll,
              }
            : undefined
        }
        groupBy={groupBy}
        onChange={handleChange}
        onInputChange={handleInputChange}
        // Rows keep arriving after the field blurs, so keep the keyword they were searched with
        clearOnBlur={!isUniverseCreatorSearch}
        renderInput={(params) => (
          <TextField
            {...params}
            size='small'
            label=''
            error={errorText !== ''}
            helperText={
              isUniverseCreatorSearch && errorText === ''
                ? hasFailedUniverseCreatorPage
                  ? universeCreatorPartialFailureText
                  : creatorOwnershipHelperText
                : undefined
            }
            placeholder={
              isCreatorTarget
                ? creatorSearchPlaceholder
                : translate(
                    translationKeys?.autoCompleteKeys?.searchPlaceholder ??
                      'Message.GenericSearchPlaceholder',
                  )
            }
            InputProps={{
              ...params.InputProps,
              startAdornment: (
                <InputAdornment position='start'>
                  <SearchIcon />
                  {params.InputProps.startAdornment}
                </InputAdornment>
              ),
              endAdornment: (
                <>
                  {loading ? (
                    <output
                      aria-label={translate(
                        translationKeys?.autoCompleteKeys?.loadingTextKey ??
                          'Message.GenericLoadingText',
                      )}>
                      <CircularProgress size={20} />
                    </output>
                  ) : null}
                  {/* oxlint-disable-next-line rbx/no-unwrapped-react-text -- MUI Autocomplete's endAdornment is its popup icon button, never text */}
                  {params.InputProps.endAdornment}
                </>
              ),
            }}
          />
        )}
      />
    </div>
  );
};

export default TargetPartSearch;
