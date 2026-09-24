import React, { type FunctionComponent } from 'react';
import { Button, Link } from '@rbx/foundation-ui';
import { useTranslation } from '@rbx/intl';
import PublishingErrorAlert from '../PublishingErrorAlert';
import PublishStatusActionList from './PublishStatusActionList';
import PublishStatusSummary from './PublishStatusSummary';

type TExperience = {
  name?: string;
};

export const PublishStatusVariant = {
  PrivateNoPlaytesters: 'PrivateNoPlaytesters',
  PrivatePlaytesters: 'PrivatePlaytesters',
  PublicAges16Plus: 'PublicAges16Plus',
  PublicAllAges: 'PublicAllAges',
} as const;

export type TPublishStatusVariant =
  (typeof PublishStatusVariant)[keyof typeof PublishStatusVariant];

/** The public states, which differ by the audience the experience already reaches. */
export type TPublicPublishStatusVariant =
  | typeof PublishStatusVariant.PublicAges16Plus
  | typeof PublishStatusVariant.PublicAllAges;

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
  onClose: VoidFunction;
  onEditDetails: VoidFunction;
  onInvitePlaytesters: VoidFunction;
  onManagePlaytesters: VoidFunction;
  onPublishPublicly: VoidFunction;
  onPromoteWithAds: VoidFunction;
  onReachPlayersUnder16: VoidFunction;
  onManageReach: VoidFunction;
  onPlaytest: (experienceUrl: string) => void;
};

const PublishingNamespace = 'CreatorDashboard.Publishing';
const headingKeys = {
  [PublishStatusVariant.PrivateNoPlaytesters]: 'Heading.ReadyToTest',
  [PublishStatusVariant.PrivatePlaytesters]: 'Heading.ReadyToTestCollaborators',
  [PublishStatusVariant.PublicAges16Plus]: 'Heading.LiveForAges16Plus',
  [PublishStatusVariant.PublicAllAges]: 'Heading.LiveForEveryone',
} as const satisfies Record<TPublishStatusVariant, string>;

const subtextKeys = {
  [PublishStatusVariant.PrivateNoPlaytesters]: 'Label.AvailableForTesters',
  [PublishStatusVariant.PrivatePlaytesters]: undefined,
  [PublishStatusVariant.PublicAges16Plus]: undefined,
  [PublishStatusVariant.PublicAllAges]: undefined,
} as const satisfies Record<TPublishStatusVariant, string | undefined>;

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
  onClose,
  onEditDetails,
  onInvitePlaytesters,
  onManagePlaytesters,
  onPublishPublicly,
  onPromoteWithAds,
  onReachPlayersUnder16,
  onManageReach,
  onPlaytest,
}) => {
  const { translateWithNamespace } = useTranslation();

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
            heading={translateWithNamespace(PublishingNamespace, headingKeys[variant], {
              experienceName: experience.name ?? '',
            })}
            subtext={
              subtextKeys[variant]
                ? translateWithNamespace(PublishingNamespace, subtextKeys[variant])
                : undefined
            }
            isPrivate={isPrivate}
            onEditDetails={onEditDetails}
            onPlaytest={onPlaytest}
          />

          <PublishStatusActionList
            isPrivate={isPrivate}
            hasPlaytesters={hasPlaytesters}
            isAllAges={isAllAges}
            isPublishing={isPublishing}
            canInvitePlaytesters={canInvitePlaytesters}
            isAgeEstimationVerified={isAgeEstimationVerified}
            isGroupOwned={isGroupOwned}
            onInvitePlaytesters={onInvitePlaytesters}
            onManagePlaytesters={onManagePlaytesters}
            onPublishPublicly={onPublishPublicly}
            onPromoteWithAds={onPromoteWithAds}
            onReachPlayersUnder16={onReachPlayersUnder16}
          />
        </div>
      </div>

      <footer className='flex shrink-0 items-center gap-medium padding-large [.studio-webview_&]:padding-x-xxlarge [.studio-webview_&]:padding-y-none'>
        <div className='flex grow items-center'>
          {!isPrivate && (
            <Link
              as='button'
              type='button'
              size='Small'
              color='Standard'
              underline='always'
              isExternal
              className='[.studio-webview_&]:content-muted'
              onClick={onManageReach}>
              {translateWithNamespace(PublishingNamespace, 'Action.ManageReachOnCreatorHub')}
            </Link>
          )}
        </div>
        <Button
          type='button'
          variant={isPrivate ? 'Standard' : 'Emphasis'}
          size='Small'
          onClick={onClose}>
          {translateWithNamespace(PublishingNamespace, isPrivate ? 'Action.Done' : 'Action.Close')}
        </Button>
      </footer>
    </main>
  );
};

export default PublishStatus;
