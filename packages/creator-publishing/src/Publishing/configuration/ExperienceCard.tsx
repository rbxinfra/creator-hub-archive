import React, { type FunctionComponent } from 'react';
import { Button, Icon, Media } from '@rbx/foundation-ui';
import { Translate } from '@rbx/intl';
import { PublishStatusVariant, type TPublishStatusVariant } from '../status/PublishStatus';

type TExperience = {
  name?: string;
  creator?: {
    name?: string;
    hasVerifiedBadge?: boolean;
  };
};

export const ExperienceCardVariant = {
  Standard: 'Standard',
  Banner: 'Banner',
  Web: 'Web',
} as const;

export type TExperienceCardProps = {
  experience: TExperience;
  onEdit: VoidFunction;
  iconUrl?: string;
} & (
  | {
      variant?: typeof ExperienceCardVariant.Standard;
      bannerImageUrl?: never;
      publishStatusVariant?: never;
    }
  | {
      variant: typeof ExperienceCardVariant.Banner;
      bannerImageUrl: string;
      publishStatusVariant?: never;
    }
  | {
      variant: typeof ExperienceCardVariant.Web;
      bannerImageUrl?: never;
      publishStatusVariant: TPublishStatusVariant;
    }
);

const publishStatusHeadingKeys = {
  [PublishStatusVariant.PrivateNoPlaytesters]: 'Heading.ReadyToTest',
  [PublishStatusVariant.PrivatePlaytesters]: 'Heading.ReadyToTestCollaborators',
  [PublishStatusVariant.PublicAges16Plus]: 'Heading.LiveForAges16Plus',
  [PublishStatusVariant.PublicAllAges]: 'Heading.LiveForEveryone',
} as const satisfies Record<TPublishStatusVariant, string>;

const ExperienceCard: FunctionComponent<TExperienceCardProps> = (props) => {
  const { experience, onEdit, iconUrl } = props;

  if (props.variant === ExperienceCardVariant.Web) {
    return (
      <div className='flex items-center gap-xlarge'>
        {iconUrl ? (
          <Media
            src={iconUrl}
            alt={experience.name ?? ''}
            aspectRatio='1:1'
            className='size-full'
            containerClassName='size-2600 shrink-0 radius-medium'
          />
        ) : (
          <div className='flex size-2600 shrink-0 items-center justify-center radius-medium bg-shift-200'>
            <Icon name='icon-regular-tilt' size='Large' className='content-emphasis' />
          </div>
        )}
        <div className='flex min-width-0 grow flex-col'>
          <span className='text-truncate-split text-body-large content-muted'>
            {experience.name ?? (
              <Translate
                translationKey='Label.UntitledExperience'
                namespace='CreatorDashboard.Publishing'
              />
            )}
          </span>
          <span className='text-truncate-split text-heading-small content-emphasis'>
            <Translate
              translationKey={publishStatusHeadingKeys[props.publishStatusVariant]}
              namespace='CreatorDashboard.Publishing'
            />
          </span>
        </div>
        <Button variant='Utility' size='XSmall' type='button' onClick={onEdit}>
          <Translate translationKey='Action.EditDetails' namespace='CreatorDashboard.Publishing' />
        </Button>
      </div>
    );
  }

  const isBanner = props.variant === ExperienceCardVariant.Banner;

  return (
    <div className='flex flex-col stroke-thin radius-large stroke-default clip'>
      {isBanner && <img src={props.bannerImageUrl} alt='' />}
      <div className='flex padding-medium gap-medium items-center'>
        {iconUrl ? (
          <img
            src={iconUrl}
            alt={experience.name ?? ''}
            className='size-1200 radius-medium [object-fit:cover]'
          />
        ) : (
          <div className='flex size-1200 items-center justify-center radius-medium bg-shift-200'>
            <Icon name='icon-regular-tilt' size='Large' className='content-emphasis' />
          </div>
        )}
        <div className='flex flex-col grow'>
          <div className='flex gap-small'>
            <span className='text-title-medium'>{experience.name}</span>
          </div>
          <span className='flex items-center gap-xsmall'>
            <span className='text-truncate-split text-body-small'>{experience.creator?.name}</span>
            {experience.creator?.hasVerifiedBadge === true && (
              <Icon name='icon-filled-verified-mono' size='Small' className='content-link' />
            )}
          </span>
        </div>
        <Button variant='Utility' size='XSmall' type='button' onClick={onEdit}>
          <Translate translationKey='Action.Edit' namespace='CreatorDashboard.Publishing' />
        </Button>
      </div>
    </div>
  );
};

export default ExperienceCard;
