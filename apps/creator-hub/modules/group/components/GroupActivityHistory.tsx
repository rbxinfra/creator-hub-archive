import type { FunctionComponent } from 'react';
import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Grid, Pagination } from '@rbx/ui';
import type { GroupAuditLogActionTypes } from '@modules/clients/groups';
import type { Organization } from '@modules/clients/organizationApi';
import type { EventType } from '@modules/creations/activityFeed/enums/ActivityFeedEnums';
import useGetOrgsActivityFeed from '@modules/react-query/activityFeed/activityFeedQueries';
import useGetGroupAuditLog from '@modules/react-query/groupAuditLog/groupAuditLogQueries';
import type { FilterDrawerChoicesType } from '../constants/groupConstants';
import {
  ActivityHistoryPageSize,
  GroupActivityHistoryEventTypesMapping,
  GroupActivityHistoryFilterDimensions,
  THIRTY_DAYS,
  getEndOfDay,
} from '../constants/groupConstants';
import {
  useOrganizationActivityFeedItemInfo,
  affectedUserKey,
} from '../hooks/useOrganizationActivityFeedItemInfo';
import GroupActivityEventsListOrMessage from './GroupActivityEventsListOrMessage';
import GroupActivityHistoryController from './GroupActivityHistoryController';
import useGroupActivityHistoryControllerStyles from './GroupActivityHistoryController.styles';

export interface GroupActivityHistoryProps {
  isSmallScreen: boolean;
  organization: Organization;
}

export interface GroupActivityHistoryContentProps {
  isSmallScreen: boolean;
  organization: Organization;
}

// TODO: Add more dimensions as we add events
const filterDimensions = [
  GroupActivityHistoryFilterDimensions.Creator,
  GroupActivityHistoryFilterDimensions.Content,
  GroupActivityHistoryFilterDimensions.Membership,
  GroupActivityHistoryFilterDimensions.Monetization,
  GroupActivityHistoryFilterDimensions.GroupSettings,
];

const defaultDrawerChoices: FilterDrawerChoicesType = {
  [GroupActivityHistoryFilterDimensions.Creator]: [],
  [GroupActivityHistoryFilterDimensions.Content]: [],
  [GroupActivityHistoryFilterDimensions.Membership]: [],
  [GroupActivityHistoryFilterDimensions.Monetization]: [],
  [GroupActivityHistoryFilterDimensions.GroupSettings]: [],
  [GroupActivityHistoryFilterDimensions.Roles]: [],
  [GroupActivityHistoryFilterDimensions.GroupMembers]: [],
};

export const GroupActivityHistoryContent: FunctionComponent<
  React.PropsWithChildren<GroupActivityHistoryContentProps>
> = ({ isSmallScreen, organization }) => {
  const {
    classes: { smallScreenMargin },
  } = useGroupActivityHistoryControllerStyles();
  // oxlint-disable-next-line react/purity -- pre-existing; surfaced by flag-cleanup touching this file
  const [startDate, setStartDate] = useState<Date>(new Date(Date.now() - THIRTY_DAYS));
  const [endDate, setEndDate] = useState<Date>(getEndOfDay(new Date()));
  const { data: orgsServiceResponses, isLoading: getActivityFeedLoading } = useGetOrgsActivityFeed(
    organization.id,
    startDate,
    endDate,
  );
  const { data: auditLogResponses, isLoading: getAuditLogLoading } = useGetGroupAuditLog(
    organization.groupId,
    startDate,
    endDate,
  );
  const stableOrgsServiceResponses = useMemo(
    () => orgsServiceResponses ?? [],
    [orgsServiceResponses],
  );
  const {
    activityFeedItemInfo,
    usernames: allUsernames,
    isLoading: activityFeedLoading,
    error,
  } = useOrganizationActivityFeedItemInfo(
    organization.groupId ?? '',
    stableOrgsServiceResponses,
    auditLogResponses,
  );

  const [selectedUsernames, setSelectedUsernames] = useState<string[]>([]);
  const [page, setPage] = React.useState<number>(1);

  const [drawerChoices, setDrawerChoices] = useState<FilterDrawerChoicesType>(defaultDrawerChoices);

  const handleOptionsChange = useCallback((key: string, selectedOptions: string[]) => {
    setDrawerChoices((prevChoices) => {
      return {
        ...prevChoices,
        [key]: selectedOptions,
      };
    });
  }, []);

  const selectedEventTypes: (EventType | GroupAuditLogActionTypes)[] = useMemo(() => {
    return Object.values(drawerChoices)
      .flat()
      .flatMap((value) => GroupActivityHistoryEventTypesMapping[value]);
  }, [drawerChoices]);

  const filteredItems = useMemo(
    () =>
      activityFeedItemInfo.filter((item) => {
        if (!item.translationString) {
          // remove untranslated items.
          return false;
        }

        const affectedUserIsSelected = selectedUsernames.some(
          (username) => item.usernameMetadata.get(affectedUserKey) === username,
        );
        if (
          (selectedUsernames.length &&
            !selectedUsernames.includes(item.username) &&
            !affectedUserIsSelected) ||
          (selectedEventTypes.length && !selectedEventTypes.includes(item.filters.eventType))
        ) {
          return false;
        }
        return (
          item.filters.createdUtc >= startDate.getTime() &&
          item.filters.createdUtc <= endDate.getTime()
        );
      }),
    [selectedUsernames, selectedEventTypes, activityFeedItemInfo, startDate, endDate],
  );

  const paginatedActivityFeedItems = useMemo(() => {
    const start = (page - 1) * ActivityHistoryPageSize;
    const end = start + ActivityHistoryPageSize;
    return filteredItems.slice(start, end);
  }, [filteredItems, page]);

  useEffect(() => {
    // oxlint-disable-next-line react/set-state-in-effect -- pre-existing; surfaced by flag-cleanup touching this file
    setPage(1);
  }, [filteredItems]);

  return (
    <Grid container justifyContent='flex-start' className={isSmallScreen ? smallScreenMargin : ''}>
      <GroupActivityHistoryController
        filterDimensions={filterDimensions}
        filters={drawerChoices}
        onFilterChange={handleOptionsChange}
        allUsernames={allUsernames}
        usernames={selectedUsernames}
        setUsernames={setSelectedUsernames}
        startDate={startDate}
        setStartDate={setStartDate}
        endDate={endDate}
        setEndDate={setEndDate}
      />
      <Grid container direction='column' alignItems='center'>
        <GroupActivityEventsListOrMessage
          error={error}
          activityFeedLoading={activityFeedLoading || getActivityFeedLoading || getAuditLogLoading}
          filteredItems={paginatedActivityFeedItems}
          isSmallScreen={isSmallScreen}
        />
        <Grid item container justifyContent='center' alignItems='center'>
          <Pagination
            page={page}
            nextProps={{
              disabled: !filteredItems[page * ActivityHistoryPageSize],
              onClick: () => setPage((prevPage) => prevPage + 1),
            }}
            previousProps={{
              disabled: page === 1,
              onClick: () => setPage((prevPage) => prevPage - 1),
            }}
            shape='circular'
            size='medium'
            variant='reduced'
          />
        </Grid>
      </Grid>
    </Grid>
  );
};

const GroupActivityHistory: FunctionComponent<
  React.PropsWithChildren<GroupActivityHistoryContentProps>
> = ({ isSmallScreen, organization }) => {
  return <GroupActivityHistoryContent isSmallScreen={isSmallScreen} organization={organization} />;
};

export default GroupActivityHistory;
