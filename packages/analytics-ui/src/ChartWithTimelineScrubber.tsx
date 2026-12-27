import React from 'react';
import type { FC, ReactElement } from 'react';
import {
  cloneElement,
  memo,
  useCallback,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
} from 'react';
import type { Chart, Options, SVGPathArray } from 'highcharts';
import Highcharts from 'highcharts';
import { useStableCallback } from '@rbx/react-utilities';
import { timelineScrubberZIndex } from './annotations/z-index';
import { ChartColor, getChartThemedColors, OrderedChartColors } from './color';
import { HORIZONTAL_BLOCK_CLICKABLE_CLASS_NAME } from './highchart-options/seriesHorizontalBlocksOptions';
import useChartTheme from './theme/useChartTheme';
import prefersReducedMotion from './utils/prefersReducedMotion';

const SCRUBBER_LINE_WIDTH = 2;
const SCRUBBER_HIT_TARGET_WIDTH = 16;
const SCRUBBER_HANDLE_RADIUS = 5;
const CHART_CLICK_MOVEMENT_THRESHOLD = 4;
const TRANSPARENT_HIT_TARGET_COLOR = 'rgba(0, 0, 0, 0.001)';
const CHART_BUTTON_CLASS_NAME = 'highcharts-button';
const TOOLTIP_PADDING = 6;
const TOOLTIP_BORDER_RADIUS = 4;
const TOOLTIP_FONT_SIZE = '12px';
const TOOLTIP_GAP = 8;
const AXIS_TICK_LENGTH = 5;
const AXIS_TICK_WIDTH = 1;
// Long enough to read as travel rather than a jump, short enough that a scrubber following a
// stream of updates — a reader scrolling a linked table — stays close behind the reader.
const FOLLOW_ANIMATION_DURATION_MS = 250;

// Highcharts controls (reset zoom) and clickable horizontal blocks handle their own clicks and
// must not trigger the generic plot-click timeline seek.
const isEventOnInteractiveChartElement = (event: PointerEvent): boolean =>
  event.target instanceof Element &&
  (event.target.closest(`.${CHART_BUTTON_CLASS_NAME}`) !== null ||
    event.target.closest(`.${HORIZONTAL_BLOCK_CLICKABLE_CLASS_NAME}`) !== null);

const easeOutCubic = (progress: number): number => 1 - (1 - progress) ** 3;

type ChartPointerPosition = {
  x: number;
  y: number;
};

type ChartWithTimelineScrubberController = {
  destroy: () => void;
  setBounds: (min: number, max: number) => void;
  setValue: (value: number) => void;
};

export type ChartWithTimelineScrubberChildProps = {
  annotationsInteractionDisabled?: boolean;
  onChartLoad?: () => void;
};

export type ChartWithTimelineScrubberProps = {
  ariaLabel: string;
  children: ReactElement<ChartWithTimelineScrubberChildProps>;
  defaultValue: number;
  formatValue?: (value: number) => string;
  max: number;
  min: number;
  /**
   * Fires for every value the pointer passes through, so keep the work cheap and keep the
   * result out of anything that feeds the chart's own options — a re-render that changes
   * those costs a full `chart.update` per pointer move. Use `onValueCommit` for that.
   */
  onValueChange: (value: number) => void;
  onValueCommit: (value: number) => void;
  step: number;
  /** Controlled value. When omitted, the scrubber manages its value from `defaultValue`. */
  value?: number;
};

const defaultFormatValue = (value: number): string => value.toString();

/** Highcharts fires `update` with the options it is about to apply, which handlers may amend. */
type ChartUpdateEvent = { options: Options };

const isChartUpdateEvent = (value: unknown): value is ChartUpdateEvent =>
  typeof value === 'object' &&
  value !== null &&
  'options' in value &&
  typeof value.options === 'object' &&
  value.options !== null;

const createChartWithTimelineScrubber = ({
  ariaLabel,
  axisTickColor,
  chart,
  defaultValue,
  formatValue,
  max,
  min,
  onActiveChange,
  onValueChange,
  onValueCommit,
  step,
  tooltipBackgroundColor,
  tooltipTextColor,
}: Omit<ChartWithTimelineScrubberProps, 'children' | 'formatValue' | 'value'> & {
  axisTickColor: string;
  chart: Chart;
  formatValue: (value: number) => string;
  onActiveChange: (active: boolean) => void;
  tooltipBackgroundColor: string;
  tooltipTextColor: string;
}): ChartWithTimelineScrubberController | undefined => {
  const xAxis = chart.xAxis[0];
  if (!xAxis) {
    return undefined;
  }

  // Charts hide their x-axis ticks by default; a timeline reads as a ruler, so the
  // scrubber turns them back on for the axis it moves to the top of the plot.
  const timelineAxisOptions = {
    opposite: true,
    tickColor: axisTickColor,
    tickLength: AXIS_TICK_LENGTH,
    tickWidth: AXIS_TICK_WIDTH,
  };

  /**
   * These options live outside the chart owner's own axis options, so a `chart.update`
   * that sets the x-axis would merge the owner's `tickLength: 0` back over them and the
   * ruler would lose its ticks. Merge them into the incoming options before Highcharts
   * applies them, so the update does not have to redraw the axis a second time.
   */
  const mergeTimelineAxisOptions = (eventArguments?: Highcharts.Dictionary<unknown> | Event) => {
    if (!isChartUpdateEvent(eventArguments)) {
      return;
    }
    const { options } = eventArguments;
    const { xAxis: updatedXAxis } = options;
    if (updatedXAxis === undefined) {
      return;
    }
    options.xAxis = Array.isArray(updatedXAxis)
      ? updatedXAxis.map((axisOptions, index) =>
          index === 0 ? { ...axisOptions, ...timelineAxisOptions } : axisOptions,
        )
      : { ...updatedXAxis, ...timelineAxisOptions };
  };

  xAxis.update(timelineAxisOptions, false);
  chart.redraw(false);

  const scrubberColorIndex = OrderedChartColors.indexOf(ChartColor.Yellow);
  const configuredScrubberColor = chart.options.colors?.[scrubberColorIndex];
  const scrubberColor =
    typeof configuredScrubberColor === 'string' ? configuredScrubberColor : 'currentColor';
  const scrubberGroup = chart.renderer
    .g('timeline-scrubber')
    .attr({ zIndex: timelineScrubberZIndex })
    .add();
  const visibleLine = chart.renderer
    .path()
    .attr({
      fill: 'none',
      stroke: scrubberColor,
      'stroke-width': SCRUBBER_LINE_WIDTH,
    })
    .add(scrubberGroup);
  const createHandle = () =>
    chart.renderer
      .circle(0, 0, SCRUBBER_HANDLE_RADIUS)
      .attr({
        fill: scrubberColor,
        stroke: scrubberColor,
        'stroke-width': SCRUBBER_LINE_WIDTH,
      })
      .add(scrubberGroup);
  const topHandle = createHandle();
  const bottomHandle = createHandle();
  const hitTarget = chart.renderer
    .path()
    .attr({
      fill: 'none',
      stroke: TRANSPARENT_HIT_TARGET_COLOR,
      'stroke-width': SCRUBBER_HIT_TARGET_WIDTH,
    })
    .css({ cursor: 'ew-resize', outline: 'none' })
    .add(scrubberGroup);
  const valueTooltip = chart.renderer
    .label('', 0, 0)
    .attr({
      fill: tooltipBackgroundColor,
      padding: TOOLTIP_PADDING,
      r: TOOLTIP_BORDER_RADIUS,
    })
    .css({ color: tooltipTextColor, fontSize: TOOLTIP_FONT_SIZE, pointerEvents: 'none' })
    .add(scrubberGroup);
  valueTooltip.hide();

  const hitTargetElement = hitTarget.element;
  hitTargetElement.setAttribute('aria-label', ariaLabel);
  hitTargetElement.setAttribute('aria-orientation', 'horizontal');
  hitTargetElement.setAttribute('role', 'slider');
  hitTargetElement.setAttribute('tabindex', '0');

  let currentMin = min;
  let currentMax = max;
  const applyAccessibleBounds = () => {
    hitTargetElement.setAttribute('aria-valuemax', currentMax.toString());
    hitTargetElement.setAttribute('aria-valuemin', currentMin.toString());
  };
  applyAccessibleBounds();

  const clampValue = (value: number): number => Math.min(Math.max(value, currentMin), currentMax);

  const normalizeValue = (value: number): number => {
    const clampedValue = clampValue(value);
    if (step <= 0) {
      return clampedValue;
    }
    const steppedValue = Math.round((clampedValue - currentMin) / step) * step + currentMin;
    return clampValue(steppedValue);
  };

  let currentValue = normalizeValue(defaultValue);
  /**
   * Where the scrubber is drawn, which trails `currentValue` while it animates toward a position
   * set from outside. The value itself moves at once so that everything reading it — the
   * accessible value, a drag that starts mid-animation — describes the position the scrubber is
   * headed to rather than a frame of the travel there.
   */
  let displayValue = currentValue;
  let followAnimationFrame: number | undefined;
  let dragging = false;
  let hovering = false;
  let destroyed = false;
  let chartPointerDownPosition: ChartPointerPosition | undefined;

  /**
   * Drives everything that should yield to the scrubber: its own value tooltip,
   * the chart tooltip, and the annotations layer. Deliberately not tied to
   * keyboard focus, since clicking the plot to seek also focuses the scrubber
   * and would leave the chart muted for as long as it stayed focused.
   */
  const isScrubberActive = () => dragging || hovering;

  /**
   * The scrubber tooltip and the chart's own tooltip both track the pointer, so
   * showing them together crowds the plot. The chart tooltip reads
   * `options.enabled` on every refresh, which makes it the cheapest way to mute
   * it for the duration of a scrub without rebuilding chart options.
   */
  const setChartTooltipEnabled = (enabled: boolean) => {
    const { tooltip } = chart;
    if (!tooltip) {
      return;
    }
    tooltip.options.enabled = enabled;
    if (!enabled) {
      tooltip.hide(0);
    }
  };

  /**
   * The plot area can sit flush against the chart edge (charts with no bottom
   * axis leave no spacing there), which would clip a handle centered on the
   * plot edge. Keep each handle fully inside the chart's drawing box, and treat
   * these as the ends of the line too, so a clamped handle still caps it
   * instead of letting the line poke out the other side.
   */
  const handleEdgeInset = SCRUBBER_HANDLE_RADIUS + SCRUBBER_LINE_WIDTH;
  const getTopHandleY = () => Math.max(chart.plotTop, handleEdgeInset);
  const getBottomHandleY = () =>
    Math.min(chart.plotTop + chart.plotHeight, chart.chartHeight - handleEdgeInset);

  const positionValueTooltip = (x: number, value: number) => {
    valueTooltip.attr({ text: formatValue(value) });
    const { width, height } = valueTooltip.getBBox();
    const maxLeft = Math.max(0, chart.chartWidth - width);
    // Measure the gap from the top of the handle rather than the plot area, so
    // the handle doesn't sit inside the space meant to separate the two.
    const tooltipBottom = getTopHandleY() - SCRUBBER_HANDLE_RADIUS - TOOLTIP_GAP;
    valueTooltip.attr({
      x: Math.min(Math.max(x - width / 2, 0), maxLeft),
      y: Math.max(0, tooltipBottom - height),
    });
  };

  const renderScrubber = () => {
    const visibleMin = xAxis.min ?? currentMin;
    const visibleMax = xAxis.max ?? currentMax;
    const isScrubberVisible = displayValue >= visibleMin && displayValue <= visibleMax;

    if (!isScrubberVisible) {
      scrubberGroup.hide();
      hitTargetElement.setAttribute('aria-hidden', 'true');
      hitTargetElement.setAttribute('tabindex', '-1');
      return;
    }

    scrubberGroup.show();
    hitTargetElement.removeAttribute('aria-hidden');
    hitTargetElement.setAttribute('tabindex', '0');
    const x = xAxis.toPixels(displayValue);
    const topY = getTopHandleY();
    const bottomY = getBottomHandleY();
    const path: SVGPathArray = [
      ['M', x, topY],
      ['L', x, bottomY],
    ];

    visibleLine.attr({ d: path });
    hitTarget.attr({ d: path });
    topHandle.attr({ cx: x, cy: topY });
    bottomHandle.attr({ cx: x, cy: bottomY });
    hitTargetElement.setAttribute('aria-valuenow', currentValue.toString());
    hitTargetElement.setAttribute('aria-valuetext', formatValue(currentValue));

    if (isScrubberActive()) {
      positionValueTooltip(x, displayValue);
      valueTooltip.show();
    } else {
      valueTooltip.hide();
    }
  };

  const syncActiveState = () => {
    const active = isScrubberActive();
    setChartTooltipEnabled(!active);
    onActiveChange(active);
    renderScrubber();
  };

  const cancelFollowAnimation = (): boolean => {
    if (followAnimationFrame === undefined) {
      return false;
    }
    window.cancelAnimationFrame(followAnimationFrame);
    followAnimationFrame = undefined;
    return true;
  };

  /**
   * Puts the drawing back on the value, dropping whatever travel was still owed to it. Returns
   * whether anything moved, so a caller can skip a render that would draw the same frame again.
   */
  const settleDisplayValue = (): boolean => {
    const wasAnimating = cancelFollowAnimation();
    if (!wasAnimating && displayValue === currentValue) {
      return false;
    }
    displayValue = currentValue;
    return true;
  };

  /**
   * Eases the drawing from wherever it currently sits to the value, reading the target every
   * frame so that a position arriving mid-travel redirects this animation rather than queueing
   * behind it. A scrubber following a reader who scrolls a linked table is fed a stream of
   * positions, and restarting the ease from the frame on screen is what keeps that one
   * continuous movement instead of a series of jumps.
   */
  const startFollowAnimation = () => {
    cancelFollowAnimation();
    const fromValue = displayValue;
    const startedAt = performance.now();
    const drawFollowFrame = () => {
      if (destroyed) {
        return;
      }
      const progress = Math.min(1, (performance.now() - startedAt) / FOLLOW_ANIMATION_DURATION_MS);
      const isFinished = progress >= 1;
      displayValue = isFinished
        ? currentValue
        : fromValue + (currentValue - fromValue) * easeOutCubic(progress);
      renderScrubber();
      followAnimationFrame = isFinished ? undefined : window.requestAnimationFrame(drawFollowFrame);
    };
    followAnimationFrame = window.requestAnimationFrame(drawFollowFrame);
  };

  /**
   * Every movement travels except one taken under a reader's own pointer: a drag has to stay on
   * the hand holding it, and a reader who asked for less motion gets the position without the
   * travel. The value is published before the travel begins, so what assistive technology
   * announces is the position the scrubber now describes rather than the first frame of the trip.
   */
  const moveToValue = (nextValue: number, shouldAnimate: boolean) => {
    currentValue = nextValue;
    if (!shouldAnimate || dragging || prefersReducedMotion()) {
      settleDisplayValue();
      renderScrubber();
      return;
    }
    renderScrubber();
    startFollowAnimation();
  };

  /**
   * Snapping to `step` means a stream of pointer moves resolves to the same value over
   * and over. Report only the transitions: a consumer that stores the value re-renders
   * on every call, and a re-render that reaches the chart's options costs a full
   * `chart.update`.
   */
  const updateValue = (value: number, shouldAnimate = false): number => {
    const nextValue = normalizeValue(value);
    if (nextValue === currentValue) {
      // A drag that lands back on the current value still belongs under the hand holding it, so
      // it cuts short whatever travel was still owed.
      if (!shouldAnimate && settleDisplayValue()) {
        renderScrubber();
      }
      return currentValue;
    }
    moveToValue(nextValue, shouldAnimate);
    onValueChange(currentValue);
    return currentValue;
  };

  const setValue = (value: number) => {
    if (destroyed) {
      return;
    }
    const nextValue = normalizeValue(value);
    if (nextValue === currentValue) {
      return;
    }
    moveToValue(nextValue, true);
  };

  const setBounds = (nextMin: number, nextMax: number) => {
    if (destroyed) {
      return;
    }
    currentMin = nextMin;
    currentMax = nextMax;
    applyAccessibleBounds();
    const nextValue = normalizeValue(currentValue);
    const didValueChange = nextValue !== currentValue;
    currentValue = nextValue;
    // An animation in flight keeps its travel and only stays inside the new bounds, since it is
    // already headed for a value those bounds have just been applied to.
    displayValue = followAnimationFrame === undefined ? currentValue : clampValue(displayValue);
    renderScrubber();
    if (didValueChange) {
      onValueChange(currentValue);
      if (!dragging) {
        onValueCommit(currentValue);
      }
    }
  };

  const getChartPointerPosition = (event: PointerEvent): ChartPointerPosition | undefined => {
    const chartBounds = chart.container.getBoundingClientRect();
    if (chartBounds.width === 0 || chartBounds.height === 0) {
      return undefined;
    }
    return {
      x: ((event.clientX - chartBounds.left) / chartBounds.width) * chart.chartWidth,
      y: ((event.clientY - chartBounds.top) / chartBounds.height) * chart.chartHeight,
    };
  };

  const updateValueFromPointer = (event: PointerEvent) => {
    const position = getChartPointerPosition(event);
    if (!position) {
      return;
    }
    updateValue(xAxis.toValue(position.x));
  };

  const removeDraggingListeners = () => {
    window.removeEventListener('pointermove', updateValueFromPointer);
    window.removeEventListener('pointerup', stopDragging);
    window.removeEventListener('pointercancel', stopDragging);
  };

  function stopDragging() {
    if (!dragging) {
      return;
    }
    dragging = false;
    removeDraggingListeners();
    syncActiveState();
    onValueCommit(currentValue);
  }

  const startDragging = (event: PointerEvent) => {
    event.preventDefault();
    event.stopPropagation();
    dragging = true;
    // Take hold of the value itself rather than of a frame still travelling toward it.
    settleDisplayValue();
    hitTargetElement.focus();
    syncActiveState();
    window.addEventListener('pointermove', updateValueFromPointer);
    window.addEventListener('pointerup', stopDragging);
    window.addEventListener('pointercancel', stopDragging);
  };

  const handleKeyDown = (event: KeyboardEvent) => {
    let nextValue: number | undefined;
    switch (event.key) {
      case 'ArrowLeft':
      case 'ArrowDown':
        nextValue = currentValue - step;
        break;
      case 'ArrowRight':
      case 'ArrowUp':
        nextValue = currentValue + step;
        break;
      case 'Home':
        nextValue = currentMin;
        break;
      case 'End':
        nextValue = currentMax;
        break;
      default:
        return;
    }

    event.preventDefault();
    onValueCommit(updateValue(nextValue, true));
  };

  const handlePointerEnter = () => {
    hovering = true;
    syncActiveState();
  };
  const handlePointerLeave = () => {
    hovering = false;
    syncActiveState();
  };
  const handleHitTargetKeyDown: EventListener = (event) => {
    if (event instanceof KeyboardEvent) {
      handleKeyDown(event);
    }
  };
  const handleHitTargetPointerDown: EventListener = (event) => {
    if (event instanceof PointerEvent) {
      startDragging(event);
    }
  };
  const handleChartPointerDown: EventListener = (event) => {
    if (
      !(event instanceof PointerEvent) ||
      event.button !== 0 ||
      isEventOnInteractiveChartElement(event)
    ) {
      return;
    }
    chartPointerDownPosition = getChartPointerPosition(event);
  };
  const handleChartPointerUp: EventListener = (event) => {
    if (!(event instanceof PointerEvent) || !chartPointerDownPosition) {
      return;
    }
    if (isEventOnInteractiveChartElement(event)) {
      chartPointerDownPosition = undefined;
      return;
    }

    const pointerDownPosition = chartPointerDownPosition;
    chartPointerDownPosition = undefined;
    const pointerUpPosition = getChartPointerPosition(event);
    if (!pointerUpPosition) {
      return;
    }

    const horizontalMovement = pointerUpPosition.x - pointerDownPosition.x;
    const verticalMovement = pointerUpPosition.y - pointerDownPosition.y;
    const isClick =
      Math.hypot(horizontalMovement, verticalMovement) <= CHART_CLICK_MOVEMENT_THRESHOLD;
    const isInsidePlot = chart.isInsidePlot(
      pointerUpPosition.x - chart.plotLeft,
      pointerUpPosition.y - chart.plotTop,
    );
    if (!isClick || !isInsidePlot) {
      return;
    }

    const nextValue = updateValue(xAxis.toValue(pointerUpPosition.x), true);
    onValueCommit(nextValue);
    hitTargetElement.focus();
  };

  hitTargetElement.addEventListener('keydown', handleHitTargetKeyDown);
  hitTargetElement.addEventListener('pointerdown', handleHitTargetPointerDown);
  hitTargetElement.addEventListener('pointerenter', handlePointerEnter);
  hitTargetElement.addEventListener('pointerleave', handlePointerLeave);
  chart.container.addEventListener('pointerdown', handleChartPointerDown);
  chart.container.addEventListener('pointerup', handleChartPointerUp);
  Highcharts.addEvent(chart, 'render', renderScrubber);
  Highcharts.addEvent(chart, 'update', mergeTimelineAxisOptions);

  const destroy = () => {
    if (destroyed) {
      return;
    }
    destroyed = true;
    dragging = false;
    cancelFollowAnimation();
    removeDraggingListeners();
    setChartTooltipEnabled(true);
    onActiveChange(false);
    hitTargetElement.removeEventListener('keydown', handleHitTargetKeyDown);
    hitTargetElement.removeEventListener('pointerdown', handleHitTargetPointerDown);
    hitTargetElement.removeEventListener('pointerenter', handlePointerEnter);
    hitTargetElement.removeEventListener('pointerleave', handlePointerLeave);
    chart.container.removeEventListener('pointerdown', handleChartPointerDown);
    chart.container.removeEventListener('pointerup', handleChartPointerUp);
    Highcharts.removeEvent(chart, 'render', renderScrubber);
    Highcharts.removeEvent(chart, 'update', mergeTimelineAxisOptions);
    scrubberGroup.destroy();
  };

  Highcharts.addEvent(chart, 'destroy', destroy);
  renderScrubber();
  return { destroy, setBounds, setValue };
};

/**
 * Overlay that draws a draggable timeline over a Highcharts chart child.
 *
 * @experimental This API may change while overlay interaction, axis ownership, and
 * chart-option layering are validated with production charts.
 * @deprecated EXPERIMENTAL: Do not use in production. To opt into evaluation,
 * explicitly disable the `typescript/no-deprecated` lint rule at the usage site.
 */
const ChartWithTimelineScrubber: FC<ChartWithTimelineScrubberProps> = memo(
  ({
    ariaLabel,
    children,
    defaultValue,
    formatValue = defaultFormatValue,
    max,
    min,
    onValueChange,
    onValueCommit,
    step,
    value,
  }) => {
    const theme = useChartTheme();
    const { axis: axisColor, tooltipBackground, tooltipText } = getChartThemedColors(theme);
    const [isActive, setIsActive] = useState(false);
    const controllerRef = useRef<ChartWithTimelineScrubberController | null>(null);
    const childOnChartLoadRef = useRef(children.props.onChartLoad);
    const onValueChangeRef = useRef(onValueChange);
    const onValueCommitRef = useRef(onValueCommit);
    const valueRef = useRef(value);
    const boundsRef = useRef({ max, min });

    useLayoutEffect(() => {
      childOnChartLoadRef.current = children.props.onChartLoad;
      onValueChangeRef.current = onValueChange;
      onValueCommitRef.current = onValueCommit;
      valueRef.current = value;
    }, [children.props.onChartLoad, onValueChange, onValueCommit, value]);

    useLayoutEffect(() => {
      boundsRef.current = { max, min };
      controllerRef.current?.setBounds(min, max);
    }, [max, min]);

    const handleValueChange = useCallback((nextValue: number) => {
      onValueChangeRef.current(nextValue);
    }, []);
    const handleValueCommit = useCallback((nextValue: number) => {
      onValueCommitRef.current(nextValue);
    }, []);
    const handleFormatValue = useStableCallback(formatValue);
    // The load callback reaches the child's chart options, so it reads these at load time
    // instead of depending on them: a new `formatValue` each render would otherwise make
    // Highcharts update the whole chart, for a callback that has already run.
    const loadOptionsRef = useRef({
      ariaLabel,
      axisColor,
      defaultValue,
      step,
      tooltipBackground,
      tooltipText,
    });
    useLayoutEffect(() => {
      loadOptionsRef.current = {
        ariaLabel,
        axisColor,
        defaultValue,
        step,
        tooltipBackground,
        tooltipText,
      };
    }, [ariaLabel, axisColor, defaultValue, step, tooltipBackground, tooltipText]);
    const handleChartLoad = useCallback(
      function onChartLoad(this: Chart) {
        childOnChartLoadRef.current?.call(this);
        controllerRef.current?.destroy();
        const currentBounds = boundsRef.current;
        const loadOptions = loadOptionsRef.current;
        const controller =
          createChartWithTimelineScrubber({
            ariaLabel: loadOptions.ariaLabel,
            axisTickColor: loadOptions.axisColor,
            chart: this,
            defaultValue: valueRef.current ?? loadOptions.defaultValue,
            formatValue: handleFormatValue,
            max: currentBounds.max,
            min: currentBounds.min,
            onActiveChange: setIsActive,
            onValueChange: handleValueChange,
            onValueCommit: handleValueCommit,
            step: loadOptions.step,
            tooltipBackgroundColor: loadOptions.tooltipBackground,
            tooltipTextColor: loadOptions.tooltipText,
          }) ?? null;
        controllerRef.current = controller;
        // Let go of a destroyed chart so it can be collected before the next one loads.
        Highcharts.addEvent(this, 'destroy', () => {
          if (controllerRef.current === controller) {
            controllerRef.current = null;
          }
        });
      },
      [handleFormatValue, handleValueChange, handleValueCommit],
    );

    useEffect(
      () => () => {
        controllerRef.current?.destroy();
      },
      [],
    );

    useLayoutEffect(() => {
      if (value !== undefined) {
        controllerRef.current?.setValue(value);
      }
    }, [value]);

    // oxlint-disable-next-line react/no-clone-element -- This wrapper must inject the Highcharts load callback into its single chart child.
    const chart = cloneElement(children, {
      annotationsInteractionDisabled: isActive,
      onChartLoad: handleChartLoad,
    });
    // oxlint-disable-next-line rbx/no-unwrapped-react-text -- cloneElement returns a React element, never a bare text child.
    return <>{chart}</>;
  },
);

// oxlint-disable-next-line typescript/no-deprecated -- This module defines the experimental export.
export default ChartWithTimelineScrubber;
