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

type TPublishStatusActionListProps = {
  isPrivate: boolean;
  hasPlaytesters: boolean;
  isAllAges: boolean;
  size?: TListItemSize;
  isPublishing?: boolean;
  onInvitePlaytesters: VoidFunction;
  onManagePlaytesters: VoidFunction;
  onPublishPublicly: VoidFunction;
  onPromoteWithAds: VoidFunction;
  onReachPlayersUnder16: VoidFunction;
};

const PublishingNamespace = 'CreatorDashboard.Publishing';

const LeadingIconGap = '!gap-large';

const PublishStatusActionList: FunctionComponent<TPublishStatusActionListProps> = ({
  isPrivate,
  hasPlaytesters,
  isAllAges,
  isPublishing = false,
  size = 'XSmall',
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
            className={LeadingIconGap}
            leading={<ListItemLeadingIcon name='icon-regular-two-people' />}
            trailing={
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
            }
          />
          <Divider />
          <ListItem
            title={translateWithNamespace(PublishingNamespace, 'Action.ReleasePublicly')}
            description={translateWithNamespace(PublishingNamespace, 'Description.ReleasePublicly')}
            isContained={false}
            size={size}
            divider='None'
            className={LeadingIconGap}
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
