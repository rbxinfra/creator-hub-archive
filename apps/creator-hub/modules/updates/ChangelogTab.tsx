import type { ChangeEvent, FunctionComponent } from 'react';
import React, { useCallback, useMemo, useState } from 'react';
import { captureException } from '@sentry/nextjs';
import {
  Chip,
  Icon,
  IconButton,
  Menu,
  MenuItem,
  Popover,
  PopoverContent,
  PopoverTrigger,
  ProgressCircle,
  SearchInput,
} from '@rbx/foundation-ui';
import { Locale, withTranslation, useLocalization, useTranslation } from '@rbx/intl';
import { Typography } from '@rbx/ui';
import type { CreatorUpdatesChangelogPost } from '@modules/clients/creatorUpdatesApi';
import { TranslationNamespace } from '@modules/miscellaneous/localization';
import localeNameMapping from '@modules/miscellaneous/localization/constants/localeNameMapping';
import ChangelogPost from './ChangelogPost';
import useChangelogTabStyles from './ChangelogTab.styles';
import { CHANGELOG_MORE_TAG_OPTIONS, normalizeChangelogTag } from './ChangelogTags';
import { captureUpdatesPageEvent, EUpdatesPageSection } from './eventUtils';
import { useChangelogPosts } from './hooks/useChangelogPosts';

const EMPTY_ANNOUNCEMENTS: CreatorUpdatesChangelogPost[] = [];
const DEFAULT_CHANGELOG_LANG = 'en_us';
const SUPPORTED_CHANGELOG_LANGS = new Set([
  DEFAULT_CHANGELOG_LANG,
  'es_es',
  'pt_br',
  'vi_vn',
  'fr_fr',
  'ko_kr',
  'de_de',
  'ja_jp',
  'it_it',
  'zh_cn',
  'zh_tw',
]);

const getChangelogLang = (locale: Locale | null | undefined) => {
  const lang = localeNameMapping[locale ?? Locale.English];
  return SUPPORTED_CHANGELOG_LANGS.has(lang) ? lang : DEFAULT_CHANGELOG_LANG;
};

const getAnnouncementDateLabel = (announcement: CreatorUpdatesChangelogPost) =>
  new Date(announcement.createdAt).toLocaleDateString('en-US', {
    month: 'long',
    day: 'numeric',
  });

type SearchMatcher =
  | { status: 'idle' | 'loading' | 'error' }
  | {
      status: 'ready';
      createPredicate: typeof import('./changelogSearch').createChangelogSearchPredicate;
    };

const ChangelogTab: FunctionComponent = () => {
  const { classes, cx } = useChangelogTabStyles();
  const { translate, translateWithNamespace } = useTranslation();
  const { locale } = useLocalization();
  const changelogLang = getChangelogLang(locale);
  const pinnedLabel = translate('Label.Pinned');
  const tagFilterOptions = useMemo(
    () => [{ label: translate('Label.All'), value: 'all' }, ...CHANGELOG_MORE_TAG_OPTIONS],
    [translate],
  );
  const [selectedFilter, setSelectedFilter] = useState('all');
  const postsQuery = useChangelogPosts({
    lang: changelogLang,
    tag: selectedFilter,
  });
  const pinnedAnnouncements =
    postsQuery.data?.pinnedPosts ?? (postsQuery.isError ? EMPTY_ANNOUNCEMENTS : null);
  const announcements = postsQuery.data?.posts ?? (postsQuery.isError ? EMPTY_ANNOUNCEMENTS : null);
  const [isFilterOpen, setIsFilterOpen] = useState(false);
  const [searchInput, setSearchInput] = useState('');
  const [searchQuery, setSearchQuery] = useState('');
  const [searchMatcher, setSearchMatcher] = useState<SearchMatcher>({ status: 'idle' });
  const matchesSearch = useMemo(
    () =>
      searchQuery && searchMatcher.status === 'ready'
        ? searchMatcher.createPredicate(searchQuery)
        : undefined,
    [searchMatcher, searchQuery],
  );
  const isSearchLoading = Boolean(searchQuery) && searchMatcher.status === 'loading';
  const hasSearchError = Boolean(searchQuery) && searchMatcher.status === 'error';

  const handleSearchInputChange = useCallback((event: ChangeEvent<HTMLInputElement>) => {
    const { value } = event.currentTarget;
    setSearchInput(value);
    if (!value.trim()) {
      setSearchQuery('');
    }
  }, []);

  const handleSearch = useCallback(() => {
    const query = searchInput.trim();
    if (!query) {
      setSearchQuery('');
      return;
    }

    captureUpdatesPageEvent('clickSearch', EUpdatesPageSection.ChangelogSearch, {
      query,
    });
    setSearchInput(query);
    setSearchQuery(query.toLowerCase());
    if (searchMatcher.status === 'ready' || searchMatcher.status === 'loading') {
      return;
    }

    setSearchMatcher({ status: 'loading' });
    void import('./changelogSearch').then(
      ({ createChangelogSearchPredicate }) => {
        setSearchMatcher({ status: 'ready', createPredicate: createChangelogSearchPredicate });
      },
      (error: unknown) => {
        captureException(error);
        setSearchMatcher({ status: 'error' });
      },
    );
  }, [searchInput, searchMatcher.status]);

  const filteredPinnedAnnouncements = useMemo(() => {
    if (!pinnedAnnouncements) {
      return [];
    }

    const tagFiltered =
      selectedFilter === 'all'
        ? pinnedAnnouncements
        : pinnedAnnouncements.filter((announcement) =>
            announcement.tags.some((tag) => normalizeChangelogTag(tag) === selectedFilter),
          );

    return matchesSearch ? tagFiltered.filter(matchesSearch) : tagFiltered;
  }, [matchesSearch, pinnedAnnouncements, selectedFilter]);

  const pinnedAnnouncementIds = useMemo(
    () => new Set((pinnedAnnouncements ?? []).map((announcement) => announcement.id)),
    [pinnedAnnouncements],
  );

  const filteredAnnouncements = useMemo(() => {
    if (!announcements) {
      return [];
    }

    const unpinnedAnnouncements = announcements.filter(
      (announcement) => !pinnedAnnouncementIds.has(announcement.id),
    );

    return matchesSearch ? unpinnedAnnouncements.filter(matchesSearch) : unpinnedAnnouncements;
  }, [announcements, matchesSearch, pinnedAnnouncementIds]);

  const filterLabel =
    tagFilterOptions.find((opt) => opt.value === selectedFilter)?.label ?? translate('Label.All');

  const groupedByDate = useMemo(() => {
    const groups: Map<string, CreatorUpdatesChangelogPost[]> = new Map();
    filteredAnnouncements.forEach((announcement) => {
      const dateKey = getAnnouncementDateLabel(announcement);
      if (!groups.has(dateKey)) {
        groups.set(dateKey, []);
      }
      groups.get(dateKey)?.push(announcement);
    });
    return groups;
  }, [filteredAnnouncements]);

  return (
    <div className={classes.container}>
      {/* Filters Section */}
      <div className={classes.filtersSection}>
        <div className={classes.filterDropdownWrapper}>
          <Popover open={isFilterOpen} onOpenChange={setIsFilterOpen}>
            <PopoverTrigger asChild>
              <Chip
                variant='Standard'
                size='Medium'
                text={filterLabel}
                isChecked={isFilterOpen}
                trailingIconName='icon-filled-chevron-large-down'
                onCheckedChange={setIsFilterOpen}
              />
            </PopoverTrigger>
            <PopoverContent side='bottom' align='start' ariaLabel={filterLabel}>
              <Menu size='XSmall' className='[min-width:118px] [width:max-content]'>
                {tagFilterOptions.map((option) => {
                  const isActive = option.value === selectedFilter;
                  return (
                    <MenuItem
                      key={option.value}
                      value={option.value}
                      title={option.label}
                      isChecked={isActive}
                      onSelect={() => {
                        captureUpdatesPageEvent(
                          'clickFilter',
                          EUpdatesPageSection.ChangelogFilters,
                          {
                            filter: option.value,
                          },
                        );
                        setSelectedFilter(option.value);
                        setIsFilterOpen(false);
                      }}
                    />
                  );
                })}
              </Menu>
            </PopoverContent>
          </Popover>
        </div>
        <SearchInput
          size='Small'
          shape='Pill'
          aria-label={translate('Label.SearchUpdates')}
          placeholder={translate('Label.SearchUpdates')}
          className={classes.searchContainer}
          leadingIconNode={
            <IconButton
              type='button'
              variant='Utility'
              size='XSmall'
              icon='icon-regular-magnifying-glass'
              onClick={() => {
                handleSearch();
              }}
              ariaLabel={translate('Label.SearchUpdates')}
            />
          }
          trailingIconNode={
            isSearchLoading ? (
              <ProgressCircle
                ariaLabel={translateWithNamespace(TranslationNamespace.Creations, 'Label.Loading')}
                size='Small'
                variant='Indeterminate'
              />
            ) : undefined
          }
          error={
            hasSearchError
              ? translateWithNamespace(TranslationNamespace.Error, 'Heading.GenericError')
              : undefined
          }
          value={searchInput}
          onChange={handleSearchInputChange}
          onKeyDown={(event) => {
            if (event.key === 'Enter') {
              handleSearch();
            }
          }}
        />
      </div>

      {/* Timeline */}
      <div className={classes.timeline} aria-busy={isSearchLoading}>
        {(() => {
          let globalPosition = 0;
          const renderPostRow = ({
            post,
            postIndex,
            date,
            isPinned,
          }: {
            post: CreatorUpdatesChangelogPost;
            postIndex: number;
            date: string;
            isPinned: boolean;
          }) => {
            const position = globalPosition;
            globalPosition += 1;
            return (
              <div key={post.id} className={classes.postRow}>
                <div className={classes.dateCell}>
                  {isPinned ? (
                    <div className={classes.pinnedDate}>
                      <Typography variant='smallLabel1' classes={{ root: classes.pinnedLabelText }}>
                        {pinnedLabel}
                      </Typography>
                      <Typography variant='smallLabel1' classes={{ root: classes.dateText }}>
                        {date}
                      </Typography>
                    </div>
                  ) : postIndex === 0 ? (
                    <Typography variant='largeLabel1' classes={{ root: classes.dateText }}>
                      {date}
                    </Typography>
                  ) : (
                    <span className={classes.dateSpacer} />
                  )}
                </div>
                <div className={classes.timelineIndicator}>
                  <Icon
                    name={isPinned ? 'icon-filled-pin' : 'icon-regular-ps-circle'}
                    size='Medium'
                    className={isPinned ? classes.pinnedTimelineIcon : classes.timelineDot}
                  />
                  <div className={classes.timelineLineBottom} />
                </div>
                <div className={classes.postContentWrapper}>
                  <ChangelogPost announcement={post} position={position} />
                </div>
              </div>
            );
          };

          const pinnedSections = filteredPinnedAnnouncements.map((post) => {
            const date = getAnnouncementDateLabel(post);
            return (
              <div key={`pinned-${post.id}`} className={classes.postsColumn}>
                <div className={classes.mobileDateRow}>
                  <div className={cx(classes.mobileDateContentWrapper, classes.mobilePinnedDate)}>
                    <Typography
                      variant='smallLabel1'
                      classes={{ root: classes.pinnedLabelText }}
                      component='div'>
                      {pinnedLabel}
                    </Typography>
                    <Typography variant='smallLabel1' classes={{ root: classes.dateText }}>
                      {date}
                    </Typography>
                  </div>
                </div>
                {renderPostRow({
                  post,
                  postIndex: 0,
                  date,
                  isPinned: true,
                })}
              </div>
            );
          });

          const dateSections = Array.from(groupedByDate.entries()).map(([date, posts]) => (
            <div key={date} className={classes.postsColumn}>
              {/* Mobile: date on its own row */}
              <div className={classes.mobileDateRow}>
                <Typography
                  variant='largeLabel1'
                  classes={{
                    root: cx(classes.mobileDateContentWrapper, classes.mobileDateInColumn),
                  }}
                  component='div'>
                  {date}
                </Typography>
              </div>
              {posts.map((post, postIndex) =>
                renderPostRow({ post, postIndex, date, isPinned: false }),
              )}
            </div>
          ));
          return [...pinnedSections, ...dateSections];
        })()}
      </div>
    </div>
  );
};

export default withTranslation(ChangelogTab, [
  TranslationNamespace.Home,
  TranslationNamespace.Creations,
  TranslationNamespace.Error,
]);
