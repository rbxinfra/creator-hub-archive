import React, { type FunctionComponent } from 'react';
import {
  Button,
  Divider,
  List,
  ListItem,
  ListItemLeadingIcon,
  ListItemTrailingIcon,
} from '@rbx/foundation-ui';
import { useTranslation } from '@rbx/intl';

type TPublishStatusActionListProps = {
  isPrivate: boolean;
  hasPlaytesters: boolean;
  isAllAges: boolean;
  onInvitePlaytesters: VoidFunction;
  onManagePlaytesters: VoidFunction;
  onPublishPublicly: VoidFunction;
  onPromoteWithAds: VoidFunction;
  onReachPlayersUnder16: VoidFunction;
};

const PublishingNamespace = 'CreatorDashboard.Publishing';

const PublishStatusActionList: FunctionComponent<TPublishStatusActionListProps> = ({
  isPrivate,
  hasPlaytesters,
  isAllAges,
  onInvitePlaytesters,
  onManagePlaytesters,
  onPublishPublicly,
  onPromoteWithAds,
  onReachPlayersUnder16,
}) => {
  const { translateWithNamespace } = useTranslation();

  return (
    <section className='flex flex-col gap-small'>
      <h2 className='text-title-medium content-emphasis margin-none'>
        {translateWithNamespace(
          PublishingNamespace,
          isPrivate ? 'Heading.WhatsNext' : 'Heading.GrowYourAudience',
        )}
      </h2>

      {isPrivate ? (
        <List className='stroke-thin stroke-default radius-large padding-none clip'>
          <ListItem
            title={translateWithNamespace(PublishingNamespace, 'Action.InviteFriendsToPlaytest')}
            metadata={translateWithNamespace(
              PublishingNamespace,
              'Description.InviteFriendsToPlaytest',
            )}
            isContained={false}
            size='XSmall'
            divider='None'
            leading={<ListItemLeadingIcon name='icon-regular-two-people' />}
            trailing={
              <Button
                type='button'
                variant='SoftEmphasis'
                size='XSmall'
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
            metadata={translateWithNamespace(PublishingNamespace, 'Description.ReleasePublicly')}
            isContained={false}
            size='XSmall'
            divider='None'
            leading={<ListItemLeadingIcon name='icon-regular-globe-detailed' />}
            trailing={
              <Button
                type='button'
                variant='SoftEmphasis'
                size='XSmall'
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
            size='XSmall'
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
                size='XSmall'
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
