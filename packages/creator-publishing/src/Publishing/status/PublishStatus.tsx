import React, { type FunctionComponent, useCallback } from 'react';
import { Button, Checkbox, clsx, Link } from '@rbx/foundation-ui';
import { useTranslation } from '@rbx/intl';
import type { TGameDetailsFulfillment } from '../game-details/useGameDetailsComplete';
import PublishingErrorAlert from '../PublishingErrorAlert';
import PublishStatusActionList from './PublishStatusActionList';
import PublishStatusSummary from './PublishStatusSummary';

type TExperience = {
  name?: string;
};

export const PublishStatusVariant = {
  PrivateNoPlaytesters: 'PrivateNoPlaytesters',
  PrivatePlaytesters: 'PrivatePlaytesters',
  PublicAges5Plus: 'PublicAges5Plus',
  PublicAges9Plus: 'PublicAges9Plus',
  PublicAges13Plus: 'PublicAges13Plus',
  PublicAges16Plus: 'PublicAges16Plus',
  PublicAges16PlusAndTrustedFriends: 'PublicAges16PlusAndTrustedFriends',
  PublicAges17Plus: 'PublicAges17Plus',
  PublicAges18Plus: 'PublicAges18Plus',
  PublicAllAges: 'PublicAllAges',
} as const;

export type TPublishStatusVariant =
  (typeof PublishStatusVariant)[keyof typeof PublishStatusVariant];

/** The public states, which differ by the audience the experience already reaches. */
export type TPublicPublishStatusVariant = Exclude<
  TPublishStatusVariant,
  typeof PublishStatusVariant.PrivateNoPlaytesters | typeof PublishStatusVariant.PrivatePlaytesters
>;

export type TPublishStatusProps = {
  experience: TExperience;
  iconUrl: string | undefined;
  experienceUrl: string | undefined;
  variant: TPublishStatusVariant;
  isPrivate: boolean;
  hasPlaytesters: boolean;
  isAllAges: boolean;
  isPublishing?: boolean;
  publishErrorKey?: string;
  canInvitePlaytesters: boolean;
  isAgeEstimationVerified: boolean;
  isGroupOwned?: boolean;
  isGroupTesterManagementEnabled?: boolean;
  onClose: VoidFunction;
  onEditDetails: VoidFunction;
  onInvitePlaytesters: VoidFunction;
  onManagePlaytesters: VoidFunction;
  onManageGroupPlaytesters: VoidFunction;
  onPublishPublicly: VoidFunction;
  onPromoteWithAds: VoidFunction;
  onReachPlayersUnder16: VoidFunction;
  onManageReach: VoidFunction;
  onPlaytest: (experienceUrl: string) => void;
  doNotShowPublishingModalAgain?: boolean;
  onDoNotShowPublishingModalAgain?: (doNotShowPublishingModalAgain: boolean) => void;
  useStudioV2Layout?: boolean;
  /**
   * Public status hides Edit details while this is pending or incomplete, and shows the improve
   * card only once it settles incomplete. An error keeps Edit details available.
   */
  gameDetailsFulfillment?: TGameDetailsFulfillment;
};

const PublishingNamespace = 'CreatorDashboard.Publishing';

const PublishStatus: FunctionComponent<TPublishStatusProps> = ({
  experience,
  iconUrl,
  experienceUrl,
  variant,
  isPrivate,
  hasPlaytesters,
  isAllAges,
  isPublishing = false,
  publishErrorKey,
  canInvitePlaytesters,
  isAgeEstimationVerified,
  isGroupOwned = false,
  isGroupTesterManagementEnabled = false,
  onClose,
  onEditDetails,
  onInvitePlaytesters,
  onManagePlaytesters,
  onManageGroupPlaytesters,
  onPublishPublicly,
  onPromoteWithAds,
  onReachPlayersUnder16,
  onManageReach,
  onPlaytest,
  doNotShowPublishingModalAgain = false,
  onDoNotShowPublishingModalAgain,
  useStudioV2Layout = false,
  gameDetailsFulfillment = 'complete',
}) => {
  const { translateWithNamespace } = useTranslation();
  const handleDoNotShowPublishingModalAgainChange = useCallback(
    (isChecked: boolean | 'indeterminate') => {
      const nextValue = isChecked === true;
      onDoNotShowPublishingModalAgain?.(nextValue);
    },
    [onDoNotShowPublishingModalAgain],
  );

  return (
    <main className='flex height-[560px] max-width-[640px] flex-col'>
      <div data-publishing-transition-content className='min-height-0 grow scroll-y'>
        <div className='flex min-height-full flex-col gap-xxlarge padding-x-large [.studio-webview_&]:padding-x-xxlarge'>
          {publishErrorKey !== undefined && (
            <PublishingErrorAlert translationKey={publishErrorKey} />
          )}
          <PublishStatusSummary
            experience={experience}
            iconUrl={iconUrl}
            experienceUrl={experienceUrl}
            variant={variant}
            isPrivate={isPrivate}
            onEditDetails={onEditDetails}
            onPlaytest={onPlaytest}
            useStudioV2Layout={useStudioV2Layout}
            hideEditDetails={
              !isPrivate &&
              gameDetailsFulfillment !== 'complete' &&
              gameDetailsFulfillment !== 'error'
            }
          />

          <PublishStatusActionList
            isPrivate={isPrivate}
            hasPlaytesters={hasPlaytesters}
            isAllAges={isAllAges}
            isPublishing={isPublishing}
            canInvitePlaytesters={canInvitePlaytesters}
            isAgeEstimationVerified={isAgeEstimationVerified}
            isGroupOwned={isGroupOwned}
            isGroupTesterManagementEnabled={isGroupTesterManagementEnabled}
            onInvitePlaytesters={onInvitePlaytesters}
            onManagePlaytesters={onManagePlaytesters}
            onManageGroupPlaytesters={onManageGroupPlaytesters}
            onPublishPublicly={onPublishPublicly}
            onPromoteWithAds={onPromoteWithAds}
            onReachPlayersUnder16={onReachPlayersUnder16}
            useStudioV2Layout={useStudioV2Layout}
            onImproveGameDetails={
              !isPrivate && gameDetailsFulfillment === 'incomplete' ? onEditDetails : undefined
            }
          />
        </div>
      </div>

      <footer
        className={clsx(
          'flex shrink-0 items-center gap-small padding-large [.studio-webview_&]:padding-x-xxlarge',
          useStudioV2Layout
            ? '[.studio-webview_&]:padding-top-medium [.studio-webview_&]:padding-bottom-none'
            : '[.studio-webview_&]:padding-y-none',
        )}>
        {onDoNotShowPublishingModalAgain !== undefined && (
          <Checkbox
            size='Small'
            placement='Start'
            label={translateWithNamespace(PublishingNamespace, 'Label.DontShowAgain')}
            isChecked={doNotShowPublishingModalAgain}
            onCheckedChange={handleDoNotShowPublishingModalAgainChange}
          />
        )}
        <div className='flex grow items-center'>
          {!isPrivate && (
            <Link
              as='button'
              type='button'
              size='Small'
              color='Standard'
              underline='always'
              isExternal={useStudioV2Layout}
              className={useStudioV2Layout ? undefined : '[.studio-webview_&]:content-muted'}
              onClick={onManageReach}>
              {translateWithNamespace(PublishingNamespace, 'Action.ManageReachOnCreatorHub')}
            </Link>
          )}
        </div>
        <Button
          type='button'
          variant={useStudioV2Layout && !isPrivate ? 'Emphasis' : 'Standard'}
          size='Small'
          onClick={onClose}>
          {translateWithNamespace(PublishingNamespace, isPrivate ? 'Action.Done' : 'Action.Close')}
        </Button>
      </footer>
    </main>
  );
};

export default PublishStatus;
