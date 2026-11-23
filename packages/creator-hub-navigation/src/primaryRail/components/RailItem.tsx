import React, { useCallback } from 'react';
import Link from 'next/link';
import { Button, Grow, Tooltip, Typography } from '@rbx/ui';
import { useRailContext } from '../../layout/providers/RailProvider';
import isModifiedClick from '../../utils/isModifiedClick';
import withNavAdornmentSize from '../../utils/withNavAdornmentSize';
import useRailStyles from './Rail.styles';

type TRailItemProps = {
  icon: React.ReactNode;
  active?: boolean;
  activeIcon?: React.ReactNode;
  label?: React.ReactNode;
  ariaLabel?: string;
  /** Tooltip and accessible name while the row is icon-only. Falls back to `label`. */
  tooltip?: string;
  adornment?: React.ReactNode;
  bottom?: boolean;
  compact?: boolean;
  fixedIcon?: boolean;
  iconOnlyHover?: boolean;
  /** When true, skips the built-in WebBlox tooltip (e.g. when a Foundation Tooltip wraps this item). */
  disableTooltip?: boolean;
  onClick: React.MouseEventHandler<HTMLButtonElement>;
  href?: string;
  enableAnimation?: boolean;
};

const RailItem = React.forwardRef<HTMLDivElement, TRailItemProps>(function RailItem(
  {
    onClick,
    icon,
    active = false,
    activeIcon,
    label,
    ariaLabel,
    tooltip,
    adornment,
    compact = false,
    bottom = false,
    fixedIcon = false,
    iconOnlyHover = false,
    disableTooltip = false,
    enableAnimation = false,
    href,
  },
  ref,
) {
  const { enableCollapsedLabels, iconOnly, isReady, shouldAnimate } = useRailContext();
  const hideLabel = compact || iconOnly || fixedIcon;
  const showCaption = enableCollapsedLabels && hideLabel;
  const useIconStyle = hideLabel && !enableCollapsedLabels;
  // Keep tooltips off during rail transitions so they don't open mid-animation.
  const iconOnlyLabel = tooltip ?? (typeof label === 'string' ? label : undefined);
  const showTooltip =
    !disableTooltip && (useIconStyle || showCaption) && !shouldAnimate && Boolean(iconOnlyLabel);
  const {
    cx,
    classes: {
      railItem,
      railItemBottom,
      railItemWrapper,
      railItemWrapperLabels,
      railItemWrapperCaption,
      railItemWrapperTransition,
      railItemNoHover,
      railItemIconOnly,
      railItemLabels,
      railItemCaption,
      railItemTransition,
      startIcon,
      labelTransition,
      labelHidden,
      labelInIconRow,
      labelResizing,
      label: labelClass,
      caption,
      captionTransition,
      captionHidden,
    },
  } = useRailStyles();

  const onClickWrapper: React.MouseEventHandler<HTMLButtonElement> = useCallback(
    (e) => {
      if (href && isModifiedClick(e)) {
        return;
      }
      onClick(e);
    },
    [href, onClick],
  );

  const startIconEl = active && activeIcon ? activeIcon : icon;

  const buttonProps = {
    onClick: onClickWrapper,
    variant: 'text',
    disableRipple: true,
    'aria-label': ariaLabel ?? (useIconStyle ? iconOnlyLabel : undefined),
    classes: {
      root: cx({
        [railItemIconOnly]: useIconStyle,
        [railItem]: !useIconStyle,
        [railItemLabels]: enableCollapsedLabels,
        [railItemCaption]: showCaption,
        [railItemTransition]: enableAnimation,
        [railItemNoHover]: !iconOnlyHover,
        'radius-medium hover:bg-shift-200 active:bg-shift-300': iconOnlyHover && !active,
        'radius-medium bg-shift-200 hover:bg-shift-300 active:bg-shift-300':
          iconOnlyHover && active,
      }),
      startIcon,
    },
    color: 'inherit',
    startIcon: startIconEl,
  } as const;

  const buttonContent = (
    <>
      <Typography
        classes={{
          root: cx(labelClass, {
            [labelTransition]: isReady,
            [labelHidden]: hideLabel,
            [labelInIconRow]: enableCollapsedLabels,
            [labelResizing]: shouldAnimate,
          }),
        }}
        variant='smallLabel2'>
        {label}
      </Typography>
      {enableCollapsedLabels && (
        <span
          aria-hidden
          className={cx(
            caption,
            'text-caption-small text-align-x-center text-truncate-end text-no-wrap',
            {
              [captionTransition]: isReady,
              [captionHidden]: !showCaption,
            },
          )}>
          {label}
        </span>
      )}
      {!hideLabel && adornment && (
        <span className='margin-left-auto flex shrink-0 items-center'>
          {withNavAdornmentSize(adornment)}
        </span>
      )}
    </>
  );

  let buttonEl: React.ReactElement;
  if (href != null && href.startsWith('http')) {
    buttonEl = (
      <Button {...buttonProps} component='a' href={href}>
        {buttonContent}
      </Button>
    );
  } else if (href != null) {
    buttonEl = (
      <Button {...buttonProps} component={Link} href={href} prefetch={false}>
        {buttonContent}
      </Button>
    );
  } else {
    buttonEl = <Button {...buttonProps}>{buttonContent}</Button>;
  }

  return (
    <div
      ref={ref}
      className={cx(railItemWrapper, {
        [railItemWrapperLabels]: enableCollapsedLabels,
        [railItemWrapperCaption]: showCaption,
        [railItemWrapperTransition]: enableCollapsedLabels && enableAnimation,
        [railItemBottom]: bottom,
        'hover:bg-shift-200 active:bg-shift-300': !iconOnlyHover && !active,
        'bg-shift-200 hover:bg-shift-300 active:bg-shift-300': active && !iconOnlyHover,
        'content-emphasis': active,
        'content-default': !active,
      })}>
      <Tooltip
        title={showTooltip ? iconOnlyLabel : ''}
        disableFocusListener={!showTooltip}
        disableHoverListener={!showTooltip}
        placement='right'
        TransitionComponent={Grow}
        TransitionProps={{
          timeout: 100,
          style: { transformOrigin: 'left center' },
        }}
        slotProps={{
          tooltip: {
            className: 'text-body-small',
            style: {
              marginLeft: 8,
            },
          },
        }}>
        {buttonEl}
      </Tooltip>
    </div>
  );
});

export default RailItem;
