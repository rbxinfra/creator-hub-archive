import type { FunctionComponent } from 'react';
import React, { useRef, useMemo, useState } from 'react';
import { useFlag } from '@rbx/flags';
import {
  IconButton,
  Pagination,
  Typography,
  ListItemButton,
  ListItemSecondaryAction,
  ListItemText,
  CheckIcon,
  ScheduleIcon,
  Grid,
  List,
} from '@rbx/ui';
import { enableSharedTranslationListComponents } from '@generated/flags/localization';
import SharedEntryList from '../../translation/components/shared/EntryList';
import { entryListPageSize } from '../constants';
import type { EntryBriefInfo } from '../types';
import useEntryListStyle from './EntryList.styles';

const getEntryPrimaryText = (entry: EntryBriefInfo) => entry.sourceText;

export interface EntryListProps {
  entries: EntryBriefInfo[];
  isUpdating: boolean;
  activeEntryKey: string | null;
  onSelect: (activeEntryKey: string) => void;
  // A value derived from the current sort/filter selection; when it changes the list resets
  // to page 1. Keyed off the selection (not `entries` identity) so unrelated re-renders don't.
  resetPageKey: string;
}

const LegacyEntryList: FunctionComponent<React.PropsWithChildren<EntryListProps>> = ({
  entries,
  isUpdating,
  activeEntryKey,
  onSelect,
  resetPageKey,
}) => {
  const {
    classes: { buttonListItem, list, text, shimmerText },
  } = useEntryListStyle();
  const currentRef = useRef<HTMLDivElement>(null);
  const [currentPage, setCurrentPage] = useState(1);

  // Reset to the first page whenever the sort/filter selection changes.
  // Adjusting state during render (instead of in an effect) is the React-recommended pattern.
  const [previousResetKey, setPreviousResetKey] = useState(resetPageKey);
  if (resetPageKey !== previousResetKey) {
    setPreviousResetKey(resetPageKey);
    setCurrentPage(1);
  }

  // calculate the total number of pages we have from the filteredEntryList
  const totalPages = useMemo(() => {
    return Math.ceil(entries?.length / entryListPageSize);
  }, [entries]);

  const currentList = useMemo(() => {
    // check list to see if the results are less than a full page
    // if so just return the entire list
    if (entries.length < entryListPageSize) {
      return entries;
    }
    // else, slice the list into pages of 20 entries each
    return entries.slice((currentPage - 1) * entryListPageSize, currentPage * entryListPageSize);
  }, [currentPage, entries]);

  const handleChangePage = (e: React.ChangeEvent<unknown>, value: number) => {
    setCurrentPage(value);
  };

  return (
    <>
      <List className={list}>
        {currentList.map((entry) => {
          return (
            <ListItemButton
              className={buttonListItem}
              ref={entry.identifier === activeEntryKey ? currentRef : null}
              key={entry.identifier}
              id={entry.identifier}
              selected={entry.identifier === activeEntryKey}
              onClick={() => onSelect(entry.identifier)}>
              <ListItemText>
                <Typography className={isUpdating ? shimmerText : text} variant='largeLabel2'>
                  {entry.sourceText}
                </Typography>
              </ListItemText>
              <ListItemSecondaryAction>
                {entry.isTranslated ? (
                  <IconButton aria-label='success' edge='end' disabled size='large'>
                    <CheckIcon fontSize='small' />
                  </IconButton>
                ) : (
                  <IconButton aria-label='pending' edge='end' disabled size='large'>
                    <ScheduleIcon fontSize='small' />
                  </IconButton>
                )}
              </ListItemSecondaryAction>
            </ListItemButton>
          );
        })}
      </List>
      <Grid container justifyContent='center' alignItems='center'>
        <Pagination
          color='primary'
          count={totalPages}
          onChange={handleChangePage}
          page={currentPage}
        />
      </Grid>
    </>
  );
};

// Gated by the `enableSharedTranslationListComponents` runtime flag: renders the shared,
// generic EntryList when on, otherwise the original local implementation.
const EntryList: FunctionComponent<React.PropsWithChildren<EntryListProps>> = (props) => {
  const { value: isSharedTranslationListComponentsEnabled } = useFlag(
    enableSharedTranslationListComponents,
  );

  if (isSharedTranslationListComponentsEnabled) {
    return (
      <SharedEntryList
        entries={props.entries}
        isUpdating={props.isUpdating}
        activeEntryKey={props.activeEntryKey}
        onSelect={props.onSelect}
        getPrimaryText={getEntryPrimaryText}
        resetPageKey={props.resetPageKey}
      />
    );
  }

  return <LegacyEntryList {...props} />;
};

export default EntryList;
