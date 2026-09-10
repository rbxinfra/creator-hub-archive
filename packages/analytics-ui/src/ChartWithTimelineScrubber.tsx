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
import type { Chart, SVGPathArray } from 'highcharts';
import Highcharts from 'highcharts';
import { useTheme } from '@rbx/ui';
import { timelineScrubberZIndex } from './annotations/z-index';
import { ChartColor, getChartThemedColors, OrderedChartColors } from './color';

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

type ChartPointerPosition = {
  x: number;
  y: number;
};

type ChartWithTimelineScrubberController = {
  destroy: () => void;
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
   * These options live outside the chart owner's own axis options, so every
   * `chart.update` merges that owner's `tickLength: 0` back over them and the ruler
   * silently loses its ticks. Re-apply them afterwards, but only when something
   * actually reverted, so the redraw this asks for cannot feed itself.
   */
  const applyTimelineAxisOptions = (redraw: boolean) => {
    const { opposite, tickColor, tickLength, tickWidth } = xAxis.options;
    if (
      opposite === timelineAxisOptions.opposite &&
      tickColor === timelineAxisOptions.tickColor &&
      tickLength === timelineAxisOptions.tickLength &&
      tickWidth === timelineAxisOptions.tickWidth
    ) {
      return;
    }
    xAxis.update(timelineAxisOptions, redraw);
  };
  const restoreTimelineAxisOptions = () => {
    applyTimelineAxisOptions(true);
  };

  applyTimelineAxisOptions(false);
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
  hitTargetElement.setAttribute('aria-valuemax', max.toString());
  hitTargetElement.setAttribute('aria-valuemin', min.toString());
  hitTargetElement.setAttribute('role', 'slider');
  hitTargetElement.setAttribute('tabindex', '0');

  const normalizeValue = (value: number): number => {
    const clampedValue = Math.min(Math.max(value, min), max);
    if (step <= 0) {
      return clampedValue;
    }
    const steppedValue = Math.round((clampedValue - min) / step) * step + min;
    return Math.min(Math.max(steppedValue, min), max);
  };

  let currentValue = normalizeValue(defaultValue);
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

  const positionValueTooltip = (x: number) => {
    valueTooltip.attr({ text: formatValue(currentValue) });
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
    const visibleMin = xAxis.min ?? min;
    const visibleMax = xAxis.max ?? max;
    const isScrubberVisible = currentValue >= visibleMin && currentValue <= visibleMax;

    if (!isScrubberVisible) {
      scrubberGroup.hide();
      hitTargetElement.setAttribute('aria-hidden', 'true');
      hitTargetElement.setAttribute('tabindex', '-1');
      return;
    }

    scrubberGroup.show();
    hitTargetElement.removeAttribute('aria-hidden');
    hitTargetElement.setAttribute('tabindex', '0');
    const x = xAxis.toPixels(currentValue);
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
      positionValueTooltip(x);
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

  /**
   * Snapping to `step` means a stream of pointer moves resolves to the same value over
   * and over. Report only the transitions: a consumer that stores the value re-renders
   * on every call, and a re-render that reaches the chart's options costs a full
   * `chart.update`.
   */
  const updateValue = (value: number): number => {
    const nextValue = normalizeValue(value);
    if (nextValue === currentValue) {
      return currentValue;
    }
    currentValue = nextValue;
    renderScrubber();
    onValueChange(currentValue);
    return currentValue;
  };

  const setValue = (value: number) => {
    const nextValue = normalizeValue(value);
    if (nextValue === currentValue) {
      return;
    }
    currentValue = nextValue;
    renderScrubber();
  };

  /**
   * Highcharts renders its own controls — most notably the reset-zoom button —
   * inside the container and on top of the plot area. Without this guard a
   * click on one of them also reads as a click on the plot and seeks.
   */
  const isEventOnChartButton = (event: PointerEvent): boolean =>
    event.target instanceof Element && event.target.closest(`.${CHART_BUTTON_CLASS_NAME}`) !== null;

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
        nextValue = min;
        break;
      case 'End':
        nextValue = max;
        break;
      default:
        return;
    }

    event.preventDefault();
    onValueCommit(updateValue(nextValue));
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
    if (!(event instanceof PointerEvent) || event.button !== 0 || isEventOnChartButton(event)) {
      return;
    }
    chartPointerDownPosition = getChartPointerPosition(event);
  };
  const handleChartPointerUp: EventListener = (event) => {
    if (!(event instanceof PointerEvent) || !chartPointerDownPosition) {
      return;
    }
    if (isEventOnChartButton(event)) {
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

    const nextValue = updateValue(xAxis.toValue(pointerUpPosition.x));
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
  Highcharts.addEvent(chart, 'afterUpdate', restoreTimelineAxisOptions);

  const destroy = () => {
    if (destroyed) {
      return;
    }
    destroyed = true;
    dragging = false;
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
    Highcharts.removeEvent(chart, 'afterUpdate', restoreTimelineAxisOptions);
    scrubberGroup.destroy();
  };

  Highcharts.addEvent(chart, 'destroy', destroy);
  renderScrubber();
  return { destroy, setValue };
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
    const theme = useTheme();
    const { axis: axisColor, tooltipBackground, tooltipText } = getChartThemedColors(theme);
    const [isActive, setIsActive] = useState(false);
    const controllerRef = useRef<ChartWithTimelineScrubberController | null>(null);
    const childOnChartLoadRef = useRef(children.props.onChartLoad);
    const onValueChangeRef = useRef(onValueChange);
    const onValueCommitRef = useRef(onValueCommit);
    const valueRef = useRef(value);

    useLayoutEffect(() => {
      childOnChartLoadRef.current = children.props.onChartLoad;
      onValueChangeRef.current = onValueChange;
      onValueCommitRef.current = onValueCommit;
      valueRef.current = value;
    }, [children.props.onChartLoad, onValueChange, onValueCommit, value]);

    const handleValueChange = useCallback((nextValue: number) => {
      onValueChangeRef.current(nextValue);
    }, []);
    const handleValueCommit = useCallback((nextValue: number) => {
      onValueCommitRef.current(nextValue);
    }, []);
    const handleChartLoad = useCallback(
      function onChartLoad(this: Chart) {
        childOnChartLoadRef.current?.call(this);
        controllerRef.current?.destroy();
        controllerRef.current =
          createChartWithTimelineScrubber({
            ariaLabel,
            axisTickColor: axisColor,
            chart: this,
            defaultValue: valueRef.current ?? defaultValue,
            formatValue,
            max,
            min,
            onActiveChange: setIsActive,
            onValueChange: handleValueChange,
            onValueCommit: handleValueCommit,
            step,
            tooltipBackgroundColor: tooltipBackground,
            tooltipTextColor: tooltipText,
          }) ?? null;
      },
      [
        ariaLabel,
        axisColor,
        defaultValue,
        formatValue,
        handleValueChange,
        handleValueCommit,
        max,
        min,
        step,
        tooltipBackground,
        tooltipText,
      ],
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

    // oxlint-disable-next-line react/no-clone-element, react/react-compiler -- This wrapper must inject the Highcharts load callback into its single chart child.
    const chart = cloneElement(children, {
      annotationsInteractionDisabled: isActive,
      onChartLoad: handleChartLoad,
    });
    return <>{chart}</>;
  },
);

// oxlint-disable-next-line typescript/no-deprecated -- This module defines the experimental export.
export default ChartWithTimelineScrubber;
