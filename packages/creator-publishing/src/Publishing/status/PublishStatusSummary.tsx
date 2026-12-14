import React, {
  type FunctionComponent,
  type ReactNode,
  useCallback,
  useEffect,
  useState,
} from 'react';
import {
  Button,
  clsx,
  Icon,
  IconButton,
  Link,
  Media,
  Menu,
  MenuItem,
  MenuSection,
  Popover,
  PopoverContent,
  PopoverTrigger,
} from '@rbx/foundation-ui';
import { Translate, useTranslation } from '@rbx/intl';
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
  useCreatorHubStatusLayout?: boolean;
  onManageAccess?: VoidFunction;
  /** Ready to test hides Manage access only while unrated. Content May Vary is rated. */
  isUnrated?: boolean;
  /** Hides playtest/edit/copy and the Creator Hub overflow menu. Manage access stays up when passed. */
  hideActions?: boolean;
  /** Hides the experience icon without hiding the status icon beside the heading. */
  hideExperienceIcon?: boolean;
  /** Hides the copy game link button while keeping other status actions available. */
  hideGameLink?: boolean;
  subtitle?: ReactNode;
  /** Public studio status hides Edit details while game details are still the defaults. */
  hideEditDetails?: boolean;
  /** Creator Hub only: the experience was sequestered for a policy violation. */
  isRestricted?: boolean;
  useStudioV2Layout?: boolean;
};

const reportAppealsUrl = `https://www.${process.env.robloxSiteDomain}/report-appeals`;

const PublishingNamespace = 'CreatorDashboard.Publishing';
const ControlsNamespace = 'CreatorDashboard.Controls';
const AudienceReachNamespace = 'CreatorDashboard.AudienceReach';
const CopiedFeedbackDurationMs = 2000;

// Keyed by literal rather than PublishStatusVariant so this stays a type-only import of
// PublishStatus, which renders this component. `satisfies` still enforces exhaustiveness.
const headingKeys = {
  PrivateNoPlaytesters: 'Heading.ReadyToTest',
  PrivatePlaytesters: 'Heading.ReadyToTest',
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
  PrivateNoPlaytesters: 'Label.AvailableForCollaborators',
  PrivatePlaytesters: 'Label.AvailableForTesters',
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
  useCreatorHubStatusLayout = false,
  onManageAccess,
  isUnrated = false,
  hideActions = false,
  hideExperienceIcon = false,
  hideGameLink = false,
  subtitle,
  hideEditDetails = false,
  isRestricted = false,
  useStudioV2Layout = false,
}) => {
  const isUnplayable = useCreatorHubStatusLayout && isRestricted;
  const { translateWithNamespace } = useTranslation();
  const [hasCopiedExperienceUrl, setHasCopiedExperienceUrl] = useState(false);
  const [isActionsMenuOpen, setIsActionsMenuOpen] = useState(false);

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

  const handlePlaytestSelect = useCallback(() => {
    if (experienceUrl !== undefined) {
      onPlaytest(experienceUrl);
    }
    setIsActionsMenuOpen(false);
  }, [experienceUrl, onPlaytest]);

  const handleEditDetailsSelect = useCallback(() => {
    onEditDetails();
    setIsActionsMenuOpen(false);
  }, [onEditDetails]);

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
  const showInlineActions =
    !hideActions && !useCreatorHubStatusLayout && (isPrivate || !hideGameLink || !hideEditDetails);
  const isCreatorHubPublic = useCreatorHubStatusLayout && !isPrivate;
  const editDetailsLabel = translateWithNamespace(PublishingNamespace, 'Action.EditDetails');
  const copyGameLinkLabel = translateWithNamespace(PublishingNamespace, 'Action.CopyGameLink');
  const copiedLabel = translateWithNamespace(PublishingNamespace, 'Action.Copied');
  const moreOptionsLabel = translateWithNamespace(ControlsNamespace, 'Action.MoreOptions');
  const useLargeIcon = !isPrivate;
  const iconFrameClass = clsx(
    'shrink-0 radius-medium',
    useLargeIcon
      ? 'size-2600 [.studio-webview_&]:size-2300'
      : 'size-1200 [.studio-webview_&]:size-1000',
    useStudioV2Layout
      ? 'stroke-standard stroke-muted'
      : !useLargeIcon && 'stroke-thin stroke-muted',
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
        size={useLargeIcon ? 'Large' : 'Small'}
        className='content-emphasis'
      />
    </div>
  );

  return (
    <section
      className={clsx(
        '[.studio-webview_&]:padding-top-none',
        !useCreatorHubStatusLayout && 'padding-top-small',
        isCreatorHubPublic && !hideExperienceIcon
          ? 'grid width-full [grid-template-columns:auto_minmax(0,1fr)_auto] items-center gap-small'
          : clsx(
              'flex',
              useCreatorHubStatusLayout && 'width-full',
              isPrivate ? 'items-start' : 'items-center',
              isPrivate && !useStudioV2Layout ? 'gap-large' : 'gap-xlarge',
            ),
      )}>
      {!hideExperienceIcon && isPrivate && !hideActions ? (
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
      ) : !hideExperienceIcon ? (
        icon
      ) : null}

      <div
        className={clsx(
          'flex min-width-0 flex-col items-start gap-small',
          useCreatorHubStatusLayout && 'grow',
          useStudioV2Layout && !isPrivate && 'padding-top-small',
        )}>
        <div
          className={clsx(
            'min-width-0 width-full',
            !isPrivate || isUnplayable
              ? 'grid [grid-template-columns:auto_minmax(0,1fr)] items-center gap-x-small gap-y-xsmall'
              : 'flex flex-col gap-xsmall',
          )}>
          {(isUnplayable || !isPrivate) && (
            // Pinned to the top of the row and sized to one heading line (`1lh`) so the icon centers
            // on the first line of a wrapped heading instead of the whole heading block.
            <span className='flex shrink-0 items-center self-start height-[1lh] text-heading-small [.studio-webview_&]:text-title-large'>
              {isUnplayable ? (
                <Icon name='icon-filled-circle-x' className='content-system-alert shrink-0' />
              ) : (
                <Icon name='icon-filled-circle-check' className='content-system-success shrink-0' />
              )}
            </span>
          )}
          <h1 className='text-title-large text-wrap content-emphasis margin-none min-width-0'>
            {isUnplayable ? (
              <Translate
                translationKey='Heading.ExperienceUnplayable'
                namespace={PublishingNamespace}
                args={{ experienceName: experience.name ?? '' }}
              />
            ) : (
              translateWithNamespace(PublishingNamespace, headingKeys[variant], {
                experienceName: experience.name ?? '',
              })
            )}
          </h1>
          {subtextKey && !isUnplayable && (
            <span className='text-body-small content-muted text-truncate-end'>
              {translateWithNamespace(PublishingNamespace, subtextKey)}
            </span>
          )}
          {isUnplayable && (
            <span className='[grid-column:2] text-body-medium content-default'>
              <span>
                {translateWithNamespace(AudienceReachNamespace, 'Description.GameUnplayable')}{' '}
              </span>
              <Link
                href={reportAppealsUrl}
                target='_blank'
                rel='noopener noreferrer'
                underline='always'
                isExternal={false}>
                {translateWithNamespace(AudienceReachNamespace, 'Action.ViewViolation')}
              </Link>
            </span>
          )}
          {useCreatorHubStatusLayout && !isPrivate && !isUnplayable && !subtitle && (
            <span className='[grid-column:2] text-body-medium content-default'>
              {translateWithNamespace(
                AudienceReachNamespace,
                'Description.MaturityRestrictionsApply',
              )}
            </span>
          )}
          {subtitle && (
            <div className={clsx('min-width-0', (!isPrivate || isUnplayable) && '[grid-column:2]')}>
              {subtitle}
            </div>
          )}
        </div>

        {showInlineActions && (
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
                {experienceUrl && !hideGameLink && (
                  <Button
                    type='button'
                    variant='Standard'
                    size='XSmall'
                    className='min-width-[118px] max-width-full shrink-0'
                    icon={
                      hasCopiedExperienceUrl
                        ? 'icon-filled-circle-check'
                        : useStudioV2Layout
                          ? 'icon-filled-chain-link'
                          : 'icon-regular-chain-link'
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
                        className={clsx(
                          'text-truncate-end',
                          !hasCopiedExperienceUrl && 'invisible',
                        )}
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
                )}
                {!hideEditDetails && (
                  <Button type='button' variant='Standard' size='XSmall' onClick={onEditDetails}>
                    {editDetailsLabel}
                  </Button>
                )}
              </>
            )}
          </div>
        )}
      </div>
      {useCreatorHubStatusLayout && onManageAccess !== undefined && !(isPrivate && isUnrated) ? (
        <Button type='button' variant='Standard' size='Medium' onClick={onManageAccess}>
          <Translate translationKey='Action.ManageAccess' namespace={PublishingNamespace} />
        </Button>
      ) : undefined}
      {!hideActions && useCreatorHubStatusLayout && isPrivate ? (
        <Popover open={isActionsMenuOpen} onOpenChange={setIsActionsMenuOpen}>
          <PopoverTrigger asChild>
            <IconButton
              type='button'
              icon='icon-filled-three-dots-horizontal'
              ariaLabel={moreOptionsLabel}
              variant='Utility'
              size='Small'
              isCircular
            />
          </PopoverTrigger>
          <PopoverContent side='bottom' align='end' ariaLabel={moreOptionsLabel}>
            <Menu size='Medium' className='min-width-[280px]'>
              <MenuSection>
                <MenuItem
                  value='playtest'
                  title={translateWithNamespace(PublishingNamespace, 'Action.Playtest')}
                  disabled={experienceUrl === undefined}
                  onSelect={handlePlaytestSelect}
                />
                <MenuItem
                  value='edit-details'
                  title={editDetailsLabel}
                  onSelect={handleEditDetailsSelect}
                />
              </MenuSection>
            </Menu>
          </PopoverContent>
        </Popover>
      ) : undefined}
    </section>
  );
};

export default PublishStatusSummary;
