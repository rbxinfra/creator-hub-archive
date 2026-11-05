import React, { type FunctionComponent } from 'react';
import {
  Button,
  Divider,
  Icon,
  List,
  ListItem,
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
  canInvitePlaytesters: boolean;
  isAgeEstimationVerified: boolean;
  isGroupOwned?: boolean;
  /** Group early testers are managed on Creator Hub; until enabled the row shows "Coming soon". */
  isGroupTesterManagementEnabled?: boolean;
  /** The Creator Hub status card provides the surrounding context heading. */
  hideHeading?: boolean;
  onInvitePlaytesters: VoidFunction;
  onManagePlaytesters: VoidFunction;
  onManageGroupPlaytesters: VoidFunction;
  onPublishPublicly: VoidFunction;
  onPromoteWithAds: VoidFunction;
  onReachPlayersUnder16: VoidFunction;
};

const PublishingNamespace = 'CreatorDashboard.Publishing';

const LeadingIconGap = '!gap-large';

type TGrowAudienceCardProps = {
  title: string;
  description: string;
  onSelect: VoidFunction;
  size?: TListItemSize;
};

/** Bordered List + ListItem.onSelect — Foundation's full-row clickable pattern (Card is non-interactive). */
const GrowAudienceCard: FunctionComponent<TGrowAudienceCardProps> = ({
  title,
  description,
  onSelect,
  size = 'Small',
}) => (
  // Grid stretches the item to the card both ways (a flex row sizes it to its content). The button
  // rounds and clips itself, so the card doesn't clip its focus ring.
  <List className='grid grow-1 basis-0 min-width-0 stroke-standard stroke-default radius-large padding-none'>
    <ListItem
      title={title}
      description={description}
      isContained={false}
      size={size}
      alignment='Top'
      divider='None'
      onSelect={onSelect}
      className='size-full items-start radius-large'
      trailing={<ListItemTrailingIcon name='icon-regular-chevron-small-right' />}
    />
  </List>
);

const PublishStatusActionList: FunctionComponent<TPublishStatusActionListProps> = ({
  isPrivate,
  hasPlaytesters,
  isAllAges,
  isPublishing = false,
  size = 'XSmall',
  canInvitePlaytesters,
  isAgeEstimationVerified,
  isGroupOwned = false,
  isGroupTesterManagementEnabled = false,
  hideHeading = false,
  onInvitePlaytesters,
  onManagePlaytesters,
  onManageGroupPlaytesters,
  onPublishPublicly,
  onPromoteWithAds,
  onReachPlayersUnder16,
}) => {
  const { translateWithNamespace } = useTranslation();
  /** Under nine owners cannot use Early Testers feature */
  const showInviteRow =
    isGroupOwned || canInvitePlaytesters || !isAgeEstimationVerified || hasPlaytesters;

  return (
    <section className='flex flex-col gap-medium'>
      {!hideHeading && (
        <h2 className='text-heading-small [.studio-webview_&]:text-title-large content-emphasis margin-none'>
          {translateWithNamespace(
            PublishingNamespace,
            isPrivate ? 'Heading.WhatsNext' : 'Heading.GrowYourAudience',
          )}
        </h2>
      )}

      {isPrivate ? (
        <List className='stroke-thin stroke-default radius-large padding-x-none padding-y-[6px] clip'>
          {showInviteRow && (
            <>
              <ListItem
                title={translateWithNamespace(
                  PublishingNamespace,
                  'Action.InviteFriendsToPlaytest',
                )}
                description={translateWithNamespace(
                  PublishingNamespace,
                  'Description.InviteFriendsToPlaytest',
                )}
                isContained={false}
                size={size}
                divider='None'
                className={LeadingIconGap}
                leading={<Icon name='icon-regular-two-people' size='Small' />}
                trailing={
                  isGroupOwned && !isGroupTesterManagementEnabled ? (
                    <Button
                      type='button'
                      variant='SoftEmphasis'
                      size='Small'
                      className='width-[110px]'
                      isDisabled>
                      {translateWithNamespace(PublishingNamespace, 'Action.ComingSoon')}
                    </Button>
                  ) : isGroupOwned ? (
                    <Button
                      type='button'
                      variant='SoftEmphasis'
                      size='Small'
                      className='width-[110px]'
                      onClick={onManageGroupPlaytesters}>
                      {translateWithNamespace(PublishingNamespace, 'Action.Manage')}
                    </Button>
                  ) : (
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
                  )
                }
              />
              <Divider />
            </>
          )}
          <ListItem
            title={translateWithNamespace(PublishingNamespace, 'Action.ReleasePublicly')}
            description={translateWithNamespace(PublishingNamespace, 'Description.ReleasePublicly')}
            isContained={false}
            size={size}
            divider='None'
            className={LeadingIconGap}
            leading={<Icon name='icon-regular-globe-detailed' size='Small' />}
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
        <div className='flex gap-large'>
          <GrowAudienceCard
            title={translateWithNamespace(PublishingNamespace, 'Action.PromoteWithAds')}
            description={translateWithNamespace(
              PublishingNamespace,
              'Description.PromoteWithTargetedAds',
            )}
            onSelect={onPromoteWithAds}
          />
          {!isAllAges && (
            <GrowAudienceCard
              title={translateWithNamespace(PublishingNamespace, 'Action.ReachPlayersUnder16')}
              description={translateWithNamespace(
                PublishingNamespace,
                'Description.ReachPlayersUnder16',
              )}
              onSelect={onReachPlayersUnder16}
            />
          )}
        </div>
      )}
    </section>
  );
};

export default PublishStatusActionList;
