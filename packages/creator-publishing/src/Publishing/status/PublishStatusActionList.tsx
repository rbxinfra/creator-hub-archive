import React, { type FunctionComponent } from 'react';
import {
  Button,
  clsx,
  Divider,
  Icon,
  List,
  ListItem,
  ListItemTrailingIcon,
  type TIconProps,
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
  useStudioV2Layout?: boolean;
  /** Public status only. Shown until game details are filled in; click opens the editor. */
  onImproveGameDetails?: VoidFunction;
};

const PublishingNamespace = 'CreatorDashboard.Publishing';

const LeadingIconGap = '!gap-large';

// V2 rows are 60px: 10px insets around the 40px title and description.
const StudioV2RowClass = '[&>div]:padding-y-[10px]';

type TGrowAudienceCardProps = {
  title: string;
  description: string;
  onSelect: VoidFunction;
  size?: TListItemSize;
  useStudioV2Layout?: boolean;
};

/** Bordered List + ListItem.onSelect — Foundation's full-row clickable pattern (Card is non-interactive). */
const GrowAudienceCard: FunctionComponent<TGrowAudienceCardProps> = ({
  title,
  description,
  onSelect,
  size = 'Small',
  useStudioV2Layout = false,
}) => (
  // Grid stretches the item to the card both ways (a flex row sizes it to its content). The button
  // rounds and clips itself, so the card doesn't clip its focus ring.
  <List className='grid grow-1 basis-0 min-width-0 stroke-standard stroke-default radius-large padding-none'>
    <ListItem
      title={title}
      description={description}
      isContained={false}
      size={useStudioV2Layout ? 'XSmall' : size}
      alignment='Top'
      divider='None'
      onSelect={onSelect}
      className={clsx(
        'size-full items-start radius-large',
        useStudioV2Layout && '[&>div]:padding-y-xlarge',
      )}
      trailing={
        useStudioV2Layout ? (
          // Sized like a Small Utility IconButton; the whole card stays the button.
          <span aria-hidden className='flex size-800 items-center justify-center'>
            <Icon name='icon-regular-chevron-small-right' size='Medium' />
          </span>
        ) : (
          <ListItemTrailingIcon name='icon-regular-chevron-small-right' />
        )
      }
    />
  </List>
);

type TActionLeadingIconProps = {
  name: TIconProps['name'];
  useStudioV2Layout: boolean;
};

const ActionLeadingIcon: FunctionComponent<TActionLeadingIconProps> = ({
  name,
  useStudioV2Layout,
}) =>
  useStudioV2Layout ? (
    <span className='flex width-800 justify-center'>
      <Icon name={name} size='Small' />
    </span>
  ) : (
    <Icon name={name} size='Small' />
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
  useStudioV2Layout = false,
  onImproveGameDetails,
}) => {
  const { translateWithNamespace } = useTranslation();
  /** Under nine owners cannot use Early Testers feature */
  const showInviteRow =
    isGroupOwned || canInvitePlaytesters || !isAgeEstimationVerified || hasPlaytesters;
  const rowButtonVariant = useStudioV2Layout ? 'Standard' : 'SoftEmphasis';
  const rowClassName = useStudioV2Layout ? StudioV2RowClass : LeadingIconGap;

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
        <List
          className={clsx(
            'stroke-default radius-large padding-x-none padding-y-[6px] clip',
            useStudioV2Layout ? 'stroke-standard' : 'stroke-thin',
          )}>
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
                isContained={useStudioV2Layout}
                size={size}
                divider='None'
                className={rowClassName}
                leading={
                  <ActionLeadingIcon
                    name='icon-regular-two-people'
                    useStudioV2Layout={useStudioV2Layout}
                  />
                }
                trailing={
                  isGroupOwned && !isGroupTesterManagementEnabled ? (
                    <Button
                      type='button'
                      variant={rowButtonVariant}
                      size='Small'
                      className='width-[110px]'
                      isDisabled>
                      {translateWithNamespace(PublishingNamespace, 'Action.ComingSoon')}
                    </Button>
                  ) : isGroupOwned ? (
                    <Button
                      type='button'
                      variant={rowButtonVariant}
                      size='Small'
                      className='width-[110px]'
                      onClick={onManageGroupPlaytesters}>
                      {translateWithNamespace(PublishingNamespace, 'Action.Manage')}
                    </Button>
                  ) : (
                    <Button
                      type='button'
                      variant={rowButtonVariant}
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
            isContained={useStudioV2Layout}
            size={size}
            divider='None'
            className={rowClassName}
            leading={
              <ActionLeadingIcon
                name='icon-regular-globe-detailed'
                useStudioV2Layout={useStudioV2Layout}
              />
            }
            trailing={
              <Button
                type='button'
                variant={rowButtonVariant}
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
        <div
          className={
            onImproveGameDetails === undefined
              ? 'flex gap-large'
              : 'grid gap-large [grid-template-columns:repeat(2,minmax(0,1fr))] [grid-auto-rows:1fr]'
          }>
          <GrowAudienceCard
            title={translateWithNamespace(PublishingNamespace, 'Action.PromoteWithAds')}
            description={translateWithNamespace(
              PublishingNamespace,
              'Description.PromoteWithTargetedAds',
            )}
            onSelect={onPromoteWithAds}
            useStudioV2Layout={useStudioV2Layout}
          />
          {!isAllAges && (
            <GrowAudienceCard
              title={translateWithNamespace(PublishingNamespace, 'Action.ReachPlayersUnder16')}
              description={translateWithNamespace(
                PublishingNamespace,
                'Description.ReachPlayersUnder16',
              )}
              onSelect={onReachPlayersUnder16}
              useStudioV2Layout={useStudioV2Layout}
            />
          )}
          {onImproveGameDetails !== undefined && (
            <GrowAudienceCard
              title={translateWithNamespace(PublishingNamespace, 'Action.ImproveGameDetails')}
              description={translateWithNamespace(
                PublishingNamespace,
                'Description.ImproveGameDetails',
              )}
              onSelect={onImproveGameDetails}
              useStudioV2Layout={useStudioV2Layout}
            />
          )}
        </div>
      )}
    </section>
  );
};

export default PublishStatusActionList;
