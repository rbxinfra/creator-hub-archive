import type { FunctionComponent } from 'react';
import React, { useCallback, useEffect, useMemo, useState } from 'react';
import remarkGfm from 'remark-gfm';
import remarkParse from 'remark-parse';
import { unified } from 'unified';
import {
  Chip,
  Icon,
  IconButton,
  Menu,
  MenuItem,
  Popover,
  PopoverContent,
  PopoverTrigger,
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
const takeawayMarkdownParser = unified();
takeawayMarkdownParser.use(remarkParse);
takeawayMarkdownParser.use(remarkGfm);
const takeawaySearchTexts = new WeakMap<
  CreatorUpdatesChangelogPost,
  { markdown: string; text: string }
>();
const MARKDOWN_BLOCK_CONTAINERS = new Set([
  'root',
  'blockquote',
  'list',
  'listItem',
  'table',
  'tableRow',
]);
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

type MarkdownNode = {
  type: string;
  value?: string;
  identifier?: string;
  children?: readonly MarkdownNode[];
};

const getMarkdownText = (root: MarkdownNode): string => {
  const footnoteReferences = new Set<string>();
  const footnoteDefinitions = new Map<string, readonly MarkdownNode[]>();

  const readText = ({ type, value, identifier, children }: MarkdownNode): string => {
    switch (type) {
      case 'break':
        return ' ';
      case 'footnoteReference':
        if (identifier) {
          footnoteReferences.add(identifier);
        }
        return '';
      case 'footnoteDefinition':
        if (identifier && children && !footnoteDefinitions.has(identifier)) {
          footnoteDefinitions.set(identifier, children);
        }
        return '';
      default:
        return children
          ? children.map(readText).join(MARKDOWN_BLOCK_CONTAINERS.has(type) ? ' ' : '')
          : (value ?? '');
    }
  };

  const text = [readText(root)];
  // ReactMarkdown places footnotes after the body in reference order.
  for (const identifier of footnoteReferences) {
    const definition = footnoteDefinitions.get(identifier);
    if (definition) {
      text.push(definition.map(readText).join(' '));
    }
  }
  return text.join(' ');
};

const normalizeSearchWhitespace = (text: string) => text.replaceAll(/\s+/g, ' ');

const matchesSearch = (post: CreatorUpdatesChangelogPost, query: string, visibleQuery: string) => {
  const { title, keyTakeaways } = post;
  if (typeof title === 'string' && title.toLowerCase().includes(query)) {
    return true;
  }

  if (typeof keyTakeaways !== 'string') {
    return false;
  }

  if (keyTakeaways.toLowerCase().includes(query)) {
    return true;
  }

  const cached = takeawaySearchTexts.get(post);
  if (cached?.markdown === keyTakeaways) {
    return cached.text.includes(visibleQuery);
  }

  const text = normalizeSearchWhitespace(
    getMarkdownText(takeawayMarkdownParser.parse(keyTakeaways)),
  ).toLowerCase();
  takeawaySearchTexts.set(post, { markdown: keyTakeaways, text });
  return text.includes(visibleQuery);
};

const ChangelogTab: FunctionComponent = () => {
  const { classes, cx } = useChangelogTabStyles();
  const { translate } = useTranslation();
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
  const visibleSearchQuery = normalizeSearchWhitespace(searchQuery);
  useEffect(() => {
    if (!searchInput.trim()) {
      // oxlint-disable-next-line react/set-state-in-effect -- pre-existing lint exception; scoped from the removed broad suppression
      setSearchQuery('');
    }
  }, [searchInput]);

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
  }, [searchInput]);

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

    if (!searchQuery) {
      return tagFiltered;
    }

    return tagFiltered.filter((announcement) =>
      matchesSearch(announcement, searchQuery, visibleSearchQuery),
    );
  }, [pinnedAnnouncements, searchQuery, selectedFilter, visibleSearchQuery]);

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

    if (!searchQuery) {
      return unpinnedAnnouncements;
    }

    return unpinnedAnnouncements.filter((announcement) =>
      matchesSearch(announcement, searchQuery, visibleSearchQuery),
    );
  }, [announcements, pinnedAnnouncementIds, searchQuery, visibleSearchQuery]);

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
          value={searchInput}
          onChange={(event) => setSearchInput(event.target.value)}
          onKeyDown={(event) => {
            if (event.key === 'Enter') {
              handleSearch();
            }
          }}
        />
      </div>

      {/* Timeline */}
      <div className={classes.timeline}>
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

export default withTranslation(ChangelogTab, [TranslationNamespace.Home]);
