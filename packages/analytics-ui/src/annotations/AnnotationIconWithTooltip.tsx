import type { FC } from 'react';
import React, { useCallback } from 'react';
import { makeStyles, Tooltip } from '@rbx/ui';
import { useActivatedAnnotation } from '../context/ActivatedAnnotationContext';
import type { AnnotationTooltipClickHandler, AnnotationWithPosition } from '../types/Annotation';

export const iconSize = 28;

/** Elements that make tooltip content read as imagery rather than text. */
const mediaContentSelector = 'img, svg, video, picture, canvas, [style*="background-image"]';

const useStyles = makeStyles()((theme) => ({
  tooltipContainer: {
    padding: '0',
    margin: '0',
    borderRadius: theme.border.radius.small.borderRadius,
    overflow: 'hidden',
  },
  icon: {
    backgroundColor: theme.palette.surface[300],
    boxSizing: 'border-box',
    fontSize: `${iconSize}px`,
    padding: '4px',
    borderRadius: theme.border.radius.small.borderRadius,
    boxShadow: theme.elevation.subtle,
  },
  iconActive: {
    backgroundColor: theme.palette.content.standard,
    color: theme.palette.content.inverse,
  },
  clickableTooltipContent: {
    appearance: 'none',
    background: 'none',
    border: 0,
    borderRadius: 'inherit',
    color: 'inherit',
    cursor: 'pointer',
    display: 'block',
    font: 'inherit',
    padding: 0,
    position: 'relative',
    textAlign: 'inherit',
    // An underline reads as "clickable" for text, but there is nothing to underline in a
    // thumbnail, and underlining every line of a card that mixes text with imagery is noise.
    [`&:not(:has(${mediaContentSelector}))`]: {
      // The tooltip clips to its rounded corners, so text needs room for the underline.
      paddingBottom: '3px',
      '&:hover, &:focus-visible': {
        textDecoration: 'underline',
        textUnderlineOffset: '2px',
      },
    },
    // Tooltip content frequently covers the whole surface (a thumbnail, say), so the
    // hover state is an overlay on top of the content rather than a background behind it.
    '&::after': {
      content: '""',
      inset: 0,
      pointerEvents: 'none',
      position: 'absolute',
      transition: 'background-color 0.1s ease',
    },
    '&:hover::after, &:focus-visible::after': {
      backgroundColor: 'color-mix(in srgb, currentColor 18%, transparent)',
    },
  },
}));

type AnnotationIconWithTooltipProps = {
  annotation: AnnotationWithPosition;
  onTooltipClick?: AnnotationTooltipClickHandler;
  /**
   * Called when the pointer leaves this icon. Deactivating the annotation is left to the caller:
   * a grouped icon is only one of several the pointer travels across, so the group keeps itself
   * active instead of clearing, while a standalone annotation clears.
   */
  onTooltipClose: () => void;
};

const AnnotationIconWithTooltip: FC<AnnotationIconWithTooltipProps> = ({
  annotation,
  onTooltipClick,
  onTooltipClose,
}) => {
  const {
    classes: { tooltipContainer, icon, iconActive, clickableTooltipContent },
    cx,
  } = useStyles();

  const { activeAnnotationId, updateActiveAnnotationId } = useActivatedAnnotation();
  const active = activeAnnotationId === annotation.id;
  const handleTooltipClick = useCallback(() => {
    onTooltipClick?.(annotation);
  }, [annotation, onTooltipClick]);
  const handleTooltipOpen = useCallback(() => {
    updateActiveAnnotationId?.(annotation.id);
  }, [annotation.id, updateActiveAnnotationId]);
  const title =
    annotation.tooltip && onTooltipClick ? (
      <button className={clickableTooltipContent} onClick={handleTooltipClick} type='button'>
        {annotation.tooltip}
      </button>
    ) : (
      annotation.tooltip
    );

  return (
    <Tooltip
      title={title}
      placement='top'
      disableInteractive={!onTooltipClick}
      classes={{
        tooltip: tooltipContainer,
      }}
      onClose={onTooltipClose}
      onOpen={handleTooltipOpen}
      open={activeAnnotationId === annotation.id}>
      <annotation.Icon classes={{ root: cx(icon, { [iconActive]: active }) }} />
    </Tooltip>
  );
};

export default React.memo(AnnotationIconWithTooltip);
