import type { FunctionComponent } from 'react';
import React, { useMemo } from 'react';
import { Table, TableBody, TableHeader, TableHeaderCell, TableRow } from '@rbx/foundation-ui';
import { useTranslation } from '@rbx/intl';
import { TableContainer } from '@rbx/ui';
import type { ActivityFeedItemInfo } from '../hooks/useActivityFeedItemInfo';
import ActivityFeedItem from './ActivityFeedItem';

interface ActivityFeedItemListProps {
  activityFeedItems: ActivityFeedItemInfo[];
  isSmallScreen: boolean;
  includeLocationColumn: boolean;
}

const ActivityFeedItemList: FunctionComponent<
  React.PropsWithChildren<ActivityFeedItemListProps>
> = ({ activityFeedItems, isSmallScreen, includeLocationColumn }) => {
  const { translate } = useTranslation();

  const tableHeader = useMemo(
    () => (
      <TableHeader>
        <TableRow>
          <TableHeaderCell
            className='height-1400 !padding-y-large !padding-x-large [&>div]:content-emphasis'
            style={{ width: '65%' }}>
            {translate('Heading.TableColumnEvent')}
          </TableHeaderCell>
          <TableHeaderCell className='height-1400 !padding-y-large !padding-x-large [&>div]:content-emphasis'>
            {translate('Heading.TableColumnChangedBy')}
          </TableHeaderCell>
          {includeLocationColumn && (
            <TableHeaderCell className='height-1400 !padding-y-large !padding-x-large [&>div]:content-emphasis'>
              {translate('Heading.TableColumnLocation')}
            </TableHeaderCell>
          )}
          <TableHeaderCell
            className='height-1400 !padding-y-large !padding-x-large'
            style={{ width: '5%' }}
            aria-hidden='true'>
            <span />
          </TableHeaderCell>
        </TableRow>
      </TableHeader>
    ),
    [translate, includeLocationColumn],
  );

  return (
    <TableContainer className='[&>div]:bg-none'>
      <Table className='[table-layout:fixed] grow margin-top-[var(--size-350)] width-full'>
        {!isSmallScreen && tableHeader}
        <TableBody>
          {activityFeedItems.map((item) => (
            <ActivityFeedItem
              key={item.id}
              activityFeedItemInfo={item}
              isSmallScreen={isSmallScreen}
              includeLocation={includeLocationColumn}
            />
          ))}
        </TableBody>
      </Table>
    </TableContainer>
  );
};

export default ActivityFeedItemList;
