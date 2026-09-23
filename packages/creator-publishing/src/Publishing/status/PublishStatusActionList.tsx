import React, { type FunctionComponent } from 'react';
import {
  Button,
  Divider,
  List,
  ListItem,
  ListItemLeadingIcon,
  ListItemTrailingIcon,
  type TListItemSize,
} from '@rbx/foundation-ui';
import { useTranslation } from '@rbx/intl';

/** Group early testers. Set `isEnabled` when that ships (~10/1). */
export const groupPlaytesterInvite = {
  isEnabled: false,
};

type TPublishStatusActionListProps = {
  isPrivate: boolean;
  hasPlaytesters: boolean;
  isAllAges: boolean;
  size?: TListItemSize;
  isPublishing?: boolean;
  canInvitePlaytesters: boolean;
  isAgeEstimationVerified: boolean;
  isGroupOwned?: boolean;
  onInvitePlaytesters: VoidFunction;
  onManagePlaytesters: VoidFunction;
  onPublishPublicly: VoidFunction;
  onPromoteWithAds: VoidFunction;
  onReachPlayersUnder16: VoidFunction;
};

const PublishingNamespace = 'CreatorDashboard.Publishing';

const LeadingIconGap = '!gap-large';
// ListItem does not expose a title slot, so scope the Studio typography override to its title wrapper.
const ListItemTitleClassName =
  '[.studio-webview_&]:[&>.fill>.fill>.content-emphasis]:text-title-medium';

const PublishStatusActionList: FunctionComponent<TPublishStatusActionListProps> = ({
  isPrivate,
  hasPlaytesters,
  isAllAges,
  isPublishing = false,
  size = 'XSmall',
  canInvitePlaytesters,
  isAgeEstimationVerified,
  isGroupOwned = false,
  onInvitePlaytesters,
  onManagePlaytesters,
  onPublishPublicly,
  onPromoteWithAds,
  onReachPlayersUnder16,
}) => {
  const { translateWithNamespace } = useTranslation();
  return (
    <section className='flex flex-col gap-medium'>
      <h2 className='text-heading-small [.studio-webview_&]:text-title-large content-emphasis margin-none'>
        {translateWithNamespace(
          PublishingNamespace,
          isPrivate ? 'Heading.WhatsNext' : 'Heading.GrowYourAudience',
        )}
      </h2>

      {isPrivate ? (
        <List className='stroke-thin stroke-default radius-large padding-none clip'>
          <ListItem
            title={translateWithNamespace(PublishingNamespace, 'Action.InviteFriendsToPlaytest')}
            description={translateWithNamespace(
              PublishingNamespace,
              'Description.InviteFriendsToPlaytest',
            )}
            isContained={false}
            size={size}
            divider='None'
            className={`${LeadingIconGap} ${ListItemTitleClassName}`}
            leading={<ListItemLeadingIcon name='icon-regular-two-people' />}
            trailing={
              isGroupOwned && !groupPlaytesterInvite.isEnabled && !hasPlaytesters ? (
                <Button type='button' variant='SoftEmphasis' size='Small' isDisabled>
                  {translateWithNamespace(PublishingNamespace, 'Action.ComingSoon')}
                </Button>
              ) : canInvitePlaytesters || !isAgeEstimationVerified || hasPlaytesters ? (
                <Button
                  type='button'
                  variant='SoftEmphasis'
                  size='Small'
                  className='width-[110px]'
                  onClick={hasPlaytesters ? onManagePlaytesters : onInvitePlaytesters}>
                  {translateWithNamespace(
                    PublishingNamespace,
                    hasPlaytesters ? 'Action.Manage' : 'Action.Invite',
                  )}
                </Button>
              ) : undefined
            }
          />
          <Divider />
          <ListItem
            title={translateWithNamespace(PublishingNamespace, 'Action.ReleasePublicly')}
            description={translateWithNamespace(PublishingNamespace, 'Description.ReleasePublicly')}
            isContained={false}
            size={size}
            divider='None'
            className={`${LeadingIconGap} ${ListItemTitleClassName}`}
            leading={<ListItemLeadingIcon name='icon-regular-globe-detailed' />}
            trailing={
              <Button
                type='button'
                variant='SoftEmphasis'
                size='Small'
                className='width-[110px]'
                isLoading={isPublishing}
                isDisabled={isPublishing}
                onClick={onPublishPublicly}>
                {translateWithNamespace(PublishingNamespace, 'Action.Continue')}
              </Button>
            }
          />
        </List>
      ) : (
        <List className='stroke-thin stroke-default radius-large padding-none clip'>
          <ListItem
            title={translateWithNamespace(PublishingNamespace, 'Action.PromoteWithAds')}
            description={translateWithNamespace(
              PublishingNamespace,
              'Description.PromoteWithTargetedAds',
            )}
            isContained={false}
            size={size}
            divider='None'
            className={ListItemTitleClassName}
            onSelect={onPromoteWithAds}
            trailing={<ListItemTrailingIcon name='icon-regular-arrow-up-right-from-square' />}
          />
          {!isAllAges && (
            <>
              <Divider />
              <ListItem
                title={translateWithNamespace(PublishingNamespace, 'Action.ReachPlayersUnder16')}
                description={translateWithNamespace(
                  PublishingNamespace,
                  'Description.ReachPlayersUnder16',
                )}
                isContained={false}
                size={size}
                divider='None'
                className={ListItemTitleClassName}
                onSelect={onReachPlayersUnder16}
                trailing={<ListItemTrailingIcon name='icon-regular-arrow-up-right-from-square' />}
              />
            </>
          )}
        </List>
      )}
    </section>
  );
};

export default PublishStatusActionList;
