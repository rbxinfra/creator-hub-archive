import type { FunctionComponent } from 'react';
import React, { useCallback, useMemo, useState } from 'react';
import { useTranslation } from '@rbx/intl';
import {
  Button,
  Checkbox,
  Divider,
  FilterListIcon,
  Grid,
  ListItemIcon,
  Menu,
  MenuItem,
  Typography,
} from '@rbx/ui';
import unifiedLoggerClient from '@modules/eventStream/unifiedLoggerClient';
import { Categories, categoriesToTranslationKey } from '../enums/ActivityFeedEnums';
import useActivityFeedFilterMenuStyles from './ActivityFeedFilterMenu.styles';

interface ActivityFeedFilterMenuItemProps<T extends string> {
  value: T;
  label: string;
  selectedItems: T[];
  // NOTE (jcountryman, 2/6/24): Turned off to check in @rbx/ui upgrade. Codeowners is
  // responsible for triaging issue.
  allItems?: T[];
  setSelected: (items: T[]) => void;
  // NOTE (jcountryman, 2/6/24): Turned off to check in @rbx/ui upgrade. Codeowners is
  // responsible for triaging issue.
  isSelectAll?: boolean;
}

function ActivityFeedFilterMenuItem<T extends string>({
  value,
  label,
  selectedItems,
  setSelected,
}: ActivityFeedFilterMenuItemProps<T>) {
  const {
    classes: { filteringMenuOption },
  } = useActivityFeedFilterMenuStyles();
  const isChecked = selectedItems.includes(value);

  const toggleSelectedItem = () => {
    if (isChecked) {
      setSelected(selectedItems.filter((item) => item !== value));
    } else {
      setSelected([...selectedItems, value]);
    }
  };

  return (
    <MenuItem
      onClick={toggleSelectedItem}
      className={filteringMenuOption}
      data-testid={`activity-feed-filter-${label}`}>
      <ListItemIcon>
        <Checkbox size='small' checked={isChecked} />
      </ListItemIcon>
      {label}
    </MenuItem>
  );
}

const renderMenuItems = <T extends string>(
  items: T[],
  selectedItems: T[],
  setSelected: React.Dispatch<React.SetStateAction<T[]>>,
  getLabel: (item: T) => string = (item) => item,
) =>
  items.map((item) => (
    <ActivityFeedFilterMenuItem
      key={item}
      value={item}
      label={getLabel(item)}
      selectedItems={selectedItems}
      setSelected={setSelected}
    />
  ));

export interface ActivityFeedFilterMenuProps {
  allCategories: Categories[];
  allUsernames: string[];
  allPlaceNames: string[];
  applySelectedItems: (categories: Categories[], userNames: string[], placeNames: string[]) => void;
}

const ActivityFeedFilterMenu: FunctionComponent<
  React.PropsWithChildren<ActivityFeedFilterMenuProps>
> = ({ allCategories, allUsernames, allPlaceNames, applySelectedItems }) => {
  const {
    classes: { filterMenuHeader, filteringButton, filteringMenuButtons },
  } = useActivityFeedFilterMenuStyles();
  const { translate } = useTranslation();
  const [selectedCategories, setSelectedCategories] = useState<Categories[]>([]);
  const [selectedUsernames, setSelectedUsernames] = useState<string[]>([]);
  const [selectedPlaceNames, setSelectedPlaceNames] = useState<string[]>([]);
  const [isMenuOpen, setIsMenuOpen] = useState<boolean>(false);
  const [menuAnchor, setMenuAnchor] = useState<HTMLButtonElement | null>(null);

  const showPlaces = useMemo(() => {
    return (
      (selectedCategories.includes(Categories.PlaceConfiguration) ||
        selectedCategories.includes(Categories.PlacePublish)) &&
      allPlaceNames.length !== 0
    );
  }, [allPlaceNames.length, selectedCategories]);

  const handleOpen = useCallback((event: React.MouseEvent<HTMLButtonElement>) => {
    setMenuAnchor(event.currentTarget);
    setIsMenuOpen(true);
  }, []);

  const handleClose = useCallback(() => {
    setIsMenuOpen(false);
  }, []);

  const handleApply = useCallback(() => {
    applySelectedItems(selectedCategories, selectedUsernames, selectedPlaceNames);
    handleClose();
    // Log which filters have been selected. For usernames and/or place names, only logs the number of selections since they may
    // be different for every experience.
    unifiedLoggerClient.logClickEvent({
      eventName: 'clickActivityFeedFilter',
      parameters: {
        selectedCategories: selectedCategories.toString(),
        userNamesSelected: selectedUsernames.length.toString(),
        placeNamesSelected: selectedPlaceNames.length.toString(),
      },
    });
  }, [applySelectedItems, handleClose, selectedCategories, selectedUsernames, selectedPlaceNames]);

  const selectAll = useCallback(() => {
    setSelectedCategories(allCategories);
    setSelectedUsernames(allUsernames);
    setSelectedPlaceNames(allPlaceNames);
  }, [allCategories, allPlaceNames, allUsernames]);
  const deselectAll = useCallback(() => {
    setSelectedCategories([]);
    setSelectedUsernames([]);
    setSelectedPlaceNames([]);
  }, []);

  const filteringHeaders = useCallback(
    (translationKey: string) => {
      return (
        <Grid className={filterMenuHeader}>
          <Typography variant='caption' color='secondary'>
            {translate(translationKey)}
          </Typography>
        </Grid>
      );
    },
    [filterMenuHeader, translate],
  );

  const usernameItems = renderMenuItems(allUsernames, selectedUsernames, setSelectedUsernames);

  const placeMenuItems = renderMenuItems(allPlaceNames, selectedPlaceNames, setSelectedPlaceNames);

  const filterCount =
    selectedCategories.length + selectedUsernames.length + selectedPlaceNames.length;

  return (
    <div>
      <Button
        onClick={handleOpen}
        variant='outlined'
        color='primary'
        endIcon={<FilterListIcon color={filterCount > 0 ? 'primary' : 'secondary'} />}
        className={filteringButton}>
        <Typography variant='largeLabel2' color='primary'>
          {`${translate('Action.Filters')} ${filterCount > 0 ? `(${filterCount})` : ''}`}
        </Typography>
      </Button>
      <Menu open={isMenuOpen} anchorEl={menuAnchor} onClose={handleApply} variant='selectedMenu'>
        <Grid container justifyContent='space-between' className={filteringMenuButtons}>
          <Grid item>
            <Button onClick={selectAll} color='primary' className={filteringButton}>
              {translate('Action.SelectAll')}
            </Button>
          </Grid>
          <Grid item>
            <Button onClick={deselectAll} className={filteringButton}>
              {translate('Action.Clear')}
            </Button>
          </Grid>
        </Grid>
        <Divider />
        {filteringHeaders('Label.ByType')}
        {renderMenuItems(allCategories, selectedCategories, setSelectedCategories, (category) =>
          translate(categoriesToTranslationKey[category]),
        )}
        {allUsernames.length !== 0 && (
          <>
            <Divider />
            {filteringHeaders('Label.ByCollaborator')}
            {usernameItems}
          </>
        )}
        {showPlaces && (
          <>
            <Divider />
            {filteringHeaders('Label.ByPlace')}
            {placeMenuItems}
          </>
        )}
      </Menu>
    </div>
  );
};

export default ActivityFeedFilterMenu;
