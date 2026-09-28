import React, { type FunctionComponent, useCallback, useEffect, useState } from 'react';
import { Button, clsx, Icon, IconButton, Media } from '@rbx/foundation-ui';
import { useTranslation } from '@rbx/intl';
import type { TPublishStatusVariant } from './PublishStatus';

type TExperience = {
  name?: string;
};

type TPublishStatusSummaryProps = {
  experience: TExperience;
  iconUrl: string | undefined;
  experienceUrl: string | undefined;
  variant: TPublishStatusVariant;
  isPrivate: boolean;
  onEditDetails: VoidFunction;
  onPlaytest: (experienceUrl: string) => void;
};

const PublishingNamespace = 'CreatorDashboard.Publishing';
const ControlsNamespace = 'CreatorDashboard.Controls';
const CopiedFeedbackDurationMs = 2000;

// Keyed by literal rather than PublishStatusVariant so this stays a type-only import of
// PublishStatus, which renders this component. `satisfies` still enforces exhaustiveness.
const headingKeys = {
  PrivateNoPlaytesters: 'Heading.ReadyToTest',
  PrivatePlaytesters: 'Heading.ReadyToTestCollaborators',
  PublicAges5Plus: 'Heading.LiveForAges5Plus',
  PublicAges9Plus: 'Heading.LiveForAges9Plus',
  PublicAges13Plus: 'Heading.LiveForAges13Plus',
  PublicAges16Plus: 'Heading.LiveForAges16Plus',
  PublicAges16PlusAndTrustedFriends: 'Heading.LiveForAges16PlusAndTrustedFriends',
  PublicAges17Plus: 'Heading.LiveForAges17Plus',
  PublicAges18Plus: 'Heading.LiveForAges18Plus',
  PublicAllAges: 'Heading.LiveForEveryone',
} as const satisfies Record<TPublishStatusVariant, string>;

const subtextKeys = {
  PrivateNoPlaytesters: 'Label.AvailableForTesters',
  PrivatePlaytesters: undefined,
  PublicAges5Plus: undefined,
  PublicAges9Plus: undefined,
  PublicAges13Plus: undefined,
  PublicAges16Plus: undefined,
  PublicAges16PlusAndTrustedFriends: undefined,
  PublicAges17Plus: undefined,
  PublicAges18Plus: undefined,
  PublicAllAges: undefined,
} as const satisfies Record<TPublishStatusVariant, string | undefined>;

const PublishStatusSummary: FunctionComponent<TPublishStatusSummaryProps> = ({
  experience,
  iconUrl,
  experienceUrl,
  variant,
  isPrivate,
  onEditDetails,
  onPlaytest,
}) => {
  const { translateWithNamespace } = useTranslation();
  const [hasCopiedExperienceUrl, setHasCopiedExperienceUrl] = useState(false);

  const handleCopyExperienceUrl = useCallback(async () => {
    if (!experienceUrl) {
      return;
    }
    try {
      await navigator.clipboard.writeText(experienceUrl);
      setHasCopiedExperienceUrl(true);
    } catch {
      // Clipboard API unavailable or denied — silently ignore.
    }
  }, [experienceUrl]);

  useEffect(() => {
    if (!hasCopiedExperienceUrl) {
      return undefined;
    }
    const timeoutId = window.setTimeout(() => {
      setHasCopiedExperienceUrl(false);
    }, CopiedFeedbackDurationMs);
    return () => {
      window.clearTimeout(timeoutId);
    };
  }, [hasCopiedExperienceUrl]);

  const subtextKey = subtextKeys[variant];
  const editDetailsLabel = translateWithNamespace(PublishingNamespace, 'Action.EditDetails');
  const copyGameLinkLabel = translateWithNamespace(PublishingNamespace, 'Action.CopyGameLink');
  const copiedLabel = translateWithNamespace(PublishingNamespace, 'Action.Copied');
  const iconFrameClass = clsx(
    'shrink-0 radius-medium',
    isPrivate
      ? 'size-1200 stroke-thin stroke-muted [.studio-webview_&]:size-1000'
      : 'size-2600 [.studio-webview_&]:size-2300',
  );

  const icon = iconUrl ? (
    <Media
      src={iconUrl}
      alt={experience.name ?? ''}
      aspectRatio='1:1'
      className='size-full'
      containerClassName={iconFrameClass}
    />
  ) : (
    <div className={clsx('flex items-center justify-center bg-shift-200', iconFrameClass)}>
      <Icon
        name='icon-regular-tilt'
        size={isPrivate ? 'Small' : 'Large'}
        className='content-emphasis'
      />
    </div>
  );

  return (
    <section
      className={clsx(
        'flex padding-top-small [.studio-webview_&]:padding-top-none',
        isPrivate ? 'items-start gap-large' : 'items-center gap-xlarge',
      )}>
      {isPrivate ? (
        // The icon is a second affordance for editing game details, per the design annotation. The
        // wrapper centers the pencil over it and keeps it hidden until hover or focus; the button
        // cannot position itself, since its own `relative` beats an `absolute` passed to className.
        <div className='relative shrink-0'>
          {icon}
          <span className='absolute inset-[0] flex items-center justify-center opacity-[0] transition-opacity hover:opacity-[1] focus-within:opacity-[1]'>
            <IconButton
              type='button'
              icon='icon-regular-pencil'
              ariaLabel={editDetailsLabel}
              variant='OverMedia'
              size='Small'
              isCircular
              onClick={onEditDetails}
            />
          </span>
        </div>
      ) : (
        icon
      )}

      <div className='flex min-width-0 flex-col items-start gap-small'>
        <div className='flex min-width-0 width-full flex-col gap-xsmall'>
          <div className='flex gap-small items-center'>
            {!isPrivate && (
              <Icon name='icon-filled-circle-check' className='content-system-success shrink-0' />
            )}
            <h1 className='text-heading-small [.studio-webview_&]:text-title-large content-emphasis margin-none min-width-0'>
              {translateWithNamespace(PublishingNamespace, headingKeys[variant], {
                experienceName: experience.name ?? '',
              })}
            </h1>
          </div>
          {subtextKey && (
            <span className='text-body-large [.studio-webview_&]:text-body-small content-muted text-truncate-end'>
              {translateWithNamespace(PublishingNamespace, subtextKey)}
            </span>
          )}
        </div>

        {(isPrivate || experienceUrl) && (
          <div className='flex gap-small'>
            {isPrivate ? (
              <>
                {experienceUrl && (
                  <Button
                    type='button'
                    variant='Standard'
                    size='XSmall'
                    onClick={() => onPlaytest(experienceUrl)}>
                    {translateWithNamespace(PublishingNamespace, 'Action.Playtest')}
                  </Button>
                )}
                <Button type='button' variant='Standard' size='XSmall' onClick={onEditDetails}>
                  {editDetailsLabel}
                </Button>
              </>
            ) : (
              <>
                <Button
                  type='button'
                  variant='Standard'
                  size='XSmall'
                  className='min-width-[118px] max-width-full shrink-0'
                  icon={
                    hasCopiedExperienceUrl ? 'icon-filled-circle-check' : 'icon-regular-chain-link'
                  }
                  aria-label={
                    hasCopiedExperienceUrl
                      ? copiedLabel
                      : `${translateWithNamespace(ControlsNamespace, 'Action.Copy')} ${experienceUrl}`
                  }
                  onClick={handleCopyExperienceUrl}>
                  <span className='inline-grid max-width-full'>
                    <span
                      aria-hidden={!hasCopiedExperienceUrl}
                      className={clsx('text-truncate-end', !hasCopiedExperienceUrl && 'invisible')}
                      style={{ gridArea: '1 / 1' }}>
                      {copiedLabel}
                    </span>
                    <span
                      aria-hidden={hasCopiedExperienceUrl}
                      className={clsx('text-truncate-end', hasCopiedExperienceUrl && 'invisible')}
                      style={{ gridArea: '1 / 1' }}>
                      {copyGameLinkLabel}
                    </span>
                  </span>
                </Button>
                <Button type='button' variant='Standard' size='XSmall' onClick={onEditDetails}>
                  {editDetailsLabel}
                </Button>
              </>
            )}
          </div>
        )}
      </div>
    </section>
  );
};

export default PublishStatusSummary;
