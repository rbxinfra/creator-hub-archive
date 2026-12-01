import type { FC, CSSProperties } from 'react';
import React, { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { clsx } from '@rbx/foundation-ui';
import { useActivatedAnnotation } from '../context/ActivatedAnnotationContext';
import type { ChartPlotPosition } from '../highchart-options/annotationsOptions';
import useChartTheme from '../theme/useChartTheme';
import type {
  AnnotationTooltipClickHandler,
  FormatXForAnnotationTooltip,
  GroupAnnotationWithPosition,
} from '../types/Annotation';
import AnnotationIconWithTooltip, {
  iconSize,
  TooltipCloseDelayMs,
} from './AnnotationIconWithTooltip';
import AnnotationXAxisLabel from './AnnotationXAxisLabel';
import getViewPositionLeft from './getViewPositionLeft';
import { dimmedAnnotationOpacity } from './opacity';
import RangeAnnotationCurtain, { isRangeAnnotation } from './RangeAnnotationCurtain';
import { activeAnnotationZIndex, annotationZIndex } from './z-index';

const maxNumberOfCollapsedIcons = 4;
const gap = 6; // spacing between un-collapsed icons and group container padding
const maxColumns = 7;
const hitBoxExtensionSize = 8;

enum GroupTransitionStatus {
  InTransition = 'inTransition',
  Ended = 'Ended',
}

type StyleWithCustomProperties = CSSProperties & Record<`--${string}`, string>;

const AnnotationIconContainerClassName =
  'flex [transform-origin:bottom_left] [transition-property:transform] duration-100';

const AnnotationGroupClassName = clsx(
  'absolute grid [box-sizing:border-box] radius-small duration-100',
  '[transition-property:z-index,border-radius,padding,background-color,transform,opacity,max-height,max-width]',
  // before pseudo element is used for extending group hit box on left
  "before:[content:''] before:absolute before:[height:var(--annotation-icon-size)] before:[width:var(--annotation-hit-box-extension)] before:[left:calc(-1*var(--annotation-hit-box-extension))]",
  // after pseudo element is used for extending group hit box on top
  "after:[content:''] after:absolute after:[height:var(--annotation-hit-box-extension)] after:[width:var(--annotation-icon-size)] after:[top:calc(-1*var(--annotation-hit-box-extension))]",
);
const ActiveAnnotationGroupClassName = 'bg-[var(--color-stroke-emphasis)]';

const collapsedGroupStyle: StyleWithCustomProperties = {
  '--annotation-icon-size': `${iconSize}px`,
  '--annotation-hit-box-extension': `${hitBoxExtensionSize}px`,
  zIndex: annotationZIndex,
  maxWidth: iconSize,
  transform: `translateX(-${iconSize / 2}px)`,
};

const activeGroupStyle: StyleWithCustomProperties = {
  ...collapsedGroupStyle,
  zIndex: activeAnnotationZIndex,
  maxWidth: 'unset',
  padding: gap,
  gap,
  transform: `translateX(-${iconSize / 2 + gap}px) translateY(-${gap}px)`,
  opacity: 1,
};

const expandedIconTransform = 'translateX(0) rotate(0deg)';

type GroupAnnotationProps = {
  group: GroupAnnotationWithPosition;
  chartPlotPosition: ChartPlotPosition;
  formatXForAnnotationTooltip?: FormatXForAnnotationTooltip;
  onAnnotationTooltipClick?: AnnotationTooltipClickHandler;
};

type GroupGeometry = {
  offsetHeight: number;
  offsetTop: number;
  offsetWidth: number;
};

const GroupAnnotation: FC<GroupAnnotationProps> = ({
  group,
  chartPlotPosition,
  formatXForAnnotationTooltip,
  onAnnotationTooltipClick,
}) => {
  const theme = useChartTheme();
  const { activeAnnotationId, interactionDisabled, updateActiveAnnotationId } =
    useActivatedAnnotation();
  const {
    left: chartPlotLeft,
    top: chartPlotTop,
    height: chartPlotHeight,
    width: chartPlotWidth,
  } = chartPlotPosition;
  const groupContainerRef = useRef<HTMLDivElement>(null);
  const wasActiveRef = useRef(false);

  const groupId = useMemo(() => group.map(({ id }) => id).join('-'), [group]);
  const active = useMemo(
    () => activeAnnotationId === groupId || group.some(({ id }) => id === activeAnnotationId),
    [activeAnnotationId, groupId, group],
  );
  const [groupTransitionStatus, setGroupTransitionStatus] = useState<GroupTransitionStatus>(
    GroupTransitionStatus.Ended,
  );
  const [groupGeometry, setGroupGeometry] = useState<GroupGeometry>();

  const groupLeft = getViewPositionLeft({
    annotationPosition: group[0],
    upperBound: chartPlotWidth,
  });
  const numOfColumns = useMemo(() => {
    /**
     *              iconSize
     *                <--->
     * |              |___| --> icon
     * |                |
     * |                |
     * |                |
     * |                |
     * |                |--> groupLeft
     * |________________|_______________
     * <---------chartPlotWidth-------->
     */
    const availableWidth = chartPlotWidth - (groupLeft - iconSize / 2 - gap);
    const availableColumns = Math.floor(availableWidth / (iconSize + gap));
    return Math.min(Math.max(availableColumns, 1), group.length, maxColumns);
  }, [chartPlotWidth, group.length, groupLeft]);

  const dimmed = interactionDisabled || (!active && activeAnnotationId !== null);
  const groupStyle: StyleWithCustomProperties = useMemo(() => {
    const groupStateStyle = active ? activeGroupStyle : collapsedGroupStyle;
    return {
      ...groupStateStyle,
      left: chartPlotLeft + groupLeft,
      top: chartPlotTop,
      gridTemplateColumns: `repeat(${numOfColumns}, ${iconSize}px)`,
      pointerEvents: interactionDisabled ? 'none' : undefined,
      opacity: dimmed ? dimmedAnnotationOpacity : groupStateStyle.opacity,
    };
  }, [active, chartPlotLeft, chartPlotTop, dimmed, interactionDisabled, numOfColumns, groupLeft]);

  const pointerInsideGroupRef = useRef(false);
  const deactivationTimerRef = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const cancelScheduledDeactivation = useCallback(() => {
    clearTimeout(deactivationTimerRef.current);
    deactivationTimerRef.current = undefined;
  }, []);
  useEffect(() => cancelScheduledDeactivation, [cancelScheduledDeactivation]);
  // Deactivating after another annotation took over would deactivate that one instead.
  useEffect(() => {
    if (!active) {
      cancelScheduledDeactivation();
    }
  }, [active, cancelScheduledDeactivation]);
  const onGroupMouseEnter = useCallback(() => {
    pointerInsideGroupRef.current = true;
    const returnedBeforeDeactivation = deactivationTimerRef.current !== undefined;
    cancelScheduledDeactivation();
    // React routes pointer events from the portaled tooltip through this group, so reaching the
    // active icon's tooltip from outside lands here; the group is still expanded around it.
    if (returnedBeforeDeactivation) {
      return;
    }
    setGroupTransitionStatus(GroupTransitionStatus.InTransition);
    updateActiveAnnotationId?.(groupId);
  }, [cancelScheduledDeactivation, groupId, updateActiveAnnotationId]);
  const onGroupMouseLeave = useCallback(() => {
    pointerInsideGroupRef.current = false;
    const activeIcon = group.find(({ id }) => id === activeAnnotationId);
    if (activeIcon?.tooltip) {
      // The pointer may be on its way to the active icon's tooltip.
      deactivationTimerRef.current = setTimeout(
        () => updateActiveAnnotationId?.(null),
        TooltipCloseDelayMs,
      );
    } else if (activeAnnotationId === groupId || activeIcon) {
      updateActiveAnnotationId?.(null);
    }
  }, [activeAnnotationId, group, groupId, updateActiveAnnotationId]);
  // An icon's tooltip closes whenever the pointer leaves that icon, which includes crossing the
  // gap to the next icon of an expanded group. Do not enqueue another activation while the
  // pointer remains inside: that update could commit after a subsequent group exit. When the
  // pointer is outside, closing the tooltip owns deactivation for tooltip content.
  const onIconTooltipClose = useCallback(() => {
    if (!pointerInsideGroupRef.current) {
      updateActiveAnnotationId?.(null);
    }
  }, [updateActiveAnnotationId]);
  const onMouseEnterIcon = useCallback(
    (event: React.MouseEvent<HTMLDivElement>) => {
      updateActiveAnnotationId?.(event.currentTarget.id);
    },
    [updateActiveAnnotationId],
  );

  // Only an expanded group can hold the active icon, so hovering other annotations does not
  // re-render this group's icons and their tooltips.
  const activeIconId = active ? activeAnnotationId : null;
  const stackedAnnotations = useMemo(() => {
    const maxNumberOfRows = Math.floor(chartPlotHeight / (gap + iconSize));
    const maxNumberOfUnCollapsedIcons = numOfColumns * maxNumberOfRows - 1;
    const items = group.slice(0, active ? maxNumberOfUnCollapsedIcons : maxNumberOfCollapsedIcons);

    const annotationIcons = items.map((item, idx) => {
      const columnIndex = idx % numOfColumns;
      const rowIndex = Math.floor(idx / numOfColumns);

      const translateY = -rowIndex * iconSize;
      const translateX = -columnIndex * iconSize;
      const collapsedIconTransform = `translateY(${translateY}px) translateX(${translateX}px) rotate(${-8 * (items.length - idx - 1)}deg)`;

      return (
        <div
          key={item.id}
          id={item.id}
          onMouseEnter={active ? onMouseEnterIcon : undefined}
          className={AnnotationIconContainerClassName}
          style={{ transform: active ? expandedIconTransform : collapsedIconTransform }}>
          <AnnotationIconWithTooltip
            annotation={item}
            active={item.id === activeIconId}
            onActivate={updateActiveAnnotationId}
            onTooltipClick={onAnnotationTooltipClick}
            onTooltipClose={onIconTooltipClose}
          />
        </div>
      );
    });

    if (active && annotationIcons.length < group.length) {
      // add ... at the end
      annotationIcons.push(
        <span
          className='block text-heading-medium content-emphasis text-align-x-center'
          key='ellipsis'>
          ...
        </span>,
      );
    }
    return annotationIcons;
  }, [
    chartPlotHeight,
    numOfColumns,
    group,
    active,
    activeIconId,
    onMouseEnterIcon,
    onIconTooltipClose,
    onAnnotationTooltipClick,
    updateActiveAnnotationId,
  ]);

  // Transition for unfolding collapsed icons takes time, plotLines rely on group container element's
  // position to draw. Have a separate state helps to prevent reading group container's position before
  // transition ends.
  const updateGroupGeometry = useCallback((element: HTMLDivElement) => {
    const nextGeometry: GroupGeometry = {
      offsetHeight: element.offsetHeight,
      offsetTop: element.offsetTop,
      offsetWidth: element.offsetWidth,
    };
    setGroupGeometry((currentGeometry) =>
      currentGeometry?.offsetHeight === nextGeometry.offsetHeight &&
      currentGeometry.offsetTop === nextGeometry.offsetTop &&
      currentGeometry.offsetWidth === nextGeometry.offsetWidth
        ? currentGeometry
        : nextGeometry,
    );
  }, []);
  const onGroupContainerRef = useCallback(
    (element: HTMLDivElement | null) => {
      groupContainerRef.current = element;
      if (element) {
        updateGroupGeometry(element);
      }
    },
    [updateGroupGeometry],
  );
  useLayoutEffect(() => {
    const becameActive = active && !wasActiveRef.current;
    wasActiveRef.current = active;
    if (becameActive) {
      setGroupTransitionStatus(GroupTransitionStatus.InTransition);
    }
    const element = groupContainerRef.current;
    if (active && element) {
      updateGroupGeometry(element);
    }
  }, [active, chartPlotHeight, chartPlotWidth, group, groupStyle, updateGroupGeometry]);
  const onTransitionStart: React.TransitionEventHandler<HTMLDivElement> = useCallback((event) => {
    if (event.propertyName === 'transform') {
      setGroupTransitionStatus(GroupTransitionStatus.InTransition);
    }
  }, []);
  const onTransitionEnd: React.TransitionEventHandler<HTMLDivElement> = useCallback(
    (event) => {
      if (event.propertyName === 'transform') {
        updateGroupGeometry(event.currentTarget);
        setGroupTransitionStatus(GroupTransitionStatus.Ended);
      }
    },
    [updateGroupGeometry],
  );

  /** Curtain is for range annotations */
  const curtain = useMemo(() => {
    const rangeAnnotationCurtains: React.ReactElement[] = [];
    group.forEach((annotation) => {
      if (isRangeAnnotation(annotation) && annotation.rangeAnnotationConfig?.curtainStayOnChart) {
        rangeAnnotationCurtains.push(
          <RangeAnnotationCurtain
            key={annotation.id}
            annotation={annotation}
            chartPlotPosition={chartPlotPosition}
          />,
        );
      }
    });

    const activeAnnotation = group.find(({ id }) => id === activeAnnotationId);
    if (!activeAnnotation) {
      return rangeAnnotationCurtains.length ? rangeAnnotationCurtains : null;
    }

    if (isRangeAnnotation(activeAnnotation)) {
      rangeAnnotationCurtains.push(
        <RangeAnnotationCurtain
          key={activeAnnotation.id}
          annotation={activeAnnotation}
          chartPlotPosition={chartPlotPosition}
        />,
      );
    }
    return rangeAnnotationCurtains;
  }, [activeAnnotationId, chartPlotPosition, group]);

  /** Plot lines are for non-range annotations */
  const plotLines = useMemo(() => {
    if (!groupGeometry || !active) {
      return null;
    }

    if (groupTransitionStatus !== GroupTransitionStatus.Ended) {
      // If group is still in transition, don't render plot lines
      return null;
    }

    const activeAnnotationIndex = group.findIndex(({ id }) => id === activeAnnotationId);
    if (activeAnnotationIndex === -1) {
      return null;
    }

    const activeAnnotation = group[activeAnnotationIndex];
    if (isRangeAnnotation(activeAnnotation)) {
      // range annotation's curtain is handled separately, no need to draw lines
      return null;
    }

    const annotationLeft = getViewPositionLeft({
      annotationPosition: activeAnnotation,
      upperBound: chartPlotWidth,
    });
    const numOfIconsPerRow = Math.floor((groupGeometry.offsetWidth - gap) / (gap + iconSize));
    const columnIndex = activeAnnotationIndex % numOfIconsPerRow;

    const commonStyle: CSSProperties = {
      position: 'absolute',
      border: `0.5px dashed ${theme.color.contentEmphasis}`,
      zIndex: activeAnnotationZIndex,
    };

    const segmentOneStyle = {
      ...commonStyle,
      height: 4,
      top: groupGeometry.offsetTop + groupGeometry.offsetHeight - gap,
      left: chartPlotLeft + groupLeft + (gap + iconSize) * columnIndex,
    };

    const isSegmentTwoOnLeftSide = segmentOneStyle.left < chartPlotLeft + annotationLeft;
    const segmentTwoStyle = {
      ...commonStyle,
      top: segmentOneStyle.top + segmentOneStyle.height + 1,
      left: isSegmentTwoOnLeftSide ? segmentOneStyle.left : chartPlotLeft + annotationLeft,
      width: Math.abs(segmentOneStyle.left - (chartPlotLeft + annotationLeft)),
    };

    const segmentThreeStyle = {
      ...commonStyle,
      top: segmentTwoStyle.top + 1,
      left: chartPlotLeft + annotationLeft,
      height: chartPlotHeight - segmentTwoStyle.top + gap,
    };

    return (
      <>
        <div style={segmentOneStyle} />
        <div style={segmentTwoStyle} />
        <div data-testid='annotation-guide-line' style={segmentThreeStyle} />
        <AnnotationXAxisLabel
          annotation={activeAnnotation}
          formatXForAnnotationTooltip={formatXForAnnotationTooltip}
          guideLineLeft={segmentThreeStyle.left}
          guideLineBottom={segmentThreeStyle.top + segmentThreeStyle.height}
        />
      </>
    );
  }, [
    active,
    groupGeometry,
    groupTransitionStatus,
    group,
    chartPlotWidth,
    theme.color.contentEmphasis,
    chartPlotLeft,
    groupLeft,
    chartPlotHeight,
    formatXForAnnotationTooltip,
    activeAnnotationId,
  ]);

  return (
    <>
      <div
        ref={onGroupContainerRef}
        data-testid='annotation-group'
        className={clsx(AnnotationGroupClassName, active && ActiveAnnotationGroupClassName)}
        style={groupStyle}
        onMouseEnter={onGroupMouseEnter}
        onMouseLeave={onGroupMouseLeave}
        onTransitionStart={onTransitionStart}
        onTransitionEnd={onTransitionEnd}>
        {stackedAnnotations}
      </div>
      {plotLines}
      {curtain}
    </>
  );
};

export default React.memo(GroupAnnotation);
