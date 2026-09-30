import type { FunctionComponent } from 'react';
import React from 'react';
import {
  Accordion,
  AccordionItem,
  AccordionItemContent,
  AccordionItemTrigger,
  Icon,
  Link,
  TableCell,
  TableRow,
} from '@rbx/foundation-ui';
import { Thumbnail2d, ThumbnailTypes } from '@rbx/thumbnails';
import unifiedLoggerClient from '@modules/eventStream/unifiedLoggerClient';
import { ResourceType } from '../enums/ActivityFeedEnums';
import type { ActivityFeedItemInfo } from '../hooks/useActivityFeedItemInfo';
import { getEventTypeName } from '../utils/eventTypeUtils';
import ActivityFeedItemCardContainer from './ActivityFeedItemCardContainer';

interface ActivityFeedItemProps {
  activityFeedItemInfo: ActivityFeedItemInfo;
  isSmallScreen: boolean;
  includeLocation: boolean;
}

const thumbnailContainerClass =
  'relative flex items-center justify-center shrink-0 size-1000 clip margin-right-[15px]';

const ActivityFeedItem: FunctionComponent<React.PropsWithChildren<ActivityFeedItemProps>> = ({
  activityFeedItemInfo,
  isSmallScreen,
  includeLocation,
}) => {
  const hasDescriptionDetails = Boolean(activityFeedItemInfo.descriptionDetails?.length);
  const hasActivityFeedItemLinks = [
    activityFeedItemInfo.viewBasicSettingsLink,
    activityFeedItemInfo.viewOnRobloxLink,
  ].some((link) => Boolean(link));

  const renderIcon = (
    type: ThumbnailTypes,
    targetId: number,
    altText: string,
    variant: 'circular' | 'rounded' | 'square' | undefined,
  ) => (
    <Link
      href={activityFeedItemInfo.thumbnailLink}
      target='_blank'
      variant='Inline'
      underline='none'
      isExternal={false}
      onClick={() =>
        // Log click event when clicking on the event icon
        unifiedLoggerClient.logClickEvent({
          eventName: 'clickActivityFeedEvent.icon',
          parameters: {
            eventType: getEventTypeName(activityFeedItemInfo.filters.eventType),
          },
        })
      }>
      <span
        className={`${thumbnailContainerClass} ${variant === 'rounded' ? 'radius-small' : 'radius-circle'} hover:bg-shift-300`}>
        <Thumbnail2d
          type={type}
          targetId={targetId}
          includeBackground
          alt={altText}
          isPendingNewTarget={false}
        />
      </span>
    </Link>
  );

  const icon = (() => {
    switch (activityFeedItemInfo.iconType) {
      case ResourceType.Universe:
      case ResourceType.Place:
        return renderIcon(
          ThumbnailTypes.placeIcon,
          activityFeedItemInfo.iconId,
          'Place Icon',
          'rounded',
        );
      case ResourceType.User:
        return renderIcon(
          ThumbnailTypes.avatarHeadshot,
          activityFeedItemInfo.iconId,
          'User Icon',
          'circular',
        );
      case ResourceType.Badge:
        return renderIcon(
          ThumbnailTypes.badgeIcon,
          activityFeedItemInfo.iconId,
          'Badge Icon',
          'circular',
        );
      case ResourceType.DeveloperProduct:
        return renderIcon(
          ThumbnailTypes.developerProductIcon,
          activityFeedItemInfo.iconId,
          'Badge Icon',
          'circular',
        );
      case ResourceType.GamePass:
        return renderIcon(
          ThumbnailTypes.gamePassIcon,
          activityFeedItemInfo.iconId,
          'Badge Icon',
          'circular',
        );
      case ResourceType.Group:
        return renderIcon(
          ThumbnailTypes.groupIcon,
          activityFeedItemInfo.iconId,
          'Group Icon',
          'circular',
        );
      case ResourceType.Asset:
        return renderIcon(
          ThumbnailTypes.assetThumbnail,
          activityFeedItemInfo.iconId,
          'Asset',
          'circular',
        );
      case ResourceType.Robux:
        return (
          <span className={`${thumbnailContainerClass} radius-circle bg-shift-200`}>
            <Icon name='icon-filled-robux' size='Large' aria-label='Robux Icon' />
          </span>
        );
      default:
        return <Icon name='icon-filled-image' size='Medium' />;
    }
  })();

  const description = hasDescriptionDetails ? (
    <Accordion size='Medium'>
      <AccordionItem>
        <AccordionItemTrigger className='text-align-x-left gap-small'>
          <span className='text-body-large content-emphasis text-wrap text-truncate-none no-clip'>
            {activityFeedItemInfo.translationString}
          </span>
        </AccordionItemTrigger>
        <AccordionItemContent className='text-wrap text-align-x-left no-clip-x'>
          <div className='flex flex-col gap-xxsmall padding-top-xxsmall'>
            {activityFeedItemInfo.descriptionDetails?.map((detail) => (
              <span key={detail} className='text-body-medium content-default'>
                {detail}
              </span>
            ))}
          </div>
        </AccordionItemContent>
      </AccordionItem>
    </Accordion>
  ) : (
    <span className='text-body-large content-emphasis [overflow-wrap:break-word]'>
      {activityFeedItemInfo.translationString}
    </span>
  );

  const smallScreen = (
    <TableRow
      className='width-full hover:bg-shift-200'
      data-testid={`activity-feed-item-${activityFeedItemInfo.id}`}>
      <TableCell className='!padding-y-large'>
        <div className='flex flex-row items-center no-wrap'>
          <div className='self-start padding-top-[var(--size-350)]'>{icon}</div>
          <div className='flex flex-col items-center grow basis-0 min-width-0'>
            <div className='flex items-center no-wrap justify-between width-full max-width-full'>
              <span className='text-body-small uppercase [letter-spacing:0.08333em] content-default min-width-0'>
                {activityFeedItemInfo.dateTime}
              </span>
              <div className='flex items-end justify-end shrink-0'>
                {hasActivityFeedItemLinks && (
                  <ActivityFeedItemCardContainer activityFeedItemInfo={activityFeedItemInfo} />
                )}
              </div>
            </div>
            {description}
            <div className='inline-flex items-center no-wrap max-width-full'>
              <div className='flex items-center min-width-0'>
                {activityFeedItemInfo.changedByLink ? (
                  <Link
                    href={activityFeedItemInfo.changedByLink}
                    target='_blank'
                    variant='Inline'
                    underline='hover'
                    isExternal={false}
                    size='Large'
                    className='min-width-0 clip text-truncate-end'>
                    {activityFeedItemInfo.username}
                  </Link>
                ) : (
                  <span className='min-width-0 clip text-truncate-end'>
                    {activityFeedItemInfo.username}
                  </span>
                )}
                {includeLocation && activityFeedItemInfo.iconType === ResourceType.Place && (
                  <span className='shrink-0 margin-x-[var(--size-250)]'>•</span>
                )}
              </div>

              {includeLocation && activityFeedItemInfo.iconType === ResourceType.Place && (
                <div className='min-width-0'>
                  <Link
                    href={activityFeedItemInfo.locationLink}
                    target='_blank'
                    variant='Inline'
                    underline='hover'
                    isExternal={false}
                    size='Large'
                    className='min-width-0 clip [overflow-wrap:break-word] text-truncate-end'>
                    {activityFeedItemInfo.location}
                  </Link>
                </div>
              )}
            </div>
          </div>
        </div>
      </TableCell>
    </TableRow>
  );

  const fullScreen = (
    <TableRow
      className='width-full hover:bg-shift-200'
      data-testid={`activity-feed-item-${activityFeedItemInfo.id}`}>
      <TableCell className='!padding-y-xlarge !padding-left-large !padding-right-small'>
        <div className='flex items-center'>
          <div>{icon}</div>
          <div className='grow basis-0 min-width-0'>
            <span className='block text-body-small uppercase [letter-spacing:0.08333em] content-default'>
              {activityFeedItemInfo.dateTime}
            </span>
            {description}
          </div>
        </div>
      </TableCell>
      <TableCell className='max-width-full clip !padding-y-xlarge !padding-left-large !padding-right-small'>
        {activityFeedItemInfo.changedByLink ? (
          <Link
            href={activityFeedItemInfo.changedByLink}
            target='_blank'
            variant='Inline'
            underline='hover'
            isExternal={false}
            size='Large'
            onClick={() =>
              unifiedLoggerClient.logClickEvent({
                eventName: 'clickActivityFeedEvent.changedBy',
                parameters: {
                  eventType: getEventTypeName(activityFeedItemInfo.filters.eventType),
                },
              })
            }
            className='block clip text-no-wrap text-truncate-end'>
            {activityFeedItemInfo.username}
          </Link>
        ) : (
          <span className='block clip text-truncate-end'>{activityFeedItemInfo.username}</span>
        )}
      </TableCell>
      {includeLocation && (
        <TableCell className='max-width-full clip !padding-y-xlarge !padding-left-large !padding-right-small'>
          <Link
            href={activityFeedItemInfo.locationLink}
            target='_blank'
            variant='Inline'
            underline='hover'
            isExternal={false}
            size='Large'
            onClick={() =>
              // Log click event for "Location" button
              unifiedLoggerClient.logClickEvent({
                eventName: 'clickActivityFeedEvent.location',
                parameters: {
                  eventType: getEventTypeName(activityFeedItemInfo.filters.eventType),
                },
              })
            }
            className='block clip text-no-wrap text-truncate-end'>
            {activityFeedItemInfo.location}
          </Link>
        </TableCell>
      )}
      <TableCell
        align='end'
        className='!padding-y-none !padding-left-none !padding-right-[var(--size-250)]'>
        {hasActivityFeedItemLinks && (
          <ActivityFeedItemCardContainer activityFeedItemInfo={activityFeedItemInfo} />
        )}
      </TableCell>
    </TableRow>
  );
  return isSmallScreen ? smallScreen : fullScreen;
};

export default ActivityFeedItem;
